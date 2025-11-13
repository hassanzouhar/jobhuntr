import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { type CV, type Analysis } from "@shared/schema";
import { Plus, FileText, Edit, Trash2, Download, History, Search, FileSearch, AlertCircle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import { format } from "date-fns";
import { ViewAnalysesModal } from "@/components/view-analyses-modal";

type CVWithAnalyses = CV & {
  latestAnalysis: Analysis | null;
  analysisCount: number;
};

export default function MyCVs() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [cvToDelete, setCvToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewAnalysesModalOpen, setViewAnalysesModalOpen] = useState(false);
  const [selectedCvId, setSelectedCvId] = useState<string | null>(null);

  // Fetch CVs with analyses in a single request
  const { data: cvs, isLoading, error } = useQuery<CVWithAnalyses[]>({
    queryKey: ["/api/cvs", { includeAnalyses: true }],
    queryFn: async () => {
      const response = await fetch('/api/cvs?includeAnalyses=true', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch CVs');
      return response.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (cvId: string) => {
      await apiRequest("DELETE", `/api/cvs/${cvId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cvs"] });
      toast({
        title: "Success",
        description: "CV deleted successfully",
      });
      setDeleteDialogOpen(false);
      setCvToDelete(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete CV",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string) => {
    setCvToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (cvToDelete) {
      deleteMutation.mutate(cvToDelete);
    }
  };

  const handleExport = async (cv: CV, format: 'json' | 'html') => {
    try {
      const response = await fetch(`/api/cvs/${cv.id}/export/${format}`, {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cv.name}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Success",
        description: `CV exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to export CV",
        variant: "destructive",
      });
    }
  };

  const handleViewAnalyses = (cvId: string) => {
    setSelectedCvId(cvId);
    setViewAnalysesModalOpen(true);
  };

  const getScoreBadgeVariant = (score: number): "default" | "secondary" | "destructive" => {
    if (score >= 80) return "default";
    if (score >= 60) return "secondary";
    return "destructive";
  };

  const filteredCVs = cvs?.filter((cv: CVWithAnalyses) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      cv.name.toLowerCase().includes(query) ||
      cv.contactInfo.fullName.toLowerCase().includes(query) ||
      cv.contactInfo.email.toLowerCase().includes(query)
    );
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading CVs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-6xl py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold" data-testid="heading-my-cvs">My CVs</h1>
            <p className="text-muted-foreground">Manage your CVs and view their analyses</p>
          </div>
          <Button onClick={() => setLocation("/cv-builder")} data-testid="button-create-cv">
            <Plus className="w-4 h-4 mr-2" />
            Create CV
          </Button>
        </div>

        {/* Error State */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Failed to load CVs. Please try refreshing the page.
            </AlertDescription>
          </Alert>
        )}

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search CVs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-cvs"
          />
        </div>

        {/* CV Grid */}
        {!filteredCVs || filteredCVs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No CVs found</h3>
              <p className="text-muted-foreground text-center mb-6">
                {searchQuery
                  ? "No CVs match your search criteria"
                  : "Get started by creating your first CV"}
              </p>
              {!searchQuery && (
                <Button onClick={() => setLocation("/cv-builder")} data-testid="button-create-first-cv">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First CV
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCVs.map((cv: CVWithAnalyses) => {
              const latestAnalysis = cv.latestAnalysis;
              const analysisCount = cv.analysisCount || 0;

              return (
                <Card key={cv.id} className="hover-elevate" data-testid={`card-cv-${cv.id}`}>
                  <CardHeader className="space-y-3 pb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-lg truncate" data-testid={`text-cv-name-${cv.id}`}>
                          {cv.name}
                        </CardTitle>
                        <CardDescription className="truncate" data-testid={`text-cv-contact-${cv.id}`}>
                          {cv.contactInfo.fullName}
                        </CardDescription>
                      </div>
                      {latestAnalysis && (
                        <Badge
                          variant={getScoreBadgeVariant(latestAnalysis.atsScore)}
                          data-testid={`badge-ats-score-${cv.id}`}
                        >
                          ATS {latestAnalysis.atsScore}%
                        </Badge>
                      )}
                    </div>

                    {latestAnalysis && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <FileSearch className="w-3 h-3" />
                        <span data-testid={`text-last-analyzed-${cv.id}`}>
                          Last analyzed {format(new Date(latestAnalysis.createdAt), "MMM d, yyyy")}
                        </span>
                      </div>
                    )}

                    {analysisCount > 0 && (
                      <div className="text-xs text-muted-foreground" data-testid={`text-analysis-count-${cv.id}`}>
                        {analysisCount} {analysisCount === 1 ? 'analysis' : 'analyses'}
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-2 pt-0">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLocation(`/?cvId=${cv.id}`)}
                        className="flex-1"
                        data-testid={`button-analyze-${cv.id}`}
                      >
                        <FileSearch className="w-3 h-3 mr-1" />
                        Analyze
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLocation(`/cv-builder?id=${cv.id}`)}
                        className="flex-1"
                        data-testid={`button-edit-${cv.id}`}
                      >
                        <Edit className="w-3 h-3 mr-1" />
                        Edit
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {analysisCount > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewAnalyses(cv.id)}
                          className="flex-1"
                          data-testid={`button-view-history-${cv.id}`}
                        >
                          <History className="w-3 h-3 mr-1" />
                          View History
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleExport(cv, 'html')}
                        className="flex-1"
                        data-testid={`button-export-${cv.id}`}
                      >
                        <Download className="w-3 h-3 mr-1" />
                        Export
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(cv.id)}
                        data-testid={`button-delete-${cv.id}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent data-testid="dialog-delete-cv">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete CV</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this CV? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover-elevate"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View Analyses Modal */}
      {selectedCvId && (
        <ViewAnalysesModal
          cvId={selectedCvId}
          open={viewAnalysesModalOpen}
          onOpenChange={setViewAnalysesModalOpen}
        />
      )}
    </div>
  );
}
