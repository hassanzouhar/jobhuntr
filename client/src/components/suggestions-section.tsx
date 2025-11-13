import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Check, Sparkles } from "lucide-react";
import { useState } from "react";
import { type Suggestion } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

interface SuggestionsSectionProps {
  suggestions: Suggestion[];
}

export function SuggestionsSection({ suggestions }: SuggestionsSectionProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { toast } = useToast();

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast({
        title: "Copied!",
        description: "Suggestion copied to clipboard",
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Please try again",
        variant: "destructive",
      });
    }
  };

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6" data-testid="section-suggestions">
      <div className="flex items-center gap-2">
        <Sparkles className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-semibold">AI Suggestions</h2>
      </div>
      
      <div className="grid gap-4">
        {suggestions.map((suggestion, index) => (
          <Card key={suggestion.id} className="hover-elevate" data-testid={`card-suggestion-${index}`}>
            <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-3">
              <div className="flex-1">
                <CardTitle className="text-base font-semibold">
                  {suggestion.label}
                </CardTitle>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => copyToClipboard(suggestion.prompt, suggestion.id)}
                className="flex-shrink-0"
                data-testid={`button-copy-${index}`}
              >
                {copiedId === suggestion.id ? (
                  <Check className="w-4 h-4 text-chart-2" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid={`text-prompt-${index}`}>
                {suggestion.prompt}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SuggestionsSectionSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-48 bg-muted rounded animate-pulse" />
      <div className="grid gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-3">
              <div className="h-5 w-48 bg-muted rounded animate-pulse" />
              <div className="w-9 h-9 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="h-4 bg-muted rounded animate-pulse w-full" />
                <div className="h-4 bg-muted rounded animate-pulse w-5/6" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
