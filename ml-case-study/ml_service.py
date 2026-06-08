"""
FastAPI ML Service for AlumniConnect
Provides intelligent alumni mentor recommendations using K-Means clustering
"""

import os
import json
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
import uvicorn
from dotenv import load_dotenv
from pymongo import MongoClient
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics.pairwise import cosine_similarity
import matplotlib.pyplot as plt
import difflib
import re
import logging
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime

# =====================================================
# SETUP
# =====================================================

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv(os.path.join("..", "backend", ".env"))

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DATABASE_NAME = "alumniconnect"
ML_SERVICE_URL = os.getenv("ML_SERVICE_URL", "http://localhost:8000")

STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(STATIC_DIR, exist_ok=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🔄 Initializing ML Engine...")
    if engine.initialize():
        logger.info("✅ ML Engine ready!")
    else:
        logger.error("❌ Failed to initialize ML Engine")

    try:
        yield
    finally:
        if engine.client:
            engine.client.close()
            logger.info("🧹 Closed MongoDB connection")

# FastAPI app
app = FastAPI(
    title="AlumniConnect ML Service",
    description="ML-powered alumni mentor recommendation engine",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# =====================================================
# MODELS
# =====================================================

class RecommendationRequest(BaseModel):
    student_id: Optional[str] = None
    student_name: Optional[str] = None
    top_k: int = 3


class FeedbackRequest(BaseModel):
    mentor_id: str
    student_id: Optional[str] = None
    rating: int
    comment: Optional[str] = None


class LearningRecommendation(BaseModel):
    skill: str
    resource: str
    reason: Optional[str] = None


class PeerSuggestion(BaseModel):
    name: str
    email: Optional[str] = None
    domain: Optional[str] = None
    branch: Optional[str] = None
    linkedinUrl: Optional[str] = None
    similarityScore: float
    commonInterests: List[str]


class AlumniRecommendation(BaseModel):
    name: str
    email: Optional[str] = None
    domain: Optional[str] = None
    jobRole: Optional[str] = None
    branch: Optional[str] = None
    company: Optional[str] = None
    linkedinUrl: Optional[str] = None
    matchPercentage: float
    reason: str
    clusterName: Optional[str] = None
    mentorQualityScore: Optional[float] = None
    finalScore: Optional[float] = None


class RecommendationResponse(BaseModel):
    studentName: str
    studentId: Optional[str]
    matchedBy: str
    studentEmail: Optional[str]
    studentDomain: Optional[str]
    assignedCluster: str
    totalProfilesUsed: int
    totalStudents: int
    totalAlumni: int
    optimalK: int
    finalSegmentedUsers: Optional[List[dict]]
    clusterSummary: List[dict]
    graphs: dict
    recommendations: List[AlumniRecommendation]
    learningRecommendations: Optional[List[LearningRecommendation]] = None
    studentPeers: Optional[List[PeerSuggestion]] = None


# =====================================================
# ML ENGINE CLASS
# =====================================================

class MLRecommendationEngine:
    def __init__(self):
        self.client = None
        self.db = None
        self.vectorizer = None
        self.kmeans = None
        self.data = None
        self.X = None
        self.mentor_quality_scores = {}
        self.initialized = False

    def connect_mongodb(self):
        """Connect to MongoDB"""
        try:
            self.client = MongoClient(MONGO_URI)
            self.db = self.client[DATABASE_NAME]
            logger.info("✅ Connected to MongoDB")
            return True
        except Exception as e:
            logger.error(f"❌ MongoDB connection failed: {e}")
            return False

    def fetch_profiles(self):
        """Fetch all profiles from MongoDB"""
        try:
            profiles_collection = self.db["profiles"]
            profiles = list(profiles_collection.find({}))
            
            if not profiles:
                logger.warning("⚠️ No profiles found in MongoDB")
                return pd.DataFrame()
            
            logger.info(f"✅ Fetched {len(profiles)} profiles from MongoDB")
            return self._convert_to_dataframe(profiles)
        except Exception as e:
            logger.error(f"❌ Error fetching profiles: {e}")
            return pd.DataFrame()

    def _convert_to_dataframe(self, profiles):
        """Convert MongoDB profiles to DataFrame"""
        rows = []
        for profile in profiles:
            user_id = str(profile.get("_id", ""))
            
            skills = profile.get("skills", [])
            if isinstance(skills, list):
                skills_text = " ".join(skills)
            else:
                skills_text = str(skills)
            
            rows.append({
                "UserID": user_id,
                "Name": profile.get("name", ""),
                "Email": profile.get("email", ""),
                "Role": profile.get("role", "student"),
                "Branch": profile.get("branch", ""),
                "Domain": profile.get("domain", ""),
                "Skills": skills_text,
                "Bio": profile.get("bio", ""),
                "Company": profile.get("company", ""),
                "JobRole": profile.get("jobRole", ""),
                "MentorshipAvailable": profile.get("mentorshipAvailable", True),
                "LinkedinUrl": profile.get("linkedinUrl", ""),
            })
        
        df = pd.DataFrame(rows)
        df.reset_index(drop=True, inplace=True)
        return df

    def preprocess_data(self):
        """Preprocess profile data"""
        if self.data.empty:
            return False
        
        self.data = self.data.fillna("")
        
        self.data["ProfileText"] = (
            self.data["Branch"].astype(str) + " " +
            self.data["Domain"].astype(str) + " " +
            self.data["Skills"].astype(str) + " " +
            self.data["Bio"].astype(str) + " " +
            self.data["Company"].astype(str) + " " +
            self.data["JobRole"].astype(str)
        )
        
        self.data["ProfileText"] = self.data["ProfileText"].str.lower()
        logger.info("✅ Data preprocessed")
        return True

    def _save_graph(self, filename):
        return os.path.join(STATIC_DIR, filename)

    def generate_elbow_graph(self):
        """Generate and save the elbow method graph"""
        if self.X is None or self.X.shape[0] < 2:
            return None

        inertia_values = []
        max_k = min(10, self.X.shape[0] - 1)
        k_values = range(2, max_k + 1)

        for k in k_values:
            model = KMeans(n_clusters=k, random_state=42, n_init=10)
            model.fit(self.X)
            inertia_values.append(model.inertia_)

        plt.figure(figsize=(8, 5))
        plt.plot(list(k_values), inertia_values, marker="o")
        plt.xlabel("Number of Clusters (K)")
        plt.ylabel("Inertia / WCSS")
        plt.title("Elbow Method for Selecting Optimal K")
        plt.xticks(list(k_values))
        plt.tight_layout()
        path = self._save_graph("elbow_method.png")
        plt.savefig(path)
        plt.close()

        return path

    def generate_pca_visualization(self):
        """Generate and save the PCA visualization"""
        if self.X is None or self.X.shape[0] < 2:
            return None

        pca = PCA(n_components=2, random_state=42)
        X_pca = pca.fit_transform(self.X.toarray())

        self.data["PCA1"] = X_pca[:, 0]
        self.data["PCA2"] = X_pca[:, 1]

        plt.figure(figsize=(11, 7))
        for cluster in sorted(self.data["Cluster"].unique()):
            cluster_data = self.data[self.data["Cluster"] == cluster]
            plt.scatter(
                cluster_data["PCA1"],
                cluster_data["PCA2"],
                label=f"Cluster {cluster}",
            )

        plt.xlabel("PCA Component 1")
        plt.ylabel("PCA Component 2")
        plt.title("PCA Visualization of AlumniConnect User Clusters")
        plt.legend()
        plt.tight_layout()
        path = self._save_graph("cluster_visualization.png")
        plt.savefig(path)
        plt.close()

        return path

    def generate_cluster_distribution(self):
        """Generate and save the cluster distribution graph"""
        if self.data is None or self.data.empty:
            return None

        cluster_counts = self.data["ClusterName"].value_counts().sort_index()

        plt.figure(figsize=(12, 6))
        plt.bar(cluster_counts.index, cluster_counts.values)
        plt.xlabel("Cluster")
        plt.ylabel("Number of Users")
        plt.title("Distribution of Users Across K-Means Clusters")
        plt.xticks(rotation=30, ha="right")
        plt.tight_layout()
        path = self._save_graph("cluster_distribution.png")
        plt.savefig(path)
        plt.close()

        return path

    def _build_graph_urls(self, base_url=None):
        if not base_url:
            base_url = ML_SERVICE_URL.rstrip("/")
        else:
            base_url = base_url.rstrip("/")

        return {
            "elbowGraph": f"{base_url}/static/elbow_method.png",
            "pcaGraph": f"{base_url}/static/cluster_visualization.png",
            "clusterDistributionGraph": f"{base_url}/static/cluster_distribution.png",
        }

    def train_model(self):
        """Train K-Means clustering model"""
        try:
            if self.data.empty or len(self.data) < 2:
                logger.warning("⚠️ Insufficient data for training")
                return False
            
            self.vectorizer = TfidfVectorizer(max_features=500, stop_words="english")
            self.X = self.vectorizer.fit_transform(self.data["ProfileText"])
            self.profile_vectors = self.X
            
            optimal_k = min(5, len(self.data))
            self.kmeans = KMeans(n_clusters=optimal_k, random_state=42, n_init=10)
            self.data["Cluster"] = self.kmeans.fit_predict(self.X)
            
            self._assign_cluster_names()
            self.generate_elbow_graph()
            self.generate_pca_visualization()
            self.generate_cluster_distribution()
            logger.info(f"✅ Model trained with {optimal_k} clusters")
            return True
        except Exception as e:
            logger.error(f"❌ Model training failed: {e}")
            return False

    def _assign_cluster_names(self):
        """Assign meaningful names to clusters"""
        domain_keywords = {
            "AI / ML / Data Science": [
                "machine", "learning", "ai", "data", "science",
                "analytics", "python", "statistics", "modeling"
            ],
            "Web Development": [
                "react", "frontend", "javascript", "web", "node",
                "html", "css", "mongodb", "express"
            ],
            "Cybersecurity": [
                "security", "cyber", "network", "linux", "hacking",
                "cryptography", "penetration"
            ],
            "IoT / Embedded": [
                "iot", "embedded", "vlsi", "arduino", "microcontrollers"
            ],
            "Career Guidance": [
                "resume", "interview", "placement", "career", "gre"
            ],
        }
        
        cluster_names = {}
        for cluster in sorted(self.data["Cluster"].unique()):
            cluster_data = self.data[self.data["Cluster"] == cluster]
            combined_text = " ".join(
                cluster_data["ProfileText"].tolist()
            )
            
            scores = {domain: sum(combined_text.count(kw) for kw in keywords) 
                     for domain, keywords in domain_keywords.items()}
            
            cluster_names[cluster] = max(scores, key=scores.get)
        
        self.data["ClusterName"] = self.data["Cluster"].map(cluster_names)
        logger.info("✅ Cluster names assigned")

    def initialize(self):
        """Initialize the ML engine"""
        if not self.connect_mongodb():
            return False
        
        self.data = self.fetch_profiles()
        
        if self.data.empty:
            return False
        
        self._load_feedback()
        
        if not self.preprocess_data():
            return False
        
        if not self.train_model():
            return False
        
        self.initialized = True
        logger.info("🚀 ML Engine initialized successfully")
        return True

    def _clean_words(self, text):
        """Clean and tokenize text"""
        text = str(text).lower()
        text = re.sub(r"[^a-zA-Z0-9\s]", " ", text)
        
        stop_words = {
            "and", "or", "the", "is", "are", "for", "to", "with",
            "in", "on", "of", "a", "an", "as", "by", "at"
        }
        
        words = [
            word for word in text.split()
            if word not in stop_words and len(word) > 2
        ]
        
        return set(words)

    def _generate_reason(self, student_profile, alumni_profile):
        """Generate explanation for recommendation"""
        student_words = self._clean_words(student_profile)
        alumni_words = self._clean_words(alumni_profile)
        common_words = list(student_words.intersection(alumni_words))
        
        if not common_words:
            return "Recommended as best match in your cluster"
        
        top_words = common_words[:3]
        return f"Profile matches in: {', '.join(top_words)}"

    def _load_feedback(self):
        """Load mentor feedback scores from MongoDB."""
        self.mentor_quality_scores = {}
        # pymongo Database objects do not support truth-value testing
        # use explicit None check to avoid NotImplementedError
        if self.db is None:
            return

        feedback_collection = self.db["mentor_feedback"]
        feedback_docs = list(feedback_collection.find({}))

        score_totals = {}
        score_counts = {}
        for doc in feedback_docs:
            mentor_id = str(doc.get("mentor_id", ""))
            rating = doc.get("rating")
            if not mentor_id or rating is None:
                continue
            score_totals[mentor_id] = score_totals.get(mentor_id, 0.0) + float(rating)
            score_counts[mentor_id] = score_counts.get(mentor_id, 0) + 1

        for mentor_id, total in score_totals.items():
            self.mentor_quality_scores[mentor_id] = round(total / score_counts[mentor_id], 2)

    def _mentor_quality_score(self, mentor_id):
        return float(self.mentor_quality_scores.get(str(mentor_id), 50.0))

    def _extract_skill_tokens(self, text):
        tokens = self._clean_words(text)
        return tokens

    def _top_skills_for_cluster(self, cluster, top_n=10):
        cluster_data = self.data[self.data["Cluster"] == cluster]
        skill_tokens = Counter()
        for skills_text in cluster_data["Skills"].astype(str).tolist():
            skill_tokens.update(self._extract_skill_tokens(skills_text))
        return [skill for skill, _ in skill_tokens.most_common(top_n)]

    def _build_skill_gap_recommendations(self, student_profile):
        student_skills = self._extract_skill_tokens(student_profile.get("Skills", ""))
        cluster_id = student_profile.get("Cluster")
        if cluster_id is None:
            return []

        common_cluster_skills = self._top_skills_for_cluster(cluster_id, top_n=12)
        missing_skills = [skill for skill in common_cluster_skills if skill not in student_skills]

        resource_map = {
            "python": "Complete a Python fundamentals course on Coursera or edX.",
            "machine": "Study machine learning basics with Andrew Ng's course.",
            "learning": "Explore an ML specialization for practical model building.",
            "data": "Take a data science path to strengthen analytics skills.",
            "ai": "Review AI foundations and applied engineering case studies.",
            "react": "Build a React project using modern hooks and components.",
            "javascript": "Practice JavaScript through algorithm challenges and full-stack apps.",
            "web": "Learn modern web development with HTML/CSS and responsive design.",
            "security": "Study cybersecurity fundamentals and secure coding practices.",
            "network": "Explore networking essentials and cloud security concepts.",
            "resume": "Work on resume refinement and interview preparation resources.",
            "interview": "Practice mock interviews and behavioral question frameworks.",
        }

        recommendations = []
        for skill in missing_skills[:5]:
            matched_resource = None
            for topic, resource in resource_map.items():
                if topic in skill:
                    matched_resource = resource
                    break
            if not matched_resource:
                matched_resource = f"Explore resources to improve your {skill} skill."

            recommendations.append({
                "skill": skill,
                "resource": matched_resource,
                "reason": "Skills common to your cluster that are currently not highlighted in your profile.",
            })

        if not recommendations:
            recommendations.append({
                "skill": "communication",
                "resource": "Strengthen soft skills through mentorship and presentation practice.",
                "reason": "Continue improving profile relevance for future mentors and employers.",
            })

        return recommendations

    def _build_student_peers(self, student_index, top_k=5):
        student_row = self.data.loc[student_index]
        student_vector = self.X[student_index]
        all_student_rows = self.data[self.data["Role"].str.lower() == "student"].copy()
        all_student_indices = all_student_rows.index.tolist()

        if len(all_student_indices) <= 1:
            return []

        similarity_scores = cosine_similarity(student_vector, self.X[all_student_indices])[0]
        sorted_indices = sorted(
            zip(all_student_indices, similarity_scores),
            key=lambda item: item[1],
            reverse=True,
        )

        student_skills = self._extract_skill_tokens(student_row.get("Skills", ""))
        peers = []
        for idx, score in sorted_indices:
            if idx == student_index:
                continue
            if len(peers) >= top_k:
                break
            peer = self.data.loc[idx]
            common_interests = list(
                student_skills.intersection(self._extract_skill_tokens(peer.get("Skills", "")))
            )
            peers.append({
                "name": peer["Name"],
                "email": peer.get("Email", ""),
                "domain": peer.get("Domain", ""),
                "branch": peer.get("Branch", ""),
                "linkedinUrl": peer.get("LinkedinUrl", ""),
                "similarityScore": round(float(score) * 100, 2),
                "commonInterests": common_interests,
            })

        return peers

    def search_profiles(self, query, role=None, top_k=5):
        if not self.vectorizer or self.X is None:
            raise ValueError("Search is not available before the model is trained")

        query_vec = self.vectorizer.transform([str(query).lower()])
        similarity_scores = cosine_similarity(query_vec, self.X)[0]
        ranked_indices = similarity_scores.argsort()[::-1]

        results = []
        for idx in ranked_indices:
            if len(results) >= top_k:
                break
            row = self.data.loc[idx]
            if role and row["Role"].lower() != role.lower():
                continue
            results.append({
                "name": row["Name"],
                "email": row.get("Email", ""),
                "role": row["Role"],
                "domain": row.get("Domain", ""),
                "branch": row.get("Branch", ""),
                "company": row.get("Company", ""),
                "reason": f"Search matched by text similarity for query '{query}'.",
                "similarity": round(float(similarity_scores[idx]) * 100, 2),
            })

        return results

    def submit_mentor_feedback(self, mentor_id, student_id, rating, comment=None):
        if not self.db:
            raise ValueError("Database connection is required for feedback submission")

        if rating < 1 or rating > 5:
            raise ValueError("Rating must be between 1 and 5")

        feedback_collection = self.db["mentor_feedback"]
        feedback_doc = {
            "mentor_id": str(mentor_id),
            "student_id": str(student_id) if student_id else None,
            "rating": int(rating),
            "comment": comment or "",
            "submittedAt": datetime.utcnow(),
        }
        feedback_collection.insert_one(feedback_doc)
        self._load_feedback()
        return feedback_doc

    def _find_student_by_name(self, student_name):
        """Locate a student profile from a name, with fuzzy fallback."""
        student_name = str(student_name).strip().lower()
        if not student_name:
            return pd.DataFrame()

        exact_matches = self.data[
            (self.data["Name"].str.lower() == student_name) &
            (self.data["Role"].str.lower() == "student")
        ]
        if not exact_matches.empty:
            return exact_matches

        partial_matches = self.data[
            (self.data["Name"].str.lower().str.contains(re.escape(student_name))) &
            (self.data["Role"].str.lower() == "student")
        ]
        if len(partial_matches) == 1:
            return partial_matches
        if len(partial_matches) > 1:
            return partial_matches

        candidate_names = self.data[
            self.data["Role"].str.lower() == "student"
        ]["Name"].str.lower().tolist()
        close_matches = difflib.get_close_matches(student_name, candidate_names, n=5, cutoff=0.55)
        if close_matches:
            fuzzy_matches = self.data[
                (self.data["Name"].str.lower().isin(close_matches)) &
                (self.data["Role"].str.lower() == "student")
            ]
            return fuzzy_matches

        return pd.DataFrame()

    def _suggest_student_names(self, student_name):
        candidate_map = {
            str(name).strip().lower(): name
            for name in self.data[self.data["Role"].str.lower() == "student"]["Name"].tolist()
            if str(name).strip()
        }
        close_matches = difflib.get_close_matches(
            str(student_name).strip().lower(),
            list(candidate_map.keys()),
            n=5,
            cutoff=0.5,
        )
        return [candidate_map.get(name, name.title()) for name in close_matches]

    def _build_cluster_summary(self):
        summary = []
        for cluster in sorted(self.data["Cluster"].unique()):
            cluster_data = self.data[self.data["Cluster"] == cluster]
            summary.append({
                "cluster": int(cluster),
                "clusterName": cluster_data.iloc[0]["ClusterName"],
                "totalProfiles": int(len(cluster_data)),
                "students": int(len(cluster_data[cluster_data["Role"].str.lower() == "student"])),
                "alumni": int(len(cluster_data[cluster_data["Role"].str.lower() == "alumni"])),
                "domains": sorted(set([str(domain).title() for domain in cluster_data["Domain"].dropna().unique() if domain])),
            })
        return summary

    def _build_final_segmented_users(self):
        return [
            {
                "name": row["Name"],
                "role": row["Role"],
                "domain": row.get("Domain", ""),
                "branch": row.get("Branch", ""),
                "cluster": int(row["Cluster"]),
                "clusterName": row["ClusterName"],
            }
            for _, row in self.data.iterrows()
        ]

    def recommend_alumni(self, student_name=None, student_id=None, top_k=3, base_url=None):
        """Get top K alumni recommendations for a student"""
        if not self.initialized:
            raise ValueError("ML Engine not initialized")
        
        matched_by = "unknown"
        if student_id:
            student = self.data[self.data["UserID"] == str(student_id)]
            matched_by = "student_id"
        elif student_name:
            student = self._find_student_by_name(student_name)
            if student.empty:
                suggestions = self._suggest_student_names(student_name)
                if suggestions:
                    suggestion_text = ", ".join(suggestions)
                    raise ValueError(
                        f"Student '{student_name}' not found. Did you mean: {suggestion_text}?"
                    )
                raise ValueError(f"Student '{student_name}' not found")
            if len(student) > 1:
                names = student["Name"].tolist()
                raise ValueError(
                    f"Multiple students match '{student_name}'. Try a more exact name. Matches: {', '.join(names)}"
                )
            matched_by = "exact_name"
        else:
            raise ValueError("Student name or student ID is required")
        
        if student.empty:
            raise ValueError(f"Student '{student_name or student_id}' not found")
        
        student_index = student.index[0]
        student_cluster = student.iloc[0]["Cluster"]
        student_cluster_name = student.iloc[0]["ClusterName"]
        student_profile_text = student.iloc[0]["ProfileText"]
        student_email = student.iloc[0].get("Email", "")
        student_domain = student.iloc[0].get("Domain", "")
        student_name_final = student.iloc[0].get("Name", student_name or "")
        student_id_final = student.iloc[0].get("UserID", student_id or "")
        
        alumni_same_cluster = self.data[
            (self.data["Role"].str.lower() == "alumni") &
            (self.data["Cluster"] == student_cluster) &
            (self.data["MentorshipAvailable"] == True)
        ]
        
        if alumni_same_cluster.empty:
            raise ValueError(f"No available alumni in {student_cluster_name}")
        
        recommendations = []
        
        for alumni_index, alumni_row in alumni_same_cluster.iterrows():
            similarity = cosine_similarity(
                self.X[student_index],
                self.X[alumni_index]
            )[0][0]
            
            match_percentage = round(similarity * 100, 2)
            reason = self._generate_reason(student_profile_text, alumni_row["ProfileText"])
            quality_score = self._mentor_quality_score(alumni_row.get("UserID", ""))
            final_score = round((match_percentage * 0.7) + (quality_score * 0.3), 2)
            
            recommendations.append({
                "name": alumni_row["Name"],
                "email": alumni_row.get("Email", ""),
                "domain": alumni_row.get("Domain", ""),
                "jobRole": alumni_row.get("JobRole", ""),
                "branch": alumni_row.get("Branch", ""),
                "company": alumni_row.get("Company", ""),
                "matchPercentage": match_percentage,
                "reason": reason,
                "mentorQualityScore": quality_score,
                "finalScore": final_score,
                "linkedinUrl": alumni_row.get("LinkedinUrl", ""),
                "clusterName": alumni_row.get("ClusterName", ""),
            })
        
        recommendations_sorted = sorted(
            recommendations,
            key=lambda x: x["finalScore"],
            reverse=True
        )[:top_k]
        learning_recommendations = self._build_skill_gap_recommendations(student.iloc[0])
        student_peers = self._build_student_peers(student_index, top_k=3)
        
        return {
            "studentName": student_name_final,
            "studentId": student_id_final,
            "matchedBy": matched_by,
            "studentEmail": student_email,
            "studentDomain": student_domain,
            "assignedCluster": student_cluster_name,
            "totalProfilesUsed": int(len(self.data)),
            "totalStudents": int(len(self.data[self.data["Role"].str.lower() == "student"])),
            "totalAlumni": int(len(self.data[self.data["Role"].str.lower() == "alumni"])),
            "optimalK": int(self.kmeans.n_clusters) if self.kmeans else 0,
            "finalSegmentedUsers": self._build_final_segmented_users(),
            "clusterSummary": self._build_cluster_summary(),
            "graphs": self._build_graph_urls(base_url=base_url),
            "recommendations": recommendations_sorted,
            "learningRecommendations": learning_recommendations,
            "studentPeers": student_peers,
        }


# =====================================================
# GLOBAL ENGINE INSTANCE
# =====================================================

engine = MLRecommendationEngine()


# =====================================================
# API ENDPOINTS
# =====================================================

@app.get("/health")
async def health():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "ml_engine_initialized": engine.initialized,
        "total_profiles": len(engine.data) if engine.data is not None else 0
    }


@app.post("/recommendations", response_model=RecommendationResponse)
async def get_recommendations(request: RecommendationRequest, http_request: Request):
    """Get top alumni recommendations for a student"""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")
        
        result = engine.recommend_alumni(
            student_name=request.student_name,
            student_id=request.student_id,
            top_k=request.top_k,
            base_url=str(http_request.base_url),
        )
        
        return result
    
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Recommendation error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@app.get("/recommendations", response_model=RecommendationResponse)
async def get_recommendations_get(
    student_id: Optional[str] = None,
    student_name: Optional[str] = None,
    top_k: int = 3,
    http_request: Request = None,
):
    """Get top alumni recommendations using query parameters"""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")

        if not student_id and not student_name:
            raise HTTPException(status_code=400, detail="Student name or student ID is required")

        result = engine.recommend_alumni(
            student_name=student_name,
            student_id=student_id,
            top_k=top_k,
            base_url=str(http_request.base_url) if http_request else None,
        )

        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Recommendation error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@app.get("/recommendations/suggest")
async def suggest_student_names(student_name: str):
    """Return fuzzy name suggestions for a partial student name"""
    if not student_name or not student_name.strip():
        raise HTTPException(status_code=400, detail="student_name query parameter is required")

    suggestions = engine._suggest_student_names(student_name)
    return {
        "studentName": student_name.strip(),
        "suggestions": suggestions,
    }


@app.get("/recommendations/{student_name}", response_model=RecommendationResponse)
async def get_recommendations_by_name(
    student_name: str,
    student_id: Optional[str] = None,
    top_k: int = 3,
    http_request: Request = None,
):
    """Get top alumni recommendations for a student by name path parameter"""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")

        result = engine.recommend_alumni(
            student_name=student_name,
            student_id=student_id,
            top_k=top_k,
            base_url=str(http_request.base_url) if http_request else None,
        )

        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Recommendation error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@app.post("/feedback")
async def submit_feedback(feedback: FeedbackRequest):
    """Submit mentor quality feedback from a student."""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")

        saved = engine.submit_mentor_feedback(
            mentor_id=feedback.mentor_id,
            student_id=feedback.student_id,
            rating=feedback.rating,
            comment=feedback.comment,
        )

        return {
            "success": True,
            "mentorId": saved["mentor_id"],
            "rating": saved["rating"],
            "message": "Feedback submitted successfully.",
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Feedback submission error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@app.get("/learning-path/{student_name}")
async def get_learning_path(student_name: str, student_id: Optional[str] = None):
    """Return learning recommendations and skill gap analysis."""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")

        student = engine.data[engine.data["UserID"] == str(student_id)] if student_id else engine._find_student_by_name(student_name)
        if student.empty:
            raise HTTPException(status_code=404, detail=f"Student '{student_name or student_id}' not found")

        recommendations = engine._build_skill_gap_recommendations(student.iloc[0])
        peers = engine._build_student_peers(student.index[0], top_k=5)

        return {
            "studentName": student.iloc[0]["Name"],
            "studentId": student.iloc[0]["UserID"],
            "learningRecommendations": recommendations,
            "peerSuggestions": peers,
        }
    except Exception as e:
        logger.error(f"❌ Learning path error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/peer-suggestions/{student_name}")
async def peer_suggestions(student_name: str, top_k: int = 5):
    """Get students with similar profiles for networking."""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")

        student = engine._find_student_by_name(student_name)
        if student.empty:
            raise HTTPException(status_code=404, detail=f"Student '{student_name}' not found")

        suggestions = engine._build_student_peers(student.index[0], top_k=top_k)
        return {
            "studentName": student.iloc[0]["Name"],
            "studentId": student.iloc[0]["UserID"],
            "peerSuggestions": suggestions,
        }
    except Exception as e:
        logger.error(f"❌ Peer suggestions error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/search")
async def search_profiles(query: str, role: Optional[str] = None, top_k: int = 5):
    """Search profiles by query text using vector similarity."""
    try:
        if not engine.initialized:
            raise HTTPException(status_code=503, detail="ML Engine not initialized")

        results = engine.search_profiles(query, role=role, top_k=top_k)
        return {
            "query": query,
            "role": role,
            "results": results,
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Search error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@app.post("/retrain")
async def retrain_model():
    """Manually retrain the ML model"""
    try:
        engine.data = engine.fetch_profiles()
        
        if engine.data.empty:
            raise HTTPException(status_code=400, detail="No profiles available")
        
        engine.preprocess_data()
        engine.train_model()
        
        return {
            "status": "success",
            "message": "Model retrained",
            "total_profiles": len(engine.data)
        }
    except Exception as e:
        logger.error(f"❌ Retrain error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/stats")
async def get_stats():
    """Get ML model statistics"""
    if not engine.initialized:
        raise HTTPException(status_code=503, detail="ML Engine not initialized")
    
    cluster_counts = engine.data["ClusterName"].value_counts().to_dict()
    
    return {
        "total_profiles": len(engine.data),
        "students": len(engine.data[engine.data["Role"].str.lower() == "student"]),
        "alumni": len(engine.data[engine.data["Role"].str.lower() == "alumni"]),
        "clusters": cluster_counts
    }


# =====================================================
# MAIN
# =====================================================

def get_port() -> int:
    try:
        return int(os.getenv("ML_SERVICE_PORT", 8000))
    except ValueError:
        logger.error("Invalid ML_SERVICE_PORT value. Falling back to 8000.")
        return 8000

if __name__ == "__main__":
    port = get_port()
    logger.info(f"🚀 Starting ML Service on port {port}")
    try:
        uvicorn.run(app, host="0.0.0.0", port=port)
    except OSError as err:
        if getattr(err, "errno", None) in (98, 10048):
            logger.error(
                f"❌ Port {port} is already in use. Please stop the running ML service or update backend/.env to use a different ML_SERVICE_PORT."
            )
        else:
            logger.error(f"❌ ML Service failed to start: {err}")
        raise
