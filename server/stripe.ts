import Stripe from "stripe";
import { db } from "./db";
import { stripeCustomers, paymentTransactions } from "@shared/schema";
import { eq } from "drizzle-orm";
import { creditsService } from "./credits";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("Missing required Stripe secret: STRIPE_SECRET_KEY");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export const CREDIT_PACKAGES = {
  starter: {
    priceId: process.env.STRIPE_PRICE_ID_STARTER || "price_starter",
    credits: 10,
    amount: 999,
    name: "Starter Pack",
    description: "10 CV analyses",
  },
  professional: {
    priceId: process.env.STRIPE_PRICE_ID_PROFESSIONAL || "price_professional",
    credits: 30,
    amount: 2499,
    name: "Professional Pack",
    description: "30 CV analyses",
  },
  enterprise: {
    priceId: process.env.STRIPE_PRICE_ID_ENTERPRISE || "price_enterprise",
    credits: 100,
    amount: 6999,
    name: "Enterprise Pack",
    description: "100 CV analyses",
  },
} as const;

export type PackageType = keyof typeof CREDIT_PACKAGES;

export async function getOrCreateStripeCustomer(
  userId: string,
  email: string,
  name?: string
): Promise<string> {
  const existing = await db
    .select()
    .from(stripeCustomers)
    .where(eq(stripeCustomers.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    return existing[0].stripeCustomerId;
  }

  const customer = await stripe.customers.create({
    email,
    name,
    metadata: { userId },
  });

  await db.insert(stripeCustomers).values({
    userId,
    stripeCustomerId: customer.id,
  });

  return customer.id;
}

export async function createCheckoutSession(
  userId: string,
  email: string,
  packageType: PackageType,
  successUrl: string,
  cancelUrl: string
): Promise<Stripe.Checkout.Session> {
  const customerId = await getOrCreateStripeCustomer(userId, email);
  const pkg = CREDIT_PACKAGES[packageType];

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: pkg.name,
            description: pkg.description,
          },
          unit_amount: pkg.amount,
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: {
      userId,
      packageType,
      credits: pkg.credits.toString(),
    },
  });

  return session;
}

export async function handleSuccessfulPayment(
  sessionId: string
): Promise<void> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (!session.metadata?.userId || !session.metadata?.credits) {
    throw new Error("Invalid session metadata");
  }

  const userId = session.metadata.userId;
  const credits = parseInt(session.metadata.credits);
  const packageType = session.metadata.packageType;

  const existingTransaction = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.stripeCheckoutSessionId, sessionId))
    .limit(1);

  if (existingTransaction.length > 0) {
    return;
  }

  const [transaction] = await db
    .insert(paymentTransactions)
    .values({
      userId,
      stripeCheckoutSessionId: sessionId,
      stripePaymentIntentId: session.payment_intent as string,
      amount: session.amount_total || 0,
      currency: session.currency || "usd",
      status: session.payment_status,
      creditsGranted: credits,
      metadata: { packageType },
    })
    .returning();

  await creditsService.grantCredits(
    userId,
    credits,
    "purchase",
    transaction.id,
    { packageType, sessionId }
  );
}

export async function constructWebhookEvent(
  payload: string | Buffer,
  signature: string
): Promise<Stripe.Event> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  
  if (!webhookSecret) {
    throw new Error("Missing STRIPE_WEBHOOK_SECRET");
  }

  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}
