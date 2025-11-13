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
import { useToast } from "@/hooks/use-toast";
import { type CVAnalysisResponse } from "@shared/schema";
import { Loader2, ArrowRight } from "lucide-react";

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [jobPosting, setJobPosting] = useState("");
  const [analysisResult, setAnalysisResult] = useState<CVAnalysisResponse | null>(null);
  const { toast } = useToast();

  const analysisMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      
      if (selectedFile) {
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
      toast({
        title: "Analysis failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAnalyze = () => {
    if (!selectedFile && !pastedText) {
      toast({
        title: "No CV provided",
        description: "Please upload a file or paste your CV text",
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
              <CVInput
                onFileSelect={setSelectedFile}
                onTextPaste={setPastedText}
                selectedFile={selectedFile}
                pastedText={pastedText}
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
                  disabled={isAnalyzing || (!selectedFile && !pastedText)}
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
    </div>
  );
}
