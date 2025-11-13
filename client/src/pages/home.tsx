import { useState, useReducer } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CVInput } from "@/components/cv-input";
import { JobPostingInput } from "@/components/job-posting-input";
import { ScoreGauge, ScoreGaugeSkeleton } from "@/components/score-gauge";
import { InsightsCard, InsightsCardSkeleton } from "@/components/insights-card";
import { SuggestionsSection, SuggestionsSectionSkeleton } from "@/components/suggestions-section";
import { KeywordsSection, KeywordsSectionSkeleton } from "@/components/keywords-section";
import { DimensionalScoresTable, DimensionalScoresTableSkeleton } from "@/components/dimensional-scores-table";
import { BulletPointAnalysis, BulletPointAnalysisSkeleton } from "@/components/bullet-point-analysis";
import { JobMatchInsights, JobMatchInsightsSkeleton } from "@/components/job-match-insights";
import { Header } from "@/components/header";
import { HeroSection } from "@/components/hero-section";
import { Footer } from "@/components/footer";
import { PricingModal } from "@/components/pricing-modal";
import { SaveCVModal } from "@/components/save-cv-modal";
import { useToast } from "@/hooks/use-toast";
import { useCredits } from "@/hooks/useCredits";
import { type CVAnalysisResponse } from "@shared/schema";
import { Loader2, ArrowRight, Coins, Save, CheckCircle2, Edit, ExternalLink } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

type CVSource = "file" | "paste" | "saved";
type SaveStatus = "idle" | "success" | "error";

interface AnalysisSession {
  source: CVSource | null;
  rawText: string;
  lastResultId: string | null;
  saveStatus: SaveStatus;
  savedCVId: string | null;
  modalOpen: boolean;
}

type AnalysisSessionAction =
  | { type: "SET_SESSION"; payload: { source: CVSource; rawText: string } }
  | { type: "ANALYSIS_SUCCESS"; payload: { resultId: string } }
  | { type: "OPEN_SAVE_MODAL" }
  | { type: "CLOSE_SAVE_MODAL" }
  | { type: "SAVE_SUCCESS"; payload: { cvId: string } }
  | { type: "SAVE_ERROR" }
  | { type: "RESET_SAVE_STATUS" }
  | { type: "RESET" };

function analysisSessionReducer(
  state: AnalysisSession,
  action: AnalysisSessionAction
): AnalysisSession {
  switch (action.type) {
    case "SET_SESSION":
      return {
        ...state,
        source: action.payload.source,
        rawText: action.payload.rawText,
        saveStatus: "idle",
        savedCVId: null,
      };
    case "ANALYSIS_SUCCESS":
      return { ...state, lastResultId: action.payload.resultId };
    case "OPEN_SAVE_MODAL":
      return { ...state, modalOpen: true };
    case "CLOSE_SAVE_MODAL":
      return { ...state, modalOpen: false };
    case "SAVE_SUCCESS":
      return {
        ...state,
        saveStatus: "success",
        savedCVId: action.payload.cvId,
        modalOpen: false,
      };
    case "SAVE_ERROR":
      return { ...state, saveStatus: "error", modalOpen: false };
    case "RESET_SAVE_STATUS":
      return {
        ...state,
        saveStatus: "idle",
        savedCVId: null,
        modalOpen: false,
      };
    case "RESET":
      return {
        source: null,
        rawText: "",
        lastResultId: null,
        saveStatus: "idle",
        savedCVId: null,
        modalOpen: false,
      };
    default:
      return state;
  }
}

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [selectedCVId, setSelectedCVId] = useState<string | null>(null);
  const [jobPosting, setJobPosting] = useState("");
  const [analysisResult, setAnalysisResult] = useState<CVAnalysisResponse | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [analysisSession, dispatchSession] = useReducer(analysisSessionReducer, {
    source: null,
    rawText: "",
    lastResultId: null,
    saveStatus: "idle",
    savedCVId: null,
    modalOpen: false,
  });
  const { toast } = useToast();
  const credits = useCredits();
  const [, navigate] = useLocation();

  const analysisMutation = useMutation({
    mutationFn: async () => {
      // Capture raw CV text and source before analysis
      let rawText = "";
      let source: CVSource;
      
      const formData = new FormData();
      
      if (selectedCVId) {
        formData.append("cvId", selectedCVId);
        source = "saved";
        // For saved CVs, we'll fetch the full data if user wants to save as copy
        rawText = ""; // Will be populated from saved CV if needed
      } else if (selectedFile) {
        formData.append("file", selectedFile);
        source = "file";
        // Read file content for saving later
        rawText = await selectedFile.text();
      } else if (pastedText) {
        formData.append("cvText", pastedText);
        source = "paste";
        rawText = pastedText;
      } else {
        throw new Error("Please provide a CV");
      }

      if (jobPosting) {
        formData.append("jobPostingText", jobPosting);
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Analysis failed");
      }

      const result = await response.json();
      
      // Return both result and session data
      return { result, source, rawText };
    },
    onSuccess: (data: { result: CVAnalysisResponse; source: CVSource; rawText: string }) => {
      setAnalysisResult(data.result);
      
      // Store session data after successful analysis
      dispatchSession({
        type: "SET_SESSION",
        payload: { source: data.source, rawText: data.rawText },
      });
      
      // Refetch credits after successful analysis
      credits.refetch();
      
      toast({
        title: "Analysis complete!",
        description: "Your CV has been analyzed successfully.",
      });
      
      // Scroll to results
      setTimeout(() => {
        document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    },
    onError: (error: Error) => {
      // Check if error is due to insufficient credits
      if (error.message.includes("Insufficient credits") || error.message.includes("Authentication required")) {
        setShowPricingModal(true);
        toast({
          title: "Credits Required",
          description: "You need more credits to continue analyzing CVs.",
          variant: "default",
        });
      } else {
        toast({
          title: "Analysis failed",
          description: error.message,
          variant: "destructive",
        });
      }
    },
  });

  // Save CV mutation
  const saveCVMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/cvs/parse-and-save", {
        cvText: analysisSession.rawText,
        name,
        analysisId: (analysisResult as any)?.analysisId,
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      dispatchSession({
        type: "SAVE_SUCCESS",
        payload: { cvId: data.id },
      });
      queryClient.invalidateQueries({ queryKey: ["/api/cvs"] });
      toast({
        title: "CV saved successfully!",
        description: "Your CV has been added to your library.",
      });
    },
    onError: (error: Error) => {
      dispatchSession({ type: "SAVE_ERROR" });
      toast({
        title: "Failed to save CV",
        description: error.message || "Please try again or use the manual CV builder.",
        variant: "destructive",
      });
    },
  });

  const handleAnalyze = () => {
    if (!selectedFile && !pastedText && !selectedCVId) {
      toast({
        title: "No CV provided",
        description: "Please upload a file, paste your CV text, or select a saved CV",
        variant: "destructive",
      });
      return;
    }

    if (pastedText && pastedText.length < 50) {
      toast({
        title: "CV too short",
        description: "Please provide at least 50 characters of CV text",
        variant: "destructive",
      });
      return;
    }

    // Reset only save status, preserve rawText in case of retry
    dispatchSession({ type: "RESET_SAVE_STATUS" });
    analysisMutation.mutate();
  };

  const handleSaveCV = (name: string) => {
    saveCVMutation.mutate(name);
  };

  // Generate default CV name from analysis result
  const getDefaultCVName = (): string => {
    const today = new Date();
    const formattedDate = today.toLocaleDateString("en-US", { 
      month: "short", 
      day: "numeric", 
      year: "numeric" 
    });
    
    // Try to extract name from raw parse data if available
    const contactName = (analysisResult as any)?.rawParse?.contact?.fullName;
    
    if (contactName) {
      return `${contactName} – ${formattedDate}`;
    }
    
    return `CV – ${formattedDate}`;
  };

  const isAnalyzing = analysisMutation.isPending;
  const isSavingCV = saveCVMutation.isPending;
  const canSaveCV = analysisResult && analysisSession.source !== "saved" && analysisSession.saveStatus !== "success" && analysisSession.rawText.trim().length > 0;
  const showSaveButton = canSaveCV;
  const showEditButton = analysisResult && analysisSession.source === "saved";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-6">
          <HeroSection />

          <section className="pb-12">
            <div className="max-w-3xl mx-auto space-y-8">
              {/* Credits display */}
              {!credits.isLoading && (
                <div className="flex items-center justify-center gap-2 p-3 bg-muted rounded-lg" data-testid="credits-display">
                  <Coins className="w-5 h-5 text-primary" />
                  <span className="font-medium">
                    {credits.totalRemaining} {credits.totalRemaining === 1 ? "analysis" : "analyses"} remaining
                  </span>
                  {credits.freeAnalysesRemaining > 0 && (
                    <span className="text-xs text-muted-foreground">
                      ({credits.freeAnalysesRemaining} free)
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPricingModal(true)}
                    className="ml-2"
                    data-testid="button-buy-credits"
                  >
                    Buy More
                  </Button>
                </div>
              )}

              <CVInput
                onFileSelect={(file) => {
                  setSelectedFile(file);
                  setPastedText("");
                  setSelectedCVId(null);
                }}
                onTextPaste={(text) => {
                  setPastedText(text);
                  setSelectedFile(null);
                  setSelectedCVId(null);
                }}
                onSavedCVSelect={(cvId) => {
                  setSelectedCVId(cvId);
                  setSelectedFile(null);
                  setPastedText("");
                }}
                selectedFile={selectedFile}
                pastedText={pastedText}
                selectedCVId={selectedCVId}
                disabled={isAnalyzing}
              />

              <JobPostingInput
                value={jobPosting}
                onChange={setJobPosting}
                disabled={isAnalyzing}
              />

              <div className="flex justify-center pt-4">
                <Button
                  size="lg"
                  className="min-w-48 text-base"
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || (!selectedFile && !pastedText && !selectedCVId)}
                  data-testid="button-analyze"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze My CV
                      <ArrowRight className="w-5 h-5 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </section>

          {(isAnalyzing || analysisResult) && (
            <section id="results" className="py-16 border-t">
              <div className="space-y-16">
                {/* Save to CV Library / Edit CV Actions */}
                {!isAnalyzing && (showSaveButton || showEditButton) && (
                  <div className="flex justify-center gap-4">
                    {showSaveButton && (
                      <Button
                        onClick={() => dispatchSession({ type: "OPEN_SAVE_MODAL" })}
                        variant="default"
                        size="lg"
                        data-testid="button-save-to-library"
                      >
                        <Save className="w-5 h-5 mr-2" />
                        Save to CV Library
                      </Button>
                    )}
                    {showEditButton && selectedCVId && (
                      <Button
                        onClick={() => navigate(`/cv-builder?id=${selectedCVId}`)}
                        variant="default"
                        size="lg"
                        data-testid="button-edit-cv"
                      >
                        <Edit className="w-5 h-5 mr-2" />
                        Edit in Builder
                      </Button>
                    )}
                  </div>
                )}

                {/* Success Banner */}
                {analysisSession.saveStatus === "success" && analysisSession.savedCVId && (
                  <Alert className="max-w-3xl mx-auto" data-testid="alert-save-success">
                    <CheckCircle2 className="w-5 h-5" />
                    <AlertDescription className="flex items-center justify-between">
                      <span>CV saved successfully to your library!</span>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate("/cv-library")}
                          data-testid="button-view-library"
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          View in Library
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/cv-builder?id=${analysisSession.savedCVId}`)}
                          data-testid="button-continue-editing"
                        >
                          <Edit className="w-4 h-4 mr-2" />
                          Continue Editing
                        </Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Scores Section */}
                <div>
                  <h2 className="text-3xl font-semibold text-center mb-12">Your Scores</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12 max-w-4xl mx-auto">
                    {isAnalyzing ? (
                      <>
                        <ScoreGaugeSkeleton />
                        <ScoreGaugeSkeleton />
                      </>
                    ) : analysisResult ? (
                      <>
                        <ScoreGauge
                          score={analysisResult.atsScore}
                          label="ATS Compatibility Score"
                        />
                        {analysisResult.matchScore !== null && (
                          <ScoreGauge
                            score={analysisResult.matchScore}
                            label="Job Match Score"
                          />
                        )}
                      </>
                    ) : null}
                  </div>
                </div>

                {/* Insights Section */}
                <div>
                  <h2 className="text-3xl font-semibold text-center mb-12">Detailed Analysis</h2>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {isAnalyzing ? (
                      <>
                        <InsightsCardSkeleton />
                        <InsightsCardSkeleton />
                      </>
                    ) : analysisResult ? (
                      <>
                        <InsightsCard
                          title="Strengths"
                          items={analysisResult.strengths}
                          type="strength"
                        />
                        <InsightsCard
                          title="Areas to Improve"
                          items={analysisResult.weaknesses}
                          type="weakness"
                        />
                      </>
                    ) : null}
                  </div>
                </div>

                {/* Suggestions Section */}
                {isAnalyzing ? (
                  <SuggestionsSectionSkeleton />
                ) : analysisResult?.suggestions && analysisResult.suggestions.length > 0 ? (
                  <SuggestionsSection suggestions={analysisResult.suggestions} />
                ) : null}

                {/* Keywords Section */}
                {isAnalyzing ? (
                  <KeywordsSectionSkeleton />
                ) : analysisResult?.keywords && analysisResult.keywords.length > 0 ? (
                  <KeywordsSection keywords={analysisResult.keywords} />
                ) : null}

                {/* Enhanced Analysis: Dimensional Scores */}
                {isAnalyzing ? (
                  <DimensionalScoresTableSkeleton />
                ) : analysisResult?.dimensionalScores ? (
                  <DimensionalScoresTable scores={analysisResult.dimensionalScores} />
                ) : null}

                {/* Enhanced Analysis: Job Match Insights */}
                {!isAnalyzing && analysisResult?.jobMatchDetails ? (
                  <JobMatchInsights details={analysisResult.jobMatchDetails} />
                ) : isAnalyzing && jobPosting.trim().length > 0 ? (
                  <JobMatchInsightsSkeleton />
                ) : null}

                {/* Enhanced Analysis: Bullet Point Feedback */}
                {isAnalyzing ? (
                  <BulletPointAnalysisSkeleton />
                ) : analysisResult?.bulletPointAnalysis && analysisResult.bulletPointAnalysis.length > 0 ? (
                  <BulletPointAnalysis analyses={analysisResult.bulletPointAnalysis} />
                ) : null}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />

      <PricingModal
        open={showPricingModal}
        onOpenChange={(open) => {
          setShowPricingModal(open);
          if (!open) {
            credits.refetch();
          }
        }}
        freeAnalysesRemaining={credits.freeAnalysesRemaining}
        creditsRemaining={credits.creditsRemaining}
      />

      <SaveCVModal
        open={analysisSession.modalOpen}
        onOpenChange={(open) => {
          if (!open) {
            dispatchSession({ type: "CLOSE_SAVE_MODAL" });
          }
        }}
        onSave={handleSaveCV}
        defaultName={getDefaultCVName()}
        isSaving={isSavingCV}
      />
    </div>
  );
}
