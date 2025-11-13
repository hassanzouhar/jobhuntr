import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";

interface BulletAnalysis {
  original: string;
  problems: string[];
  improved: string;
}

interface ExperienceAnalysis {
  experienceTitle: string;
  bullets: BulletAnalysis[];
}

interface BulletPointAnalysisProps {
  analyses: ExperienceAnalysis[];
}

export function BulletPointAnalysis({ analyses }: BulletPointAnalysisProps) {
  if (!analyses || analyses.length === 0) {
    return null;
  }

  return (
    <Card data-testid="bullet-point-analysis">
      <CardHeader>
        <CardTitle>Bullet Point Feedback</CardTitle>
        <CardDescription>
          Detailed analysis and improvement suggestions for each work experience bullet
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-8">
          {analyses.map((experience, expIndex) => (
            <div key={expIndex} data-testid={`experience-${expIndex}`}>
              <h3 className="font-semibold text-lg mb-4" data-testid={`experience-title-${expIndex}`}>
                {experience.experienceTitle}
              </h3>
              
              <div className="space-y-6">
                {experience.bullets.map((bullet, bulletIndex) => (
                  <div 
                    key={bulletIndex} 
                    className="space-y-3 p-4 rounded-lg bg-muted/30"
                    data-testid={`bullet-${expIndex}-${bulletIndex}`}
                  >
                    {/* Original Bullet */}
                    <div className="space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 mt-0.5 text-red-500 flex-shrink-0" />
                        <div className="flex-1 space-y-2">
                          <p className="text-sm font-medium">Original:</p>
                          <p className="text-sm text-muted-foreground" data-testid={`original-${expIndex}-${bulletIndex}`}>
                            {bullet.original}
                          </p>
                        </div>
                      </div>
                      
                      {/* Problems */}
                      {bullet.problems.length > 0 && (
                        <div className="ml-6 flex flex-wrap gap-1" data-testid={`problems-${expIndex}-${bulletIndex}`}>
                          {bullet.problems.map((problem, idx) => (
                            <Badge 
                              key={idx} 
                              variant="secondary" 
                              className="text-xs"
                              data-testid={`problem-${expIndex}-${bulletIndex}-${idx}`}
                            >
                              {problem}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex justify-center">
                      <ArrowRight className="w-4 h-4 text-muted-foreground" />
                    </div>

                    {/* Improved Bullet */}
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">Improved:</p>
                        <p className="text-sm mt-1" data-testid={`improved-${expIndex}-${bulletIndex}`}>
                          {bullet.improved}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {expIndex < analyses.length - 1 && <Separator className="mt-8" />}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function BulletPointAnalysisSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-64 mt-2" />
      </CardHeader>
      <CardContent>
        <div className="space-y-8">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="h-6 w-64 mb-4" />
              <div className="space-y-6">
                {Array.from({ length: 3 }).map((_, j) => (
                  <div key={j} className="space-y-3 p-4 rounded-lg bg-muted/30">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <div className="flex gap-2">
                      <Skeleton className="h-5 w-20" />
                      <Skeleton className="h-5 w-24" />
                    </div>
                    <Skeleton className="h-4 w-full mt-4" />
                    <Skeleton className="h-4 w-4/5" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
