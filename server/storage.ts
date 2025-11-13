import {
  users,
  analyses,
  cvs,
  type User,
  type UpsertUser,
  type Analysis,
  type InsertAnalysis,
  type CV,
  type InsertCV,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Analysis operations
  createAnalysis(analysis: InsertAnalysis): Promise<Analysis>;
  getAnalysesByUser(userId: string): Promise<Analysis[]>;
  getAnalysisById(id: string): Promise<Analysis | undefined>;
  deleteAnalysis(id: string, userId: string): Promise<void>;
  getCVAnalyses(cvId: string, userId: string): Promise<Analysis[]>;
  linkAnalysisToCV(analysisId: string, cvId: string, userId: string): Promise<Analysis>;
  
  // CV operations
  createCV(cv: InsertCV): Promise<CV>;
  getCVsByUser(userId: string): Promise<CV[]>;
  getCV(id: string, userId: string): Promise<CV | undefined>;
  updateCV(id: string, userId: string, updates: Partial<InsertCV>): Promise<CV>;
  deleteCV(id: string, userId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Analysis operations
  async createAnalysis(analysisData: InsertAnalysis): Promise<Analysis> {
    const [analysis] = await db
      .insert(analyses)
      .values(analysisData)
      .returning();
    return analysis;
  }

  async getAnalysesByUser(userId: string): Promise<Analysis[]> {
    return await db
      .select()
      .from(analyses)
      .where(eq(analyses.userId, userId))
      .orderBy(desc(analyses.createdAt));
  }

  async getAnalysisById(id: string): Promise<Analysis | undefined> {
    const [analysis] = await db
      .select()
      .from(analyses)
      .where(eq(analyses.id, id));
    return analysis;
  }

  async deleteAnalysis(id: string, userId: string): Promise<void> {
    // Enforce ownership - only delete if both id and userId match
    await db
      .delete(analyses)
      .where(and(eq(analyses.id, id), eq(analyses.userId, userId)));
  }

  async getCVAnalyses(cvId: string, userId: string): Promise<Analysis[]> {
    return await db
      .select()
      .from(analyses)
      .where(and(eq(analyses.cvId, cvId), eq(analyses.userId, userId)))
      .orderBy(desc(analyses.createdAt));
  }

  async linkAnalysisToCV(analysisId: string, cvId: string, userId: string): Promise<Analysis> {
    const [analysis] = await db
      .update(analyses)
      .set({ cvId })
      .where(and(eq(analyses.id, analysisId), eq(analyses.userId, userId)))
      .returning();
    
    if (!analysis) {
      throw new Error("Analysis not found or unauthorized");
    }
    
    return analysis;
  }

  // CV operations
  async createCV(cvData: InsertCV): Promise<CV> {
    const [cv] = await db
      .insert(cvs)
      .values(cvData)
      .returning();
    return cv;
  }

  async getCVsByUser(userId: string): Promise<CV[]> {
    return await db
      .select()
      .from(cvs)
      .where(eq(cvs.userId, userId))
      .orderBy(desc(cvs.updatedAt));
  }

  async getCV(id: string, userId: string): Promise<CV | undefined> {
    const [cv] = await db
      .select()
      .from(cvs)
      .where(and(eq(cvs.id, id), eq(cvs.userId, userId)));
    return cv;
  }

  async updateCV(id: string, userId: string, updates: Partial<InsertCV>): Promise<CV> {
    const [cv] = await db
      .update(cvs)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(and(eq(cvs.id, id), eq(cvs.userId, userId)))
      .returning();
    
    if (!cv) {
      throw new Error("CV not found or unauthorized");
    }
    
    return cv;
  }

  async deleteCV(id: string, userId: string): Promise<void> {
    await db
      .delete(cvs)
      .where(and(eq(cvs.id, id), eq(cvs.userId, userId)));
  }
}

export const storage = new DatabaseStorage();
