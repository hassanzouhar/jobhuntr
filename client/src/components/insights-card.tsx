import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface InsightsCardProps {
  title: string;
  items: string[];
  type: "strength" | "weakness";
  className?: string;
}

export function InsightsCard({ title, items, type, className }: InsightsCardProps) {
  const Icon: LucideIcon = type === "strength" ? CheckCircle2 : AlertCircle;
  const iconColor = type === "strength" ? "text-chart-2" : "text-chart-4";

  return (
    <Card className={cn("h-full", className)} data-testid={`card-${type}s`}>
      <CardHeader className="space-y-0 pb-4">
        <CardTitle className="text-xl font-semibold flex items-center gap-2">
          <Icon className={cn("w-5 h-5", iconColor)} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length > 0 ? (
          <ul className="space-y-3">
            {items.map((item, index) => (
              <li key={index} className="flex gap-3" data-testid={`item-${type}-${index}`}>
                <div className={cn("w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0", 
                  type === "strength" ? "bg-chart-2" : "bg-chart-4"
                )} />
                <p className="text-base text-foreground flex-1">{item}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground italic">
            No {type === "strength" ? "strengths" : "weaknesses"} identified
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function InsightsCardSkeleton() {
  return (
    <Card className="h-full">
      <CardHeader className="space-y-0 pb-4">
        <div className="h-6 w-32 bg-muted rounded animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-3">
              <div className="w-1.5 h-1.5 rounded-full mt-2 bg-muted animate-pulse" />
              <div className="h-4 bg-muted rounded flex-1 animate-pulse" style={{ width: `${60 + (i * 10)}%` }} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
