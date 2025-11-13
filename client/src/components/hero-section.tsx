import { Target } from "lucide-react";

export function HeroSection() {
  return (
    <section className="py-16 md:py-20">
      <div className="max-w-4xl mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium">
          <Target className="w-4 h-4" />
          <span>Used by 10,000+ job seekers</span>
        </div>
        
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          Get Your CV Past ATS Systems
        </h1>
        
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
          Analyze your CV for compatibility with Applicant Tracking Systems, get match scores against job postings, and receive AI-powered suggestions to improve your resume.
        </p>
      </div>
    </section>
  );
}
