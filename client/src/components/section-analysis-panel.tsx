import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Loader2, ChevronDown, ChevronRight, Sparkles, AlertCircle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SectionAnalysisPanelProps {
  cvId: string;
  sectionType: 'summary' | 'experience' | 'education' | 'skills' | 'other';
  sectionIndex?: number;
  sectionContent: string;
  sectionLabel?: string; // e.g., "Experience 1" or "Profile Summary"
}

interface SectionAnalysisResult {
  id: string;
  cvId: string;
  sectionType: string;
  sectionIndex: number | null;
  contentHash: string;
  analysisResult: {
    score: number;
    rationale: string;
    prioritizedIssues: string[];
    improvementDraft: string;
    alignmentFlag: boolean;
    metadata?: {
      tokensUsed?: number;
      aiModel?: string;
      previousSuggestion?: string;
    };
  };
  createdAt: string;
  updatedAt: string;
}

export function SectionAnalysisPanel({
  cvId,
  sectionType,
  sectionIndex,
  sectionContent,
  sectionLabel
}: SectionAnalysisPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  // Query for section analysis (fetch when panel is opened)
  const { data: analysis, isLoading: isLoadingAnalysis, refetch } = useQuery<SectionAnalysisResult>({
    queryKey: ["/api/cvs", cvId, "sections", sectionType, sectionIndex ?? null],
    enabled: isOpen, // Fetch when panel is opened
  });

  // Refetch when panel opens
  const handleToggle = (open: boolean) => {
    setIsOpen(open);
    if (open && !analysis) {
      refetch();
    }
  };

  // Mutation for re-evaluating section
  const reEvaluateMutation = useMutation({
    mutationFn: async () => {
      const endpoint = `/api/cvs/${cvId}/sections/${sectionType}/analyze${sectionIndex !== undefined ? `?index=${sectionIndex}` : ''}`;
      const res = await apiRequest("POST", endpoint, { content: sectionContent });
      return (await res.json()) as SectionAnalysisResult;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/cvs", cvId, "sections", sectionType, sectionIndex ?? null] 
      });
      queryClient.setQueryData(
        ["/api/cvs", cvId, "sections", sectionType, sectionIndex ?? null],
        data
      );
      toast({
        title: "Analysis Complete",
        description: "Section re-evaluated successfully",
      });
      setIsOpen(true);
    },
    onError: (error: any) => {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to analyze section",
        variant: "destructive",
      });
    },
  });

  const handleReEvaluate = () => {
    if (!sectionContent || sectionContent.trim().length === 0) {
      toast({
        title: "Empty Section",
        description: "Please add content to this section before analyzing",
        variant: "destructive",
      });
      return;
    }
    reEvaluateMutation.mutate();
  };

  const getScoreColor = (score: number) => {
    if (score >= 4) return "text-green-600 dark:text-green-400";
    if (score >= 3) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 4.5) return "Excellent";
    if (score >= 4) return "Good";
    if (score >= 3) return "Fair";
    if (score >= 2) return "Needs Work";
    return "Poor";
  };

  return (
    <div className="border-t pt-4 mt-4">
      <Collapsible open={isOpen} onOpenChange={handleToggle}>
        <div className="flex items-center justify-between gap-2">
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-2 text-sm"
              data-testid={`button-toggle-analysis-${sectionType}${sectionIndex !== undefined ? `-${sectionIndex}` : ''}`}
            >
              {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              <Sparkles className="h-4 w-4" />
              AI Analysis
              {analysis && (
                <Badge variant="outline" className="ml-2">
                  Score: {analysis.analysisResult.score.toFixed(1)}/5
                </Badge>
              )}
            </Button>
          </CollapsibleTrigger>
          
          <Button
            variant="outline"
            size="sm"
            onClick={handleReEvaluate}
            disabled={reEvaluateMutation.isPending || !sectionContent}
            data-testid={`button-reevaluate-${sectionType}${sectionIndex !== undefined ? `-${sectionIndex}` : ''}`}
          >
            {reEvaluateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                {analysis ? "Re-evaluate" : "Analyze"}
              </>
            )}
          </Button>
        </div>

        <CollapsibleContent className="mt-4">
          {isLoadingAnalysis ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : analysis ? (
            <div className="space-y-4">
              {/* Score Overview */}
              <div className="flex items-center gap-4 p-4 bg-muted rounded-md">
                <div className={`text-4xl font-bold ${getScoreColor(analysis.analysisResult.score)}`}>
                  {analysis.analysisResult.score.toFixed(1)}
                </div>
                <div className="flex-1">
                  <div className="font-semibold">{getScoreLabel(analysis.analysisResult.score)}</div>
                  <div className="text-sm text-muted-foreground">{analysis.analysisResult.rationale}</div>
                </div>
              </div>

              {/* Prioritized Issues */}
              {analysis.analysisResult.prioritizedIssues.length > 0 && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="font-semibold mb-2">Key Issues to Address:</div>
                    <ul className="list-disc list-inside space-y-1">
                      {analysis.analysisResult.prioritizedIssues.map((issue, idx) => (
                        <li key={idx} className="text-sm">{issue}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {/* Improvement Draft */}
              <div>
                <div className="font-semibold mb-2 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  Suggested Improvement:
                </div>
                <div className="p-4 bg-muted rounded-md text-sm whitespace-pre-wrap">
                  {analysis.analysisResult.improvementDraft}
                </div>
              </div>

              {/* Metadata */}
              {analysis.analysisResult.metadata && (
                <div className="text-xs text-muted-foreground">
                  Last analyzed: {new Date(analysis.updatedAt).toLocaleString()}
                </div>
              )}
            </div>
          ) : (
            <Alert>
              <AlertDescription>
                Click "Analyze" to get AI-powered feedback on this section.
              </AlertDescription>
            </Alert>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
