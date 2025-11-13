import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Target, CheckCircle, Sparkles, TrendingUp } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-6">
          {/* Hero Section */}
          <section className="py-20 md:py-28">
            <div className="max-w-4xl mx-auto text-center space-y-8">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium">
                <Target className="w-4 h-4" />
                <span>Trusted by 10,000+ job seekers</span>
              </div>
              
              <h1 className="text-5xl md:text-6xl font-semibold tracking-tight">
                Get Your CV Past ATS Systems
              </h1>
              
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
                Analyze your CV for ATS compatibility, get match scores against job postings, and receive AI-powered suggestions to improve your resume.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                <Button
                  size="lg"
                  className="text-lg px-8"
                  onClick={() => window.location.href = "/api/login"}
                  data-testid="button-login"
                >
                  Get Started Free
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="text-lg px-8"
                  onClick={() => {
                    document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Learn More
                </Button>
              </div>
            </div>
          </section>

          {/* Features Section */}
          <section id="features" className="py-20 border-t">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-semibold mb-4">
                Why JobHuntr?
              </h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                Everything you need to optimize your CV and stand out to employers
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="p-6 rounded-lg border bg-card space-y-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">ATS Compatibility Analysis</h3>
                <p className="text-muted-foreground">
                  Get a detailed score showing how well your CV passes through Applicant Tracking Systems used by employers.
                </p>
              </div>

              <div className="p-6 rounded-lg border bg-card space-y-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Target className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Job Match Scoring</h3>
                <p className="text-muted-foreground">
                  See how well your CV matches specific job postings and identify missing keywords and skills.
                </p>
              </div>

              <div className="p-6 rounded-lg border bg-card space-y-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">AI-Powered Suggestions</h3>
                <p className="text-muted-foreground">
                  Receive actionable recommendations to improve your CV content, format, and keyword optimization.
                </p>
              </div>

              <div className="p-6 rounded-lg border bg-card space-y-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Track Your Progress</h3>
                <p className="text-muted-foreground">
                  Save your analyses and see how your CV improves over time with version comparison.
                </p>
              </div>

              <div className="p-6 rounded-lg border bg-card space-y-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold">Multiple Input Methods</h3>
                <p className="text-muted-foreground">
                  Upload PDF, DOCX, or TXT files, paste text directly, or import from LinkedIn.
                </p>
              </div>

              <div className="p-6 rounded-lg border bg-card space-y-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold">Private & Secure</h3>
                <p className="text-muted-foreground">
                  Your CV data is encrypted and secure. We never share your information with third parties.
                </p>
              </div>
            </div>
          </section>

          {/* CTA Section */}
          <section className="py-20 border-t">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <h2 className="text-3xl md:text-4xl font-semibold">
                Ready to Improve Your CV?
              </h2>
              <p className="text-lg text-muted-foreground">
                Join thousands of job seekers who have optimized their CVs with JobHuntr
              </p>
              <Button
                size="lg"
                className="text-lg px-8"
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-get-started"
              >
                Get Started Free
              </Button>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
