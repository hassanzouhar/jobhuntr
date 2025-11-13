import { db } from "./db";
import { userUsage, creditLedger, type UserUsage, type InsertCreditLedgerEntry } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

export class CreditsService {
  private readonly FREE_ANALYSES_LIMIT = 1;

  async getOrCreateUsage(userId: string): Promise<UserUsage> {
    const existing = await db.select()
      .from(userUsage)
      .where(eq(userUsage.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    const [newUsage] = await db.insert(userUsage)
      .values({
        userId,
        freeAnalysesUsed: 0,
        creditsBalance: 0,
      })
      .returning();

    return newUsage;
  }

  async canPerformAnalysis(userId: string): Promise<{
    allowed: boolean;
    reason?: string;
    usage: UserUsage;
  }> {
    const usage = await this.getOrCreateUsage(userId);

    if (usage.freeAnalysesUsed < this.FREE_ANALYSES_LIMIT) {
      return { allowed: true, usage };
    }

    if (usage.creditsBalance > 0) {
      return { allowed: true, usage };
    }

    return {
      allowed: false,
      reason: "insufficient_credits",
      usage,
    };
  }

  async consumeAnalysis(
    userId: string,
    analysisId: string
  ): Promise<{ success: boolean; usedFree: boolean }> {
    return await db.transaction(async (tx) => {
      const [usage] = await tx
        .select()
        .from(userUsage)
        .where(eq(userUsage.userId, userId))
        .for("update");

      if (!usage) {
        throw new Error("User usage not found");
      }

      if (usage.freeAnalysesUsed < this.FREE_ANALYSES_LIMIT) {
        await tx
          .update(userUsage)
          .set({
            freeAnalysesUsed: usage.freeAnalysesUsed + 1,
            updatedAt: new Date(),
          })
          .where(eq(userUsage.userId, userId));

        await tx.insert(creditLedger).values({
          userId,
          delta: 0,
          reason: "free_analysis",
          sourceAnalysisId: analysisId,
          metadata: { freeAnalysisNumber: usage.freeAnalysesUsed + 1 },
        });

        return { success: true, usedFree: true };
      }

      if (usage.creditsBalance < 1) {
        throw new Error("Insufficient credits");
      }

      await tx
        .update(userUsage)
        .set({
          creditsBalance: usage.creditsBalance - 1,
          updatedAt: new Date(),
        })
        .where(eq(userUsage.userId, userId));

      await tx.insert(creditLedger).values({
        userId,
        delta: -1,
        reason: "analysis_consumed",
        sourceAnalysisId: analysisId,
      });

      return { success: true, usedFree: false };
    });
  }

  async grantCredits(
    userId: string,
    credits: number,
    reason: string,
    paymentId?: string,
    metadata?: any
  ): Promise<void> {
    await db.transaction(async (tx) => {
      // Ensure user_usage row exists before granting credits
      await this.getOrCreateUsage(userId);
      
      const result = await tx
        .update(userUsage)
        .set({
          creditsBalance: sql`${userUsage.creditsBalance} + ${credits}`,
          updatedAt: new Date(),
        })
        .where(eq(userUsage.userId, userId))
        .returning();

      // Log warning if update affected no rows (shouldn't happen after getOrCreateUsage)
      if (result.length === 0) {
        console.error(`[CRITICAL] Failed to grant ${credits} credits to user ${userId} - row not found`);
        throw new Error("Failed to grant credits: user_usage row not found");
      }

      await tx.insert(creditLedger).values({
        userId,
        delta: credits,
        reason,
        sourcePaymentId: paymentId,
        metadata,
      });
    });
  }

  async getCreditHistory(userId: string, limit: number = 50) {
    return await db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.userId, userId))
      .orderBy(sql`${creditLedger.createdAt} DESC`)
      .limit(limit);
  }
}

export const creditsService = new CreditsService();
