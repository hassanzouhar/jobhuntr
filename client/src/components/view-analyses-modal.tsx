import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { type Analysis } from "@shared/schema";
import { format } from "date-fns";
import { FileSearch, Eye, Calendar } from "lucide-react";

interface ViewAnalysesModalProps {
  cvId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ViewAnalysesModal({ cvId, open, onOpenChange }: ViewAnalysesModalProps) {
  const [, setLocation] = useLocation();

  const { data: analyses, isLoading } = useQuery<Analysis[]>({
    queryKey: ["/api/cvs", cvId, "analyses"],
    enabled: open && !!cvId,
  });

  const getScoreBadgeVariant = (score: number): "default" | "secondary" | "destructive" => {
    if (score >= 80) return "default";
    if (score >= 60) return "secondary";
    return "destructive";
  };

  const handleViewDetails = (analysisId: string) => {
    onOpenChange(false);
    setLocation(`/analysis/${analysisId}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto" data-testid="modal-view-analyses">
        <DialogHeader>
          <DialogTitle data-testid="title-analyses-modal">Analysis History</DialogTitle>
          <DialogDescription data-testid="description-analyses-modal">
            View all analyses for this CV
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !analyses || analyses.length === 0 ? (
          <div className="text-center py-8">
            <FileSearch className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground" data-testid="text-no-analyses">
              No analyses yet for this CV
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {analyses.map((analysis) => (
              <Card
                key={analysis.id}
                className="hover-elevate"
                data-testid={`card-analysis-${analysis.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground" data-testid={`text-analysis-date-${analysis.id}`}>
                          {format(new Date(analysis.createdAt), "MMMM d, yyyy 'at' h:mm a")}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">ATS Score:</span>
                          <Badge
                            variant={getScoreBadgeVariant(analysis.atsScore)}
                            data-testid={`badge-ats-${analysis.id}`}
                          >
                            {analysis.atsScore}%
                          </Badge>
                        </div>

                        {analysis.matchScore !== null && (
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">Match Score:</span>
                            <Badge
                              variant={getScoreBadgeVariant(analysis.matchScore)}
                              data-testid={`badge-match-${analysis.id}`}
                            >
                              {analysis.matchScore}%
                            </Badge>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-4 text-xs text-muted-foreground">
                        <span data-testid={`text-strengths-count-${analysis.id}`}>
                          {analysis.strengths.length} strengths
                        </span>
                        <span data-testid={`text-weaknesses-count-${analysis.id}`}>
                          {analysis.weaknesses.length} weaknesses
                        </span>
                        <span data-testid={`text-suggestions-count-${analysis.id}`}>
                          {analysis.suggestions.length} suggestions
                        </span>
                      </div>

                      {analysis.jobPostingText && (
                        <Badge variant="outline" data-testid={`badge-job-match-${analysis.id}`}>
                          Job Match Analysis
                        </Badge>
                      )}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewDetails(analysis.id)}
                      data-testid={`button-view-details-${analysis.id}`}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
