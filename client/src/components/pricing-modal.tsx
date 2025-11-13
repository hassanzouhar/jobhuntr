import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PricingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  freeAnalysesRemaining: number;
  creditsRemaining: number;
}

const packages = [
  {
    id: "starter",
    name: "Starter Pack",
    credits: 10,
    price: "$9.99",
    priceInCents: 999,
    description: "Perfect for getting started",
    features: ["10 CV analyses", "Full ATS scoring", "Job matching", "AI suggestions"],
  },
  {
    id: "professional",
    name: "Professional Pack",
    credits: 30,
    price: "$24.99",
    priceInCents: 2499,
    description: "Best value for active job seekers",
    popular: true,
    features: ["30 CV analyses", "Full ATS scoring", "Job matching", "AI suggestions", "Priority support"],
  },
  {
    id: "enterprise",
    name: "Enterprise Pack",
    credits: 100,
    price: "$69.99",
    priceInCents: 6999,
    description: "For recruiters and career coaches",
    features: ["100 CV analyses", "Full ATS scoring", "Job matching", "AI suggestions", "Priority support", "Bulk processing"],
  },
];

export function PricingModal({ open, onOpenChange, freeAnalysesRemaining, creditsRemaining }: PricingModalProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const { toast } = useToast();

  const handlePurchase = async (packageId: string) => {
    setLoading(packageId);
    try {
      const response = await apiRequest("POST", "/api/credits/checkout", {
        packageType: packageId,
      });
      const data = await response.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (error: any) {
      console.error("Checkout error:", error);
      toast({
        title: "Checkout Failed",
        description: error.message || "Failed to start checkout process",
        variant: "destructive",
      });
      setLoading(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto" data-testid="dialog-pricing">
        <DialogHeader>
          <DialogTitle className="text-2xl">Get More Analyses</DialogTitle>
          <DialogDescription>
            You have {freeAnalysesRemaining} free {freeAnalysesRemaining === 1 ? "analysis" : "analyses"} and {creditsRemaining} {creditsRemaining === 1 ? "credit" : "credits"} remaining.
            Choose a package to continue analyzing CVs.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          {packages.map((pkg) => (
            <Card
              key={pkg.id}
              className={`relative ${pkg.popular ? "border-primary shadow-lg" : ""}`}
              data-testid={`card-package-${pkg.id}`}
            >
              {pkg.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full">
                    Best Value
                  </span>
                </div>
              )}
              
              <CardHeader>
                <CardTitle className="text-xl">{pkg.name}</CardTitle>
                <CardDescription>{pkg.description}</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold">{pkg.price}</span>
                  <span className="text-muted-foreground ml-2">
                    (${(pkg.priceInCents / pkg.credits / 100).toFixed(2)}/analysis)
                  </span>
                </div>
              </CardHeader>

              <CardContent>
                <ul className="space-y-2">
                  {pkg.features.map((feature, idx) => (
                    <li key={idx} className="flex items-center gap-2" data-testid={`feature-${pkg.id}-${idx}`}>
                      <Check className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter>
                <Button
                  className="w-full"
                  variant={pkg.popular ? "default" : "outline"}
                  onClick={() => handlePurchase(pkg.id)}
                  disabled={loading !== null}
                  data-testid={`button-purchase-${pkg.id}`}
                >
                  {loading === pkg.id ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    `Purchase ${pkg.credits} Credits`
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <p className="text-sm text-muted-foreground text-center">
            Secure payment powered by Stripe. All major credit cards accepted. 
            Credits never expire and can be used anytime.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
