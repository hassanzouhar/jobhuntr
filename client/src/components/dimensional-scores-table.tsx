import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

interface DimensionalScore {
  score: number;
  comment: string;
}

interface DimensionalScoresTableProps {
  scores: {
    actionVerbs: DimensionalScore;
    methodology: DimensionalScore;
    accomplishments: DimensionalScore;
    quantification: DimensionalScore;
    verbDiversity: DimensionalScore;
    spellingGrammar: DimensionalScore;
    bulletLength: DimensionalScore;
    buzzwords: DimensionalScore;
    pronouns: DimensionalScore;
    sectionCompleteness: DimensionalScore;
  };
}

const dimensionLabels: Record<string, string> = {
  actionVerbs: "Action Verbs",
  methodology: "Methodology",
  accomplishments: "Accomplishments",
  quantification: "Quantification",
  verbDiversity: "Verb Diversity",
  spellingGrammar: "Spelling & Grammar",
  bulletLength: "Bullet Length",
  buzzwords: "Buzzwords Avoidance",
  pronouns: "Pronoun Usage",
  sectionCompleteness: "Section Completeness",
};

function getScoreColor(score: number): string {
  if (score >= 8) return "text-green-600 dark:text-green-400";
  if (score >= 6) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

export function DimensionalScoresTable({ scores }: DimensionalScoresTableProps) {
  const dimensions = Object.keys(scores) as Array<keyof typeof scores>;

  // Calculate overall quality score
  const overallScore = dimensions.reduce((sum, dim) => sum + scores[dim].score, 0) / dimensions.length;

  return (
    <Card data-testid="dimensional-scores-table">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Quality Dimensions</span>
          <span className={`text-2xl font-bold ${getScoreColor(overallScore)}`} data-testid="overall-quality-score">
            {overallScore.toFixed(1)}/10
          </span>
        </CardTitle>
        <CardDescription>
          Detailed analysis across 10 quality dimensions
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {dimensions.map((dimension) => {
            const { score, comment } = scores[dimension];
            const percentage = (score / 10) * 100;
            
            return (
              <div key={dimension} className="space-y-2" data-testid={`dimension-${dimension}`}>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">
                    {dimensionLabels[dimension]}
                  </span>
                  <span className={`font-semibold ${getScoreColor(score)}`} data-testid={`score-${dimension}`}>
                    {score}/10
                  </span>
                </div>
                <Progress 
                  value={percentage} 
                  className="h-2"
                  data-testid={`progress-${dimension}`}
                />
                <p className="text-sm text-muted-foreground" data-testid={`comment-${dimension}`}>
                  {comment}
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function DimensionalScoresTableSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-64 mt-2" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-12" />
              </div>
              <Skeleton className="h-2 w-full" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
