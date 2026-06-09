import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

import { Header } from "@/components/layout/Header";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Brain,
  Briefcase,
  CheckCircle2,
  Database,
  Gauge,
  GraduationCap,
  Lightbulb,
  Loader2,
  Network,
  Percent,
  PieChart,
  Route,
  Search,
  Sparkles,
  Table2,
  Target,
  TrendingUp,
  UserRound,
  Users,
  Workflow,
} from "lucide-react";

import api from "@/utils/api";

interface Recommendation {
  name: string;
  email: string;
  domain: string;
  branch: string;
  company: string;
  jobRole: string;
  clusterName: string;
  matchPercentage: number;
  confidenceLevel?: string;
  matchedKeywords?: string[];
  mentorQualityScore?: number;
  finalScore?: number;
  linkedinUrl?: string;
  reason: string;
}

interface ClusterSummary {
  cluster: number;
  clusterName: string;
  baseClusterName?: string;
  totalProfiles: number;
  students: number;
  alumni: number;
  domains: string[];
}

interface SegmentedUser {
  name: string;
  role: string;
  domain: string;
  branch: string;
  cluster: number;
  clusterName: string;
  baseClusterName?: string;
  profileCompletenessScore?: number;
}

interface LearningRecommendation {
  skill: string;
  resource: string;
  reason: string;
  priority?: string;
}

interface SkillGapItem {
  skill: string;
  currentStatus: string;
  whyImportant: string;
  recommendedAction: string;
}

interface PeerSuggestion {
  name: string;
  email: string;
  domain: string;
  branch: string;
  linkedinUrl?: string;
  similarityScore: number;
  commonInterests: string[];
  collaborationReason?: string;
}

interface CareerPathRecommendation {
  domain: string;
  path: string[];
  reason: string;
}

interface ProfileScore {
  profileCompletenessScore: number;
  profileImprovementScore: number;
  profileStrength: string;
  missingFields: string[];
  improvementSuggestions: string[];
}

interface DomainSummary {
  domain: string;
  totalProfiles: number;
  students: number;
  alumni: number;
  averageProfileCompleteness: number;
}

interface ModelEvaluation {
  selectedK: number;
  bestKBySilhouette?: number | null;
  silhouetteScore?: number | null;
  clusterQuality: string;
  explanation: string;
}

interface MLGraphs {
  elbowGraph?: string;
  silhouetteGraph?: string;
  pcaGraph?: string;
  clusterDistributionGraph?: string;
}

interface MLResponse {
  success: boolean;
  studentName: string;
  studentId?: string;
  matchedBy?: string;
  studentEmail: string;
  studentDomain: string;
  assignedCluster: string;
  totalProfilesUsed: number;
  totalStudents: number;
  totalAlumni: number;
  optimalK: number;
  modelEvaluation?: ModelEvaluation;
  profileScore?: ProfileScore;
  domainSummary?: DomainSummary[];
  finalSegmentedUsers?: SegmentedUser[];
  clusterSummary: ClusterSummary[];
  recommendations: Recommendation[];
  skillGapAnalysis?: SkillGapItem[];
  learningRecommendations?: LearningRecommendation[];
  careerPathRecommendation?: CareerPathRecommendation;
  studentPeers?: PeerSuggestion[];
  graphs: MLGraphs;
  message?: string;
}

const getConfidenceVariant = (confidence?: string) => {
  const value = (confidence || "").toLowerCase();

  if (value.includes("strong")) return "default";
  if (value.includes("moderate")) return "secondary";
  return "outline";
};

const formatNumber = (value?: number | null, digits = 2) => {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "N/A";
  }

  return Number(value).toFixed(digits);
};

const MLRecommendationsPage = () => {
  const [studentName, setStudentName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestTimer = useRef<number | null>(null);

  const [data, setData] = useState<MLResponse | null>(null);
  const [learningPathData, setLearningPathData] =
    useState<LearningRecommendation[] | null>(null);
  const [skillGapData, setSkillGapData] = useState<SkillGapItem[] | null>(null);
  const [careerPathData, setCareerPathData] =
    useState<CareerPathRecommendation | null>(null);
  const [profileScoreData, setProfileScoreData] =
    useState<ProfileScore | null>(null);
  const [peerSuggestionsData, setPeerSuggestionsData] =
    useState<PeerSuggestion[] | null>(null);

  const [lastQueriedStudentName, setLastQueriedStudentName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLearningPathLoading, setIsLearningPathLoading] = useState(false);
  const [isPeerSuggestionsLoading, setIsPeerSuggestionsLoading] =
    useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [secondaryError, setSecondaryError] = useState("");

  const fetchRecommendations = async () => {
    try {
      if (!studentName.trim() && !studentId.trim()) {
        setErrorMessage("Please enter your full name or student ID.");
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      setSecondaryError("");
      setData(null);

      const params = new URLSearchParams();
      params.append("topK", "3");

      if (studentId.trim()) {
        params.append("studentId", studentId.trim());
      }

      const path = studentName.trim()
        ? `/ml/recommendations/${encodeURIComponent(studentName.trim())}`
        : "/ml/recommendations";

      const response = await api.get(
        `${path}${params.toString() ? `?${params.toString()}` : ""}`
      );

      setData(response.data);
      setLastQueriedStudentName(response.data.studentName || studentName.trim());
      setLearningPathData(response.data.learningRecommendations || null);
      setSkillGapData(response.data.skillGapAnalysis || null);
      setCareerPathData(response.data.careerPathRecommendation || null);
      setProfileScoreData(response.data.profileScore || null);
      setPeerSuggestionsData(response.data.studentPeers || null);
    } catch (error: any) {
      console.log("ML RECOMMENDATION ERROR:", error);

      setErrorMessage(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to generate ML recommendations."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const fetchLearningPath = async () => {
    if (!lastQueriedStudentName) {
      setSecondaryError(
        "Please generate recommendations first or enter a valid student name."
      );
      return;
    }

    try {
      setIsLearningPathLoading(true);
      setSecondaryError("");

      const response = await api.get(
        `/ml/learning-path/${encodeURIComponent(lastQueriedStudentName)}`
      );

      const result = response.data?.data || response.data;

      setLearningPathData(result?.learningRecommendations || null);
      setSkillGapData(result?.skillGapAnalysis || null);
      setCareerPathData(result?.careerPathRecommendation || null);
      setProfileScoreData(result?.profileScore || null);
      setPeerSuggestionsData(result?.peerSuggestions || null);
    } catch (error: any) {
      console.log("ML LEARNING PATH ERROR:", error);
      setSecondaryError(
        error?.response?.data?.message ||
          "Unable to load learning path recommendations."
      );
    } finally {
      setIsLearningPathLoading(false);
    }
  };

  const fetchPeerSuggestions = async () => {
    if (!lastQueriedStudentName) {
      setSecondaryError(
        "Please generate recommendations first or enter a valid student name."
      );
      return;
    }

    try {
      setIsPeerSuggestionsLoading(true);
      setSecondaryError("");

      const response = await api.get(
        `/ml/peer-suggestions/${encodeURIComponent(
          lastQueriedStudentName
        )}?top_k=5`
      );

      setPeerSuggestionsData(
        response.data?.data?.peerSuggestions ||
          response.data?.peerSuggestions ||
          null
      );
    } catch (error: any) {
      console.log("ML PEER SUGGESTIONS ERROR:", error);
      setSecondaryError(
        error?.response?.data?.message || "Unable to load peer suggestions."
      );
    } finally {
      setIsPeerSuggestionsLoading(false);
    }
  };

  useEffect(() => {
    if (suggestTimer.current) {
      window.clearTimeout(suggestTimer.current);
      suggestTimer.current = null;
    }

    if (!studentName || studentName.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    suggestTimer.current = window.setTimeout(async () => {
      try {
        const resp = await api.get(
          `/ml/recommendations/suggest?student_name=${encodeURIComponent(
            studentName.trim()
          )}`
        );
        const items = resp.data?.suggestions || [];
        setSuggestions(items);
        setShowSuggestions(items.length > 0);
      } catch (e) {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 350);

    return () => {
      if (suggestTimer.current) {
        window.clearTimeout(suggestTimer.current);
        suggestTimer.current = null;
      }
    };
  }, [studentName]);

  const applySuggestion = (name: string) => {
    setStudentName(name);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const effectiveLearningRecommendations =
    learningPathData || data?.learningRecommendations || [];

  const effectiveSkillGaps = skillGapData || data?.skillGapAnalysis || [];

  const effectiveCareerPath =
    careerPathData || data?.careerPathRecommendation || null;

  const effectiveProfileScore = profileScoreData || data?.profileScore || null;

  const effectivePeerSuggestions =
    peerSuggestionsData || data?.studentPeers || [];

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <motion.div
          initial={{
            opacity: 0,
            y: 18,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: 0.4,
          }}
          className="space-y-8"
        >
          <Card className="rounded-3xl shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-primary via-purple-600 to-indigo-600 text-white p-8">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-2xl bg-white/20 flex items-center justify-center">
                  <Brain className="h-8 w-8" />
                </div>

                <div>
                  <h1 className="text-3xl font-bold">
                    ML Mentor Recommendations
                  </h1>

                  <p className="text-white/90 mt-1">
                    TF-IDF, K-Means, cosine similarity, Silhouette Score, skill gap analysis, career path, peer suggestions, and profile scoring.
                  </p>
                </div>
              </div>
            </div>

            <CardContent className="p-6 space-y-5">
              <div className="grid grid-cols-1 gap-3">
                <div className="relative">
                  <Input
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter your full name"
                    className="h-12 rounded-xl"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        fetchRecommendations();
                      }
                    }}
                    onFocus={() => setShowSuggestions(suggestions.length > 0)}
                  />

                  {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 mt-2 bg-white border rounded-xl shadow-md">
                      {suggestions.map((s, i) => (
                        <button
                          key={`${s}-${i}`}
                          onClick={() => applySuggestion(s)}
                          className="w-full text-left px-4 py-2 hover:bg-muted/50"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <Input
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="Enter your student ID (optional)"
                  className="h-12 rounded-xl"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      fetchRecommendations();
                    }
                  }}
                />
              </div>

              <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <Button
                  onClick={fetchRecommendations}
                  disabled={isLoading}
                  className="h-12 rounded-xl px-6"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Search className="h-4 w-4" />
                      Get Recommendations
                    </span>
                  )}
                </Button>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    onClick={fetchLearningPath}
                    disabled={!lastQueriedStudentName || isLearningPathLoading}
                    className="h-12 rounded-xl px-6"
                  >
                    {isLearningPathLoading
                      ? "Loading learning path..."
                      : "Load Learning Path"}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={fetchPeerSuggestions}
                    disabled={!lastQueriedStudentName || isPeerSuggestionsLoading}
                    className="h-12 rounded-xl px-6"
                  >
                    {isPeerSuggestionsLoading
                      ? "Loading peers..."
                      : "Load Peer Suggestions"}
                  </Button>
                </div>
              </div>

              {errorMessage && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 mt-0.5" />
                  <p>{errorMessage}</p>
                </div>
              )}

              {secondaryError && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-orange-700 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 mt-0.5" />
                  <p>{secondaryError}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {data && (
            <div className="space-y-8">
              <Card className="rounded-3xl shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserRound className="h-5 w-5 text-primary" />
                    Student Cluster Result
                  </CardTitle>

                  <CardDescription>
                    The student profile was processed using TF-IDF and grouped using K-Means clustering.
                  </CardDescription>
                </CardHeader>

                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-muted/50 p-4">
                    <p className="text-sm text-muted-foreground">Student</p>
                    <p className="text-lg font-semibold">{data.studentName}</p>
                  </div>

                  <div className="rounded-2xl bg-muted/50 p-4">
                    <p className="text-sm text-muted-foreground">Domain</p>
                    <p className="text-lg font-semibold">
                      {data.studentDomain || "Not provided"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-primary/10 p-4">
                    <p className="text-sm text-muted-foreground">
                      Assigned Cluster
                    </p>
                    <p className="text-lg font-semibold text-primary">
                      {data.assignedCluster}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="rounded-3xl shadow-md">
                  <CardContent className="p-5">
                    <Database className="h-6 w-6 text-primary mb-2" />
                    <p className="text-sm text-muted-foreground">Profiles Used</p>
                    <p className="text-2xl font-bold">{data.totalProfilesUsed}</p>
                  </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-md">
                  <CardContent className="p-5">
                    <Users className="h-6 w-6 text-primary mb-2" />
                    <p className="text-sm text-muted-foreground">Students</p>
                    <p className="text-2xl font-bold">{data.totalStudents}</p>
                  </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-md">
                  <CardContent className="p-5">
                    <GraduationCap className="h-6 w-6 text-primary mb-2" />
                    <p className="text-sm text-muted-foreground">Alumni</p>
                    <p className="text-2xl font-bold">{data.totalAlumni}</p>
                  </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-md">
                  <CardContent className="p-5">
                    <Workflow className="h-6 w-6 text-primary mb-2" />
                    <p className="text-sm text-muted-foreground">Selected K</p>
                    <p className="text-2xl font-bold">
                      {data.modelEvaluation?.selectedK || data.optimalK}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {data.modelEvaluation && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Gauge className="h-5 w-5 text-primary" />
                      ML Model Evaluation
                    </CardTitle>

                    <CardDescription>
                      This section evaluates how well the K-Means clustering model grouped the profiles.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-muted/50 p-4">
                      <p className="text-sm text-muted-foreground">Selected K</p>
                      <p className="text-2xl font-bold">
                        {data.modelEvaluation.selectedK}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-muted/50 p-4">
                      <p className="text-sm text-muted-foreground">
                        Best K by Silhouette
                      </p>
                      <p className="text-2xl font-bold">
                        {data.modelEvaluation.bestKBySilhouette || "N/A"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-muted/50 p-4">
                      <p className="text-sm text-muted-foreground">
                        Silhouette Score
                      </p>
                      <p className="text-2xl font-bold">
                        {formatNumber(data.modelEvaluation.silhouetteScore, 4)}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-primary/10 p-4">
                      <p className="text-sm text-muted-foreground">
                        Cluster Quality
                      </p>
                      <p className="text-2xl font-bold text-primary">
                        {data.modelEvaluation.clusterQuality}
                      </p>
                    </div>

                    <div className="md:col-span-4 rounded-2xl border p-4 text-sm text-muted-foreground">
                      {data.modelEvaluation.explanation}
                    </div>
                  </CardContent>
                </Card>
              )}

              {effectiveProfileScore && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5 text-primary" />
                      Profile Completeness and Improvement Score
                    </CardTitle>

                    <CardDescription>
                      A stronger profile improves mentor matching, peer suggestions, and learning recommendations.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="rounded-2xl bg-muted/50 p-5">
                      <p className="text-sm text-muted-foreground">
                        Profile Completeness
                      </p>
                      <p className="text-3xl font-bold">
                        {effectiveProfileScore.profileCompletenessScore}%
                      </p>
                    </div>

                    <div className="rounded-2xl bg-muted/50 p-5">
                      <p className="text-sm text-muted-foreground">
                        Improvement Needed
                      </p>
                      <p className="text-3xl font-bold">
                        {effectiveProfileScore.profileImprovementScore}%
                      </p>
                    </div>

                    <div className="rounded-2xl bg-primary/10 p-5">
                      <p className="text-sm text-muted-foreground">
                        Profile Strength
                      </p>
                      <p className="text-3xl font-bold text-primary">
                        {effectiveProfileScore.profileStrength}
                      </p>
                    </div>

                    <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl border p-4">
                        <p className="font-semibold mb-2">Missing Fields</p>
                        {effectiveProfileScore.missingFields.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {effectiveProfileScore.missingFields.map((field) => (
                              <Badge key={field} variant="outline">
                                {field}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No major missing fields.
                          </p>
                        )}
                      </div>

                      <div className="rounded-2xl border p-4">
                        <p className="font-semibold mb-2">
                          Improvement Suggestions
                        </p>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          {effectiveProfileScore.improvementSuggestions.map(
                            (suggestion, index) => (
                              <li key={`${suggestion}-${index}`} className="flex gap-2">
                                <CheckCircle2 className="h-4 w-4 mt-0.5 text-primary" />
                                <span>{suggestion}</span>
                              </li>
                            )
                          )}
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {data.recommendations.map((alumni, index) => (
                  <motion.div
                    key={`${alumni.email}-${index}`}
                    initial={{
                      opacity: 0,
                      y: 16,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    transition={{
                      duration: 0.3,
                      delay: index * 0.08,
                    }}
                  >
                    <Card className="rounded-3xl shadow-lg h-full">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <CardTitle className="text-xl">
                              {alumni.name}
                            </CardTitle>

                            <CardDescription>{alumni.email}</CardDescription>
                          </div>

                          <Badge className="rounded-full">Top {index + 1}</Badge>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-2xl bg-muted/50 p-3">
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Percent className="h-4 w-4" />
                              Match
                            </p>
                            <p className="text-2xl font-bold">
                              {alumni.matchPercentage}%
                            </p>
                          </div>

                          <div className="rounded-2xl bg-muted/50 p-3">
                            <p className="text-sm text-muted-foreground">
                              Confidence
                            </p>
                            <Badge variant={getConfidenceVariant(alumni.confidenceLevel)}>
                              {alumni.confidenceLevel || "N/A"}
                            </Badge>
                          </div>
                        </div>

                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2">
                            <GraduationCap className="h-4 w-4 text-muted-foreground" />
                            <span>{alumni.domain || "Domain not provided"}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-muted-foreground" />
                            <span>
                              {alumni.jobRole || "Job role not provided"}
                              {alumni.company ? ` at ${alumni.company}` : ""}
                            </span>
                          </div>

                          {alumni.clusterName && (
                            <div className="flex items-center gap-2">
                              <Network className="h-4 w-4 text-muted-foreground" />
                              <span>{alumni.clusterName}</span>
                            </div>
                          )}
                        </div>

                        {alumni.matchedKeywords &&
                          alumni.matchedKeywords.length > 0 && (
                            <div>
                              <p className="text-sm font-medium mb-2">
                                Matched Keywords
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {alumni.matchedKeywords.map((keyword) => (
                                  <Badge key={keyword} variant="outline">
                                    {keyword}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}

                        <div className="rounded-2xl bg-muted/50 p-4">
                          <p className="text-sm font-medium flex items-center gap-2 mb-1">
                            <Sparkles className="h-4 w-4 text-primary" />
                            Recommendation Reason
                          </p>

                          <p className="text-sm text-muted-foreground">
                            {alumni.reason}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {effectiveSkillGaps.length > 0 && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Lightbulb className="h-5 w-5 text-primary" />
                      Skill Gap Analysis
                    </CardTitle>

                    <CardDescription>
                      Skills missing from the student profile but common in the assigned cluster or mentor profile set.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {effectiveSkillGaps.map((gap, index) => (
                      <div
                        key={`${gap.skill}-${index}`}
                        className="rounded-3xl border p-5 bg-muted/50"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-lg font-semibold">{gap.skill}</p>
                          <Badge variant="outline">{gap.currentStatus}</Badge>
                        </div>

                        <p className="mt-3 text-sm text-muted-foreground">
                          {gap.whyImportant}
                        </p>

                        <p className="mt-3 text-sm font-medium">
                          Recommended Action
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {gap.recommendedAction}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {effectiveLearningRecommendations.length > 0 && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-primary" />
                      Learning Path Recommendations
                    </CardTitle>

                    <CardDescription>
                      More meaningful learning resources based on the student cluster and missing skills.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {effectiveLearningRecommendations.map((item, index) => (
                      <div
                        key={`${item.skill}-${index}`}
                        className="rounded-3xl border p-5 bg-muted/50"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm text-muted-foreground">Skill</p>
                            <p className="text-lg font-semibold">{item.skill}</p>
                          </div>

                          {item.priority && (
                            <Badge>{item.priority} Priority</Badge>
                          )}
                        </div>

                        <p className="mt-3 font-medium">Resource</p>
                        <p className="text-sm text-muted-foreground">
                          {item.resource}
                        </p>

                        <p className="mt-3 text-sm text-muted-foreground">
                          {item.reason}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {effectiveCareerPath && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Route className="h-5 w-5 text-primary" />
                      Career Path Recommendation
                    </CardTitle>

                    <CardDescription>
                      A career direction generated from the student's domain and assigned cluster.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="rounded-2xl bg-muted/50 p-4">
                      <p className="text-sm text-muted-foreground">Domain</p>
                      <p className="text-xl font-semibold">
                        {effectiveCareerPath.domain}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {effectiveCareerPath.path.map((step, index) => (
                        <div
                          key={`${step}-${index}`}
                          className="rounded-2xl border p-4 flex items-center gap-3"
                        >
                          <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                            {index + 1}
                          </div>
                          <p className="font-semibold">{step}</p>
                        </div>
                      ))}
                    </div>

                    <p className="text-sm text-muted-foreground">
                      {effectiveCareerPath.reason}
                    </p>
                  </CardContent>
                </Card>
              )}

              {effectivePeerSuggestions.length > 0 && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-primary" />
                      Peer Suggestions
                    </CardTitle>

                    <CardDescription>
                      Students with similar profiles for networking and collaboration.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {effectivePeerSuggestions.map((peer, index) => (
                      <div
                        key={`${peer.name}-${index}`}
                        className="rounded-3xl border p-5 bg-muted/50"
                      >
                        <p className="text-sm text-muted-foreground">Name</p>
                        <p className="text-lg font-semibold">{peer.name}</p>

                        <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                          <p>{peer.domain || "Domain not provided"}</p>
                          <p>{peer.branch || "Branch not provided"}</p>
                          <p>{peer.email || "Email not provided"}</p>
                          <p>
                            {peer.linkedinUrl
                              ? `LinkedIn: ${peer.linkedinUrl}`
                              : "LinkedIn not provided"}
                          </p>
                        </div>

                        <div className="mt-3 rounded-2xl bg-muted p-3">
                          <p className="text-sm text-muted-foreground">
                            Similarity
                          </p>
                          <p className="text-lg font-semibold">
                            {peer.similarityScore}%
                          </p>
                        </div>

                        {peer.commonInterests?.length > 0 && (
                          <div className="mt-3 text-sm">
                            <p className="font-medium">Common Interests</p>
                            <p>{peer.commonInterests.join(", ")}</p>
                          </div>
                        )}

                        <div className="mt-3 rounded-2xl bg-primary/10 p-3">
                          <p className="text-sm font-medium">
                            Peer Collaboration Reason
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {peer.collaborationReason ||
                              "Suggested based on profile similarity."}
                          </p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {data.domainSummary && data.domainSummary.length > 0 && (
                <Card className="rounded-3xl shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <PieChart className="h-5 w-5 text-primary" />
                      Domain-wise Dashboard Summary
                    </CardTitle>

                    <CardDescription>
                      Dataset-level summary showing how profiles are distributed by domain.
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <div className="overflow-x-auto rounded-2xl border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/70">
                          <tr>
                            <th className="text-left p-3 font-semibold">Domain</th>
                            <th className="text-left p-3 font-semibold">Profiles</th>
                            <th className="text-left p-3 font-semibold">Students</th>
                            <th className="text-left p-3 font-semibold">Alumni</th>
                            <th className="text-left p-3 font-semibold">
                              Avg. Profile Completeness
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {data.domainSummary.map((domain, index) => (
                            <tr
                              key={`${domain.domain}-${index}`}
                              className="border-t hover:bg-muted/40"
                            >
                              <td className="p-3 font-medium">{domain.domain}</td>
                              <td className="p-3">{domain.totalProfiles}</td>
                              <td className="p-3">{domain.students}</td>
                              <td className="p-3">{domain.alumni}</td>
                              <td className="p-3">
                                {domain.averageProfileCompleteness}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}

              {data.finalSegmentedUsers &&
                data.finalSegmentedUsers.length > 0 && (
                  <Card className="rounded-3xl shadow-lg">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Table2 className="h-5 w-5 text-primary" />
                        Final Segmented Users
                      </CardTitle>

                      <CardDescription>
                        This table shows each MongoDB profile after K-Means clustering and cluster interpretation.
                      </CardDescription>
                    </CardHeader>

                    <CardContent>
                      <div className="overflow-x-auto rounded-2xl border">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/70">
                            <tr>
                              <th className="text-left p-3 font-semibold">Name</th>
                              <th className="text-left p-3 font-semibold">Role</th>
                              <th className="text-left p-3 font-semibold">Domain</th>
                              <th className="text-left p-3 font-semibold">Branch</th>
                              <th className="text-left p-3 font-semibold">Cluster</th>
                              <th className="text-left p-3 font-semibold">
                                Cluster Name
                              </th>
                              <th className="text-left p-3 font-semibold">
                                Completeness
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {data.finalSegmentedUsers.map((user, index) => (
                              <tr
                                key={`${user.name}-${index}`}
                                className="border-t hover:bg-muted/40"
                              >
                                <td className="p-3 font-medium">{user.name}</td>
                                <td className="p-3 capitalize">{user.role}</td>
                                <td className="p-3">
                                  {user.domain || "Not provided"}
                                </td>
                                <td className="p-3">
                                  {user.branch || "Not provided"}
                                </td>
                                <td className="p-3">
                                  <Badge variant="outline">
                                    Cluster {user.cluster}
                                  </Badge>
                                </td>
                                <td className="p-3">{user.clusterName}</td>
                                <td className="p-3">
                                  {user.profileCompletenessScore ?? "N/A"}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                )}

              <Card className="rounded-3xl shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Network className="h-5 w-5 text-primary" />
                    Cluster Summary
                  </CardTitle>

                  <CardDescription>
                    Duplicate cluster names are handled using Group A / Group B labels when needed.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3">
                  {data.clusterSummary.map((cluster) => (
                    <div
                      key={cluster.cluster}
                      className="rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
                    >
                      <div>
                        <p className="text-sm text-muted-foreground">Cluster</p>
                        <p className="font-bold">Cluster {cluster.cluster}</p>
                      </div>

                      <div className="md:col-span-2">
                        <p className="text-sm text-muted-foreground">Name</p>
                        <p className="font-semibold">{cluster.clusterName}</p>
                        {cluster.baseClusterName &&
                          cluster.baseClusterName !== cluster.clusterName && (
                            <p className="text-xs text-muted-foreground">
                              Base: {cluster.baseClusterName}
                            </p>
                          )}
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground">Profiles</p>
                        <p className="font-semibold">{cluster.totalProfiles}</p>
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground">
                          Student / Alumni
                        </p>
                        <p className="font-semibold">
                          {cluster.students} / {cluster.alumni}
                        </p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="rounded-3xl shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    ML Graphs and Visualizations
                  </CardTitle>

                  <CardDescription>
                    Visual evidence for K-Means selection, cluster quality, profile clustering, and distribution.
                  </CardDescription>
                </CardHeader>

                <CardContent className="grid grid-cols-1 gap-6">
                  {data.graphs?.elbowGraph && (
                    <div className="rounded-3xl border p-4">
                      <h3 className="font-bold mb-2">Elbow Method Graph</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Shows how K-Means cluster compactness changes for different K values.
                      </p>
                      <img
                        src={data.graphs.elbowGraph}
                        alt="Elbow Method Graph"
                        className="w-full max-w-3xl mx-auto rounded-2xl border"
                      />
                    </div>
                  )}

                  {data.graphs?.silhouetteGraph && (
                    <div className="rounded-3xl border p-4">
                      <h3 className="font-bold mb-2">Silhouette Score Graph</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Compares cluster separation quality across different K values.
                      </p>
                      <img
                        src={data.graphs.silhouetteGraph}
                        alt="Silhouette Score Graph"
                        className="w-full max-w-3xl mx-auto rounded-2xl border"
                      />
                    </div>
                  )}

                  {data.graphs?.pcaGraph && (
                    <div className="rounded-3xl border p-4">
                      <h3 className="font-bold mb-2">PCA Cluster Visualization</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Reduces TF-IDF vectors into two dimensions to visualize user clusters.
                      </p>
                      <img
                        src={data.graphs.pcaGraph}
                        alt="PCA Cluster Visualization"
                        className="w-full max-w-3xl mx-auto rounded-2xl border"
                      />
                    </div>
                  )}

                  {data.graphs?.clusterDistributionGraph && (
                    <div className="rounded-3xl border p-4">
                      <h3 className="font-bold mb-2">Cluster Distribution Graph</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Shows how many profiles are assigned to each K-Means cluster.
                      </p>
                      <img
                        src={data.graphs.clusterDistributionGraph}
                        alt="Cluster Distribution Graph"
                        className="w-full max-w-3xl mx-auto rounded-2xl border"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
};

export default MLRecommendationsPage;
