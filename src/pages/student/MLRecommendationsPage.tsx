import { useState } from "react";
import { motion } from "framer-motion";

import { Header } from "@/components/layout/Header";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

import {
  Brain,
  Search,
  UserRound,
  Briefcase,
  GraduationCap,
  Percent,
  Sparkles,
  Loader2,
  AlertTriangle,
  BarChart3,
  Network,
  Workflow,
  Database,
  Users,
  Table2,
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
  reason: string;
}

interface ClusterSummary {
  cluster: number;
  clusterName: string;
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
}

interface MLGraphs {
  elbowGraph?: string;
  pcaGraph?: string;
  clusterDistributionGraph?: string;
}

interface MLResponse {
  success: boolean;
  studentName: string;
  studentEmail: string;
  studentDomain: string;
  assignedCluster: string;
  totalProfilesUsed: number;
  totalStudents: number;
  totalAlumni: number;
  optimalK: number;
  finalSegmentedUsers?: SegmentedUser[];
  clusterSummary: ClusterSummary[];
  recommendations: Recommendation[];
  graphs: MLGraphs;
  message?: string;
}

const MLRecommendationsPage = () => {
  const [studentName, setStudentName] = useState("");
  const [data, setData] = useState<MLResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const fetchRecommendations = async () => {
    try {
      if (!studentName.trim()) {
        setErrorMessage("Please enter your full name.");
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      setData(null);

      const response = await api.get(
        `/ml/recommendations/${encodeURIComponent(studentName.trim())}`
      );

      setData(response.data);
    } catch (error: any) {
      console.log("ML RECOMMENDATION ERROR:", error);

      setErrorMessage(
        error?.response?.data?.message ||
          "Unable to generate ML recommendations."
      );
    } finally {
      setIsLoading(false);
    }
  };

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
                    MongoDB profile data is processed using TF-IDF, K-Means clustering, PCA visualization, and cosine similarity.
                  </p>
                </div>
              </div>
            </div>

            <CardContent className="p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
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
                />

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
              </div>

              {errorMessage && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 mt-0.5" />
                  <p>{errorMessage}</p>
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
                    <p className="text-lg font-semibold">{data.studentDomain}</p>
                  </div>

                  <div className="rounded-2xl bg-primary/10 p-4">
                    <p className="text-sm text-muted-foreground">Assigned Cluster</p>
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
                    <p className="text-sm text-muted-foreground">K Value</p>
                    <p className="text-2xl font-bold">{data.optimalK}</p>
                  </CardContent>
                </Card>
              </div>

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

                            <CardDescription>
                              {alumni.email}
                            </CardDescription>
                          </div>

                          <Badge className="rounded-full">
                            Top {index + 1}
                          </Badge>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-4">
                        <div className="flex items-center gap-2">
                          <Percent className="h-5 w-5 text-primary" />

                          <div>
                            <p className="text-sm text-muted-foreground">
                              Match Percentage
                            </p>
                            <p className="text-2xl font-bold">
                              {alumni.matchPercentage}%
                            </p>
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
                        </div>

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

              {data.finalSegmentedUsers && data.finalSegmentedUsers.length > 0 && (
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
                            <th className="text-left p-3 font-semibold">Cluster Name</th>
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
                              <td className="p-3">{user.domain || "Not provided"}</td>
                              <td className="p-3">{user.branch || "Not provided"}</td>
                              <td className="p-3">
                                <Badge variant="outline">
                                  Cluster {user.cluster}
                                </Badge>
                              </td>
                              <td className="p-3">{user.clusterName}</td>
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
                    This shows how MongoDB profiles were grouped by the K-Means model.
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
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground">Profiles</p>
                        <p className="font-semibold">{cluster.totalProfiles}</p>
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground">Student / Alumni</p>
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