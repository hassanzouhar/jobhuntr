import { db } from "./db";
import { userUsage, creditLedger, type UserUsage, type InsertCreditLedgerEntry } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export class CreditsService {
  private readonly FREE_ANALYSES_LIMIT = 10;

  async getOrCreateUsage(userId: string, tx?: NodePgDatabase<any>): Promise<UserUsage> {
    const dbClient = tx || db;
    
    const existing = await dbClient.select()
      .from(userUsage)
      .where(eq(userUsage.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    const [newUsage] = await dbClient.insert(userUsage)
      .values({
        userId,
        freeAnalysesUsed: 0,
        creditsBalance: 0,
      })
      .onConflictDoNothing()
      .returning();

    // Handle race condition: if onConflictDoNothing returned nothing, fetch the existing row
    if (!newUsage) {
      const [existingAfterConflict] = await dbClient.select()
        .from(userUsage)
        .where(eq(userUsage.userId, userId))
        .limit(1);
      return existingAfterConflict;
    }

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
      // Use raw SQL UPSERT to atomically ensure row exists and increment credits
      // This properly references the existing row's balance in ON CONFLICT clause
      const result = await tx.execute(sql`
        INSERT INTO user_usage (user_id, free_analyses_used, credits_balance, created_at, updated_at)
        VALUES (${userId}, 0, ${credits}, NOW(), NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET
          credits_balance = user_usage.credits_balance + ${credits},
          updated_at = NOW()
        RETURNING *
      `);

      if (result.rows.length === 0) {
        console.error(`[CRITICAL] Failed to grant ${credits} credits to user ${userId} - UPSERT returned no rows`);
        throw new Error("Failed to grant credits: UPSERT failed");
      }

      const newBalance = result.rows[0].credits_balance as number;
      console.log(`Granted ${credits} credits to user ${userId} (reason: ${reason}, new balance: ${newBalance})`);

      await tx.insert(creditLedger).values({
        userId,
        delta: credits,
        reason,
        sourcePaymentId: paymentId,
        metadata: { ...metadata, newBalance },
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
