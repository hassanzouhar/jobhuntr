import { Badge } from "@/components/ui/badge";
import { Hash } from "lucide-react";
import { type Keyword } from "@shared/schema";

interface KeywordsSectionProps {
  keywords: Keyword[];
}

export function KeywordsSection({ keywords }: KeywordsSectionProps) {
  if (keywords.length === 0) {
    return null;
  }

  const sortedKeywords = [...keywords].sort((a, b) => b.relevance - a.relevance);

  return (
    <div className="space-y-6" data-testid="section-keywords">
      <div className="flex items-center gap-2">
        <Hash className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-semibold">Key Terms</h2>
      </div>
      
      <div className="flex flex-wrap gap-3">
        {sortedKeywords.map((keyword, index) => (
          <Badge
            key={index}
            variant="secondary"
            className="px-3 py-2 text-sm font-medium gap-2"
            data-testid={`badge-keyword-${index}`}
          >
            <span>{keyword.term}</span>
            <span className="text-xs font-mono text-muted-foreground">
              ×{keyword.count}
            </span>
          </Badge>
        ))}
      </div>
    </div>
  );
}

export function KeywordsSectionSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-32 bg-muted rounded animate-pulse" />
      <div className="flex flex-wrap gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="h-9 bg-muted rounded-full animate-pulse"
            style={{ width: `${80 + (i * 10)}px` }}
          />
        ))}
      </div>
    </div>
  );
}
