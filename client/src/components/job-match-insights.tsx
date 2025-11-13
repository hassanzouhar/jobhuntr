import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, XCircle, Lightbulb, Target } from "lucide-react";

interface TailoringTip {
  section: string;
  suggestion: string;
  example?: string;
}

interface JobMatchInsightsProps {
  details: {
    requiredSkills: string[];
    matchingSkills: string[];
    missingSkills: string[];
    tailoringTips: TailoringTip[];
  };
}

export function JobMatchInsights({ details }: JobMatchInsightsProps) {
  const matchPercentage = details.requiredSkills.length > 0
    ? Math.round((details.matchingSkills.length / details.requiredSkills.length) * 100)
    : 0;

  return (
    <Card data-testid="job-match-insights">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Job Match Insights</span>
          <Badge variant={matchPercentage >= 70 ? "default" : "secondary"} className="text-sm" data-testid="match-percentage">
            {matchPercentage}% Skills Match
          </Badge>
        </CardTitle>
        <CardDescription>
          Detailed skill alignment and tailoring recommendations
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Required Skills Overview */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            <h3 className="font-semibold">Required Skills ({details.requiredSkills.length})</h3>
          </div>
          <div className="flex flex-wrap gap-2" data-testid="required-skills">
            {details.requiredSkills.map((skill, idx) => (
              <Badge key={idx} variant="outline" data-testid={`required-skill-${idx}`}>
                {skill}
              </Badge>
            ))}
          </div>
        </div>

        <Separator />

        {/* Matching Skills */}
        {details.matchingSkills.length > 0 && (
          <>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <h3 className="font-semibold">Skills You Have ({details.matchingSkills.length})</h3>
              </div>
              <div className="flex flex-wrap gap-2" data-testid="matching-skills">
                {details.matchingSkills.map((skill, idx) => (
                  <Badge 
                    key={idx} 
                    className="bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/20"
                    data-testid={`matching-skill-${idx}`}
                  >
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Missing Skills */}
        {details.missingSkills.length > 0 && (
          <>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-500" />
                <h3 className="font-semibold">Skills to Add ({details.missingSkills.length})</h3>
              </div>
              <div className="flex flex-wrap gap-2" data-testid="missing-skills">
                {details.missingSkills.map((skill, idx) => (
                  <Badge 
                    key={idx}
                    className="bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20"
                    data-testid={`missing-skill-${idx}`}
                  >
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Tailoring Tips */}
        {details.tailoringTips.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-yellow-500" />
              <h3 className="font-semibold">How to Tailor Your CV</h3>
            </div>
            <div className="space-y-4" data-testid="tailoring-tips">
              {details.tailoringTips.map((tip, idx) => (
                <div 
                  key={idx} 
                  className="p-4 rounded-lg bg-muted/30 space-y-2"
                  data-testid={`tailoring-tip-${idx}`}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs" data-testid={`tip-section-${idx}`}>
                      {tip.section}
                    </Badge>
                  </div>
                  <p className="text-sm" data-testid={`tip-suggestion-${idx}`}>
                    {tip.suggestion}
                  </p>
                  {tip.example && (
                    <div className="mt-2 p-3 bg-background rounded border border-border">
                      <p className="text-xs text-muted-foreground mb-1">Example:</p>
                      <p className="text-sm italic" data-testid={`tip-example-${idx}`}>
                        {tip.example}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function JobMatchInsightsSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-5 w-24" />
        </div>
        <Skeleton className="h-4 w-64 mt-2" />
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-5 w-32" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-20" />
            ))}
          </div>
        </div>
        <Separator />
        <div className="space-y-3">
          <Skeleton className="h-5 w-40" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-24" />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
