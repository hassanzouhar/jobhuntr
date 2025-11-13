import { useLocation } from "wouter";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function PaymentCancel() {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <Card className="max-w-md w-full" data-testid="card-payment-cancel">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-yellow-100 dark:bg-yellow-900/20 flex items-center justify-center">
            <XCircle className="w-10 h-10 text-yellow-600 dark:text-yellow-500" />
          </div>
          <CardTitle className="text-2xl">Payment Canceled</CardTitle>
          <CardDescription>
            Your payment was canceled and no charges were made
          </CardDescription>
        </CardHeader>

        <CardContent className="text-center space-y-4">
          <p className="text-sm text-muted-foreground">
            No worries! You can try again whenever you're ready to purchase more credits.
          </p>
        </CardContent>

        <CardFooter className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => navigate("/")}
            data-testid="button-go-home"
          >
            Go Home
          </Button>
          <Button
            className="flex-1"
            onClick={() => navigate("/")}
            data-testid="button-try-again"
          >
            Try Again
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
