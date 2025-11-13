import { useQuery, useMutation } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { type Analysis } from "@shared/schema";
import { FileText, Trash2, Calendar, Search, Eye } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { format } from "date-fns";

export default function History() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<Analysis | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const hasRedirectedRef = useRef(false);

  const { data: analyses, isLoading, error } = useQuery<Analysis[]>({
    queryKey: ["/api/analyses"],
    retry: false,
  });

  // Handle unauthorized access - only redirect once
  useEffect(() => {
    if (error && isUnauthorizedError(error) && !hasRedirectedRef.current) {
      hasRedirectedRef.current = true;
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [error, toast]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/analyses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/analyses"] });
      toast({
        title: "Analysis deleted",
        description: "Your CV analysis has been removed from history.",
      });
      setDeleteDialogOpen(false);
      setSelectedAnalysis(null);
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to delete analysis. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (analysis: Analysis) => {
    setSelectedAnalysis(analysis);
    setDeleteDialogOpen(true);
  };

  const handleView = (analysis: Analysis) => {
    setSelectedAnalysis(analysis);
    setViewDialogOpen(true);
  };

  const confirmDelete = () => {
    if (selectedAnalysis) {
      deleteMutation.mutate(selectedAnalysis.id);
    }
  };

  const filteredAnalyses = analyses?.filter((analysis) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      analysis.fileName?.toLowerCase().includes(query) ||
      analysis.cvText.toLowerCase().includes(query) ||
      analysis.jobPostingText?.toLowerCase().includes(query)
    );
  });

  const getScoreBadgeVariant = (score: number): "default" | "secondary" | "destructive" => {
    if (score >= 80) return "default";
    if (score >= 60) return "secondary";
    return "destructive";
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-semibold mb-2">Analysis History</h1>
            <p className="text-muted-foreground">
              View and manage your saved CV analyses
            </p>
          </div>

          <div className="mb-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search analyses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                data-testid="input-search"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32 mt-2" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-20 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredAnalyses && filteredAnalyses.length > 0 ? (
            <div className="space-y-4">
              {filteredAnalyses.map((analysis) => (
                <Card key={analysis.id} className="hover-elevate" data-testid={`card-analysis-${analysis.id}`}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <CardTitle className="text-lg truncate">
                            {analysis.fileName || "Pasted CV"}
                          </CardTitle>
                        </div>
                        <CardDescription className="flex items-center gap-2">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(analysis.createdAt), "PPP 'at' p")}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleView(analysis)}
                          data-testid={`button-view-${analysis.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(analysis)}
                          data-testid={`button-delete-${analysis.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">ATS Score:</span>
                        <Badge variant={getScoreBadgeVariant(analysis.atsScore)} data-testid={`badge-ats-${analysis.id}`}>
                          {analysis.atsScore}%
                        </Badge>
                      </div>
                      {analysis.matchScore !== null && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">Match Score:</span>
                          <Badge variant={getScoreBadgeVariant(analysis.matchScore)} data-testid={`badge-match-${analysis.id}`}>
                            {analysis.matchScore}%
                          </Badge>
                        </div>
                      )}
                      <div className="text-sm text-muted-foreground">
                        {analysis.jobPostingText ? "With job posting" : "General analysis"}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No analyses yet</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery ? "No analyses match your search." : "Start analyzing CVs to build your history."}
                </p>
                {!searchQuery && (
                  <Button onClick={() => window.location.href = "/"} data-testid="button-analyze-cv">
                    Analyze CV
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Analysis?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this CV analysis from your history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View Details Dialog */}
      <AlertDialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <AlertDialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">
              {selectedAnalysis?.fileName || "Pasted CV"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Analyzed on {selectedAnalysis && format(new Date(selectedAnalysis.createdAt), "PPP 'at' p")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          {selectedAnalysis && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">ATS Score</p>
                  <Badge variant={getScoreBadgeVariant(selectedAnalysis.atsScore)} className="text-lg px-3 py-1">
                    {selectedAnalysis.atsScore}%
                  </Badge>
                </div>
                {selectedAnalysis.matchScore !== null && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Match Score</p>
                    <Badge variant={getScoreBadgeVariant(selectedAnalysis.matchScore)} className="text-lg px-3 py-1">
                      {selectedAnalysis.matchScore}%
                    </Badge>
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold mb-2">Strengths</h4>
                <ul className="space-y-1 list-disc list-inside text-sm">
                  {selectedAnalysis.strengths.map((strength, idx) => (
                    <li key={idx}>{strength}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Weaknesses</h4>
                <ul className="space-y-1 list-disc list-inside text-sm">
                  {selectedAnalysis.weaknesses.map((weakness, idx) => (
                    <li key={idx}>{weakness}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Top Keywords</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedAnalysis.keywords.slice(0, 10).map((keyword, idx) => (
                    <Badge key={idx} variant="secondary">
                      {keyword.term} ({keyword.count})
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">AI Suggestions</h4>
                <ul className="space-y-2 text-sm">
                  {selectedAnalysis.suggestions.map((suggestion) => (
                    <li key={suggestion.id} className="flex items-start gap-2">
                      <span className="text-primary">•</span>
                      <span>{suggestion.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-close-view">Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Footer />
    </div>
  );
}
