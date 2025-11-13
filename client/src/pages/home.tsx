import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CVInput } from "@/components/cv-input";
import { JobPostingInput } from "@/components/job-posting-input";
import { ScoreGauge, ScoreGaugeSkeleton } from "@/components/score-gauge";
import { InsightsCard, InsightsCardSkeleton } from "@/components/insights-card";
import { SuggestionsSection, SuggestionsSectionSkeleton } from "@/components/suggestions-section";
import { KeywordsSection, KeywordsSectionSkeleton } from "@/components/keywords-section";
import { Header } from "@/components/header";
import { HeroSection } from "@/components/hero-section";
import { Footer } from "@/components/footer";
import { PricingModal } from "@/components/pricing-modal";
import { useToast } from "@/hooks/use-toast";
import { useCredits } from "@/hooks/useCredits";
import { type CVAnalysisResponse } from "@shared/schema";
import { Loader2, ArrowRight, Coins } from "lucide-react";

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [selectedCVId, setSelectedCVId] = useState<string | null>(null);
  const [jobPosting, setJobPosting] = useState("");
  const [analysisResult, setAnalysisResult] = useState<CVAnalysisResponse | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const { toast } = useToast();
  const credits = useCredits();

  const analysisMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      
      if (selectedCVId) {
        formData.append("cvId", selectedCVId);
      } else if (selectedFile) {
        formData.append("file", selectedFile);
      } else if (pastedText) {
        formData.append("cvText", pastedText);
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

      return response.json();
    },
    onSuccess: (data: CVAnalysisResponse) => {
      setAnalysisResult(data);
      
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

    analysisMutation.mutate();
  };

  const isAnalyzing = analysisMutation.isPending;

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
    </div>
  );
}
