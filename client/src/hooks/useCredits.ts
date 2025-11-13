import { useQuery } from "@tanstack/react-query";

interface CreditsUsage {
  freeAnalysesUsed: number;
  freeAnalysesLimit: number;
  creditsBalance: number;
}

export function useCredits() {
  const { data: usage, isLoading, refetch } = useQuery<CreditsUsage>({
    queryKey: ["/api/credits/usage"],
    retry: false,
    refetchOnWindowFocus: true,
  });

  const freeAnalysesRemaining = usage
    ? Math.max(0, usage.freeAnalysesLimit - usage.freeAnalysesUsed)
    : 0;

  const creditsRemaining = usage?.creditsBalance || 0;

  const canAnalyze = freeAnalysesRemaining > 0 || creditsRemaining > 0;

  const totalRemaining = freeAnalysesRemaining + creditsRemaining;

  return {
    usage,
    isLoading,
    freeAnalysesRemaining,
    creditsRemaining,
    canAnalyze,
    totalRemaining,
    refetch,
  };
}
