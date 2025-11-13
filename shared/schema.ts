import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, index, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table (required for Replit Auth)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Analysis storage table
export const analyses = pgTable("analyses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  cvText: text("cv_text").notNull(),
  jobPostingText: text("job_posting_text"),
  fileName: varchar("file_name"),
  fileType: varchar("file_type"),
  atsScore: integer("ats_score").notNull(),
  matchScore: integer("match_score"),
  strengths: jsonb("strengths").$type<string[]>().notNull(),
  weaknesses: jsonb("weaknesses").$type<string[]>().notNull(),
  suggestions: jsonb("suggestions").$type<Array<{ id: string; label: string; prompt: string }>>().notNull(),
  keywords: jsonb("keywords").$type<Array<{ term: string; count: number; relevance: number }>>().notNull(),
  rawParse: jsonb("raw_parse"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAnalysisSchema = createInsertSchema(analyses, {
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(z.object({
    id: z.string(),
    label: z.string(),
    prompt: z.string(),
  })),
  keywords: z.array(z.object({
    term: z.string(),
    count: z.number(),
    relevance: z.number(),
  })),
}).omit({
  id: true,
  createdAt: true,
});

export type InsertAnalysis = z.infer<typeof insertAnalysisSchema>;
export type Analysis = typeof analyses.$inferSelect;

// CV Analysis Request Schema (for API)
export const cvAnalysisRequestSchema = z.object({
  cvText: z.string().min(50, "CV text must be at least 50 characters"),
  jobPostingText: z.string().optional(),
  fileType: z.enum(["pdf", "docx", "txt", "paste"]).optional(),
});

export type CVAnalysisRequest = z.infer<typeof cvAnalysisRequestSchema>;

// Keyword Schema
export const keywordSchema = z.object({
  term: z.string(),
  count: z.number(),
  relevance: z.number().min(0).max(1),
});

export type Keyword = z.infer<typeof keywordSchema>;

// AI Suggestion Schema
export const suggestionSchema = z.object({
  id: z.string(),
  label: z.string(),
  prompt: z.string(),
});

export type Suggestion = z.infer<typeof suggestionSchema>;

// CV Analysis Response Schema
export const cvAnalysisResponseSchema = z.object({
  atsScore: z.number().min(0).max(100),
  matchScore: z.number().min(0).max(100).nullable(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(suggestionSchema),
  keywords: z.array(keywordSchema),
  rawParse: z.object({
    hasSections: z.object({
      contact: z.boolean(),
      summary: z.boolean(),
      experience: z.boolean(),
      education: z.boolean(),
      skills: z.boolean(),
    }),
    formatIssues: z.array(z.string()),
  }).optional(),
});

export type CVAnalysisResponse = z.infer<typeof cvAnalysisResponseSchema>;
