import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface ScoreGaugeProps {
  score: number;
  label: string;
  className?: string;
}

export function ScoreGauge({ score, label, className }: ScoreGaugeProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-chart-2";
    if (score >= 60) return "text-chart-4";
    return "text-chart-5";
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return "[&>div]:bg-chart-2";
    if (score >= 60) return "[&>div]:bg-chart-4";
    return "[&>div]:bg-chart-5";
  };

  return (
    <div className={cn("flex flex-col items-center gap-4", className)} data-testid={`gauge-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className="relative w-48 h-48 flex items-center justify-center">
        <svg className="absolute inset-0 w-48 h-48 -rotate-90">
          <circle
            cx="96"
            cy="96"
            r="88"
            className="stroke-muted"
            strokeWidth="8"
            fill="none"
          />
          <circle
            cx="96"
            cy="96"
            r="88"
            className={cn(
              "transition-all duration-1000 ease-out",
              score >= 80 ? "stroke-chart-2" : score >= 60 ? "stroke-chart-4" : "stroke-chart-5"
            )}
            strokeWidth="8"
            fill="none"
            strokeDasharray={`${(score / 100) * 553} 553`}
            strokeLinecap="round"
          />
        </svg>
        <div className="flex flex-col items-center">
          <span className={cn("font-mono text-score tabular-nums", getScoreColor(score))} data-testid={`score-value-${label.toLowerCase().replace(/\s+/g, '-')}`}>
            {Math.round(score)}
          </span>
        </div>
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-foreground">{label}</p>
      </div>
    </div>
  );
}

export function ScoreGaugeSkeleton() {
  return (
    <div className="flex flex-col items-center gap-4 animate-pulse">
      <div className="relative w-48 h-48 flex items-center justify-center">
        <div className="w-48 h-48 rounded-full border-8 border-muted" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-16 w-24 bg-muted rounded-md" />
        </div>
      </div>
      <div className="h-4 w-32 bg-muted rounded" />
    </div>
  );
}
