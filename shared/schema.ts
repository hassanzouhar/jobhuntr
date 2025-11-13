import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, index, integer, real, boolean } from "drizzle-orm/pg-core";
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

// User usage tracking table (billing)
export const userUsage = pgTable("user_usage", {
  userId: varchar("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  freeAnalysesUsed: integer("free_analyses_used").notNull().default(0),
  creditsBalance: integer("credits_balance").notNull().default(0),
  lastResetAt: timestamp("last_reset_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type UserUsage = typeof userUsage.$inferSelect;
export type InsertUserUsage = typeof userUsage.$inferInsert;

// Stripe customers table (billing)
export const stripeCustomers = pgTable("stripe_customers", {
  userId: varchar("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  stripeCustomerId: varchar("stripe_customer_id").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type StripeCustomer = typeof stripeCustomers.$inferSelect;
export type InsertStripeCustomer = typeof stripeCustomers.$inferInsert;

// Payment transactions table (billing)
export const paymentTransactions = pgTable("payment_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  stripePaymentIntentId: varchar("stripe_payment_intent_id").unique(),
  stripeCheckoutSessionId: varchar("stripe_checkout_session_id").unique(),
  amount: integer("amount").notNull(),
  currency: varchar("currency").notNull().default("usd"),
  status: varchar("status").notNull(),
  creditsGranted: integer("credits_granted").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type PaymentTransaction = typeof paymentTransactions.$inferSelect;
export type InsertPaymentTransaction = typeof paymentTransactions.$inferInsert;

// Credit ledger table (audit trail for billing)
export const creditLedger = pgTable("credit_ledger", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: varchar("reason").notNull(),
  sourcePaymentId: varchar("source_payment_id").references(() => paymentTransactions.id),
  sourceAnalysisId: varchar("source_analysis_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type CreditLedgerEntry = typeof creditLedger.$inferSelect;
export type InsertCreditLedgerEntry = typeof creditLedger.$inferInsert;

// Analysis storage table
export const analyses = pgTable("analyses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  cvId: varchar("cv_id").references(() => cvs.id, { onDelete: "cascade" }),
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
  // Enhanced multi-dimensional analysis fields
  dimensionalScores: jsonb("dimensional_scores").$type<{
    actionVerbs: { score: number; comment: string };
    methodology: { score: number; comment: string };
    accomplishments: { score: number; comment: string };
    quantification: { score: number; comment: string };
    verbDiversity: { score: number; comment: string };
    spellingGrammar: { score: number; comment: string };
    bulletLength: { score: number; comment: string };
    buzzwords: { score: number; comment: string };
    pronouns: { score: number; comment: string };
    sectionCompleteness: { score: number; comment: string };
  }>(),
  bulletPointAnalysis: jsonb("bullet_point_analysis").$type<Array<{
    experienceTitle: string;
    bullets: Array<{
      original: string;
      problems: string[];
      improved: string;
    }>;
  }>>(),
  jobMatchDetails: jsonb("job_match_details").$type<{
    requiredSkills: string[];
    matchingSkills: string[];
    missingSkills: string[];
    tailoringTips: Array<{
      section: string;
      suggestion: string;
      example?: string;
    }>;
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  cvIdIdx: index("analyses_cv_id_idx").on(table.cvId),
}));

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
  dimensionalScores: z.object({
    actionVerbs: z.object({ score: z.number(), comment: z.string() }),
    methodology: z.object({ score: z.number(), comment: z.string() }),
    accomplishments: z.object({ score: z.number(), comment: z.string() }),
    quantification: z.object({ score: z.number(), comment: z.string() }),
    verbDiversity: z.object({ score: z.number(), comment: z.string() }),
    spellingGrammar: z.object({ score: z.number(), comment: z.string() }),
    bulletLength: z.object({ score: z.number(), comment: z.string() }),
    buzzwords: z.object({ score: z.number(), comment: z.string() }),
    pronouns: z.object({ score: z.number(), comment: z.string() }),
    sectionCompleteness: z.object({ score: z.number(), comment: z.string() }),
  }).optional(),
  bulletPointAnalysis: z.array(z.object({
    experienceTitle: z.string(),
    bullets: z.array(z.object({
      original: z.string(),
      problems: z.array(z.string()),
      improved: z.string(),
    })),
  })).optional(),
  jobMatchDetails: z.object({
    requiredSkills: z.array(z.string()),
    matchingSkills: z.array(z.string()),
    missingSkills: z.array(z.string()),
    tailoringTips: z.array(z.object({
      section: z.string(),
      suggestion: z.string(),
      example: z.string().optional(),
    })),
  }).optional(),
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
  dimensionalScores: z.object({
    actionVerbs: z.object({ score: z.number(), comment: z.string() }),
    methodology: z.object({ score: z.number(), comment: z.string() }),
    accomplishments: z.object({ score: z.number(), comment: z.string() }),
    quantification: z.object({ score: z.number(), comment: z.string() }),
    verbDiversity: z.object({ score: z.number(), comment: z.string() }),
    spellingGrammar: z.object({ score: z.number(), comment: z.string() }),
    bulletLength: z.object({ score: z.number(), comment: z.string() }),
    buzzwords: z.object({ score: z.number(), comment: z.string() }),
    pronouns: z.object({ score: z.number(), comment: z.string() }),
    sectionCompleteness: z.object({ score: z.number(), comment: z.string() }),
  }).optional(),
  bulletPointAnalysis: z.array(z.object({
    experienceTitle: z.string(),
    bullets: z.array(z.object({
      original: z.string(),
      problems: z.array(z.string()),
      improved: z.string(),
    })),
  })).optional(),
  jobMatchDetails: z.object({
    requiredSkills: z.array(z.string()),
    matchingSkills: z.array(z.string()),
    missingSkills: z.array(z.string()),
    tailoringTips: z.array(z.object({
      section: z.string(),
      suggestion: z.string(),
      example: z.string().optional(),
    })),
  }).optional(),
});

export type CVAnalysisResponse = z.infer<typeof cvAnalysisResponseSchema>;

// CV Builder tables
export const cvs = pgTable("cvs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name").notNull(),
  contactInfo: jsonb("contact_info").$type<{
    fullName: string;
    phone?: string;
    email: string;
    linkedin?: string;
    location?: string;
  }>().notNull(),
  profile: text("profile"),
  experiences: jsonb("experiences").$type<Array<{
    id: string;
    title: string;
    company: string;
    location?: string;
    dateRange: string;
    bullets: string[];
  }>>().notNull(),
  education: jsonb("education").$type<Array<{
    id: string;
    degree: string;
    school: string;
    years: string;
  }>>().notNull(),
  skills: jsonb("skills").$type<Array<string>>().notNull(),
  certifications: jsonb("certifications").$type<Array<string>>(),
  languages: jsonb("languages").$type<Array<string>>(),
  rawText: text("raw_text"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCvSchema = createInsertSchema(cvs, {
  name: z.string().min(1, "CV name is required"),
  contactInfo: z.object({
    fullName: z.string().min(1, "Full name is required"),
    phone: z.string().optional(),
    email: z.string().email("Valid email is required"),
    linkedin: z.string().optional(),
    location: z.string().optional(),
  }),
  // Arrays can be empty, but when elements exist, they must be valid
  experiences: z.array(z.object({
    id: z.string(),
    title: z.string().min(1, "Experience title cannot be empty"),
    company: z.string().min(1, "Company name cannot be empty"),
    location: z.string().optional(),
    dateRange: z.string().min(1, "Date range cannot be empty"),
    bullets: z.array(z.string().min(1, "Bullet point cannot be empty")).min(1, "Experience must have at least one bullet point"),
  })),
  education: z.array(z.object({
    id: z.string(),
    degree: z.string().min(1, "Degree cannot be empty"),
    school: z.string().min(1, "School name cannot be empty"),
    years: z.string().min(1, "Years cannot be empty"),
  })),
  skills: z.array(z.string().min(1, "Skill cannot be empty")),
  certifications: z.array(z.string().min(1, "Certification cannot be empty")).optional(),
  languages: z.array(z.string().min(1, "Language cannot be empty")).optional(),
  rawText: z.string().min(1, "Raw CV text is required").optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CV = typeof cvs.$inferSelect;
export type InsertCV = z.infer<typeof insertCvSchema>;

// CV Section Analyses table - stores incremental analysis results per CV section
export const cvSectionAnalyses = pgTable("cv_section_analyses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cvId: varchar("cv_id").notNull().references(() => cvs.id, { onDelete: "cascade" }),
  sectionType: varchar("section_type").notNull(), // 'summary', 'experience', 'education', 'skills', 'other'
  sectionIndex: integer("section_index"), // null for non-indexed sections like summary, integer for experience[0], experience[1], etc.
  contentHash: varchar("content_hash").notNull(), // SHA-256 hash of normalized section content
  analysisResult: jsonb("analysis_result").$type<{
    score: number; // 0-5 score for this section
    rationale: string; // AI explanation of the score
    prioritizedIssues: string[]; // Top issues to address
    improvementDraft: string; // Suggested improved version of the section
    alignmentFlag: boolean; // Whether changes improve alignment with goals
    metadata?: {
      tokensUsed?: number;
      aiModel?: string;
      previousSuggestion?: string;
    };
  }>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  // Unique constraint: one analysis per section (identified by cvId, type, index)
  uniqueSectionIdx: index("cv_section_analyses_unique_idx").on(table.cvId, table.sectionType, table.sectionIndex),
  cvIdIdx: index("cv_section_analyses_cv_id_idx").on(table.cvId),
}));

export const insertCvSectionAnalysisSchema = createInsertSchema(cvSectionAnalyses, {
  sectionType: z.enum(['summary', 'experience', 'education', 'skills', 'other']),
  sectionIndex: z.number().int().nullable().optional(),
  contentHash: z.string().min(1),
  analysisResult: z.object({
    score: z.number().min(0).max(5),
    rationale: z.string(),
    prioritizedIssues: z.array(z.string()),
    improvementDraft: z.string(),
    alignmentFlag: z.boolean(),
    metadata: z.object({
      tokensUsed: z.number().optional(),
      aiModel: z.string().optional(),
      previousSuggestion: z.string().optional(),
    }).optional(),
  }),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CVSectionAnalysis = typeof cvSectionAnalyses.$inferSelect;
export type InsertCVSectionAnalysis = z.infer<typeof insertCvSectionAnalysisSchema>;

// Patch schema for CV updates - allows partial updates while maintaining data integrity
export const patchCvSchema = z.object({
  name: z.string().min(1).optional(),
  contactInfo: z.object({
    fullName: z.string().min(1).optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    linkedin: z.string().optional(),
    location: z.string().optional(),
  }).optional(),
  profile: z.string().optional(),
  // For arrays, id is optional (new entries don't need to provide one)
  // Server generates IDs for new entries
  experiences: z.array(z.object({
    id: z.string().optional(), // Optional - server generates for new entries
    title: z.string(),
    company: z.string(),
    location: z.string().optional(),
    dateRange: z.string(),
    bullets: z.array(z.string()),
  }).partial()).optional(),
  education: z.array(z.object({
    id: z.string().optional(), // Optional - server generates for new entries
    degree: z.string(),
    school: z.string(),
    years: z.string(),
  }).partial()).optional(),
  skills: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: "At least one field must be provided for update"
});

export type PatchCV = z.infer<typeof patchCvSchema>;

// Job descriptions table
export const jobDescriptions = pgTable("job_descriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title").notNull(),
  status: varchar("status"),
  source: varchar("source"),
  reference: varchar("reference"),
  medium: varchar("medium"),
  published: timestamp("published"),
  updated: timestamp("updated"),
  expires: timestamp("expires"),
  applicationData: jsonb("application_data").$type<{
    applicationDueDate?: string;
    applicationDueLabel?: string;
    hasSuperraskSoknad?: boolean;
    applicationEmail?: string;
    applicationUrl?: string;
  }>(),
  adDetails: jsonb("ad_details").$type<{
    adTextFormat?: string;
    engagementType?: string;
    jobArrangement?: string;
    jobTitle?: string;
    positionCount?: number;
    remoteOptions?: string;
    startDate?: string;
    startDateLabel?: string;
    extent?: string;
    workDays?: string;
    workHours?: string;
    jobPercentage?: string;
    workLanguages?: string[];
  }>(),
  employer: jsonb("employer").$type<{
    orgnr?: string;
    name?: string;
    sector?: string;
    homepage?: string;
    linkedinPage?: string;
    twitterAddress?: string;
    facebookPage?: string;
    descriptionHtml?: string;
  }>(),
  contacts: jsonb("contacts").$type<Array<{
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
    title?: string;
  }>>(),
  locations: jsonb("locations").$type<Array<{
    address?: string;
    postalCode?: string;
    county?: string;
    municipal?: string;
    city?: string;
    country?: string;
  }>>(),
  adTextHtml: text("ad_text_html"),
  jobPostingText: text("job_posting_text"),
  aboutCompany: text("about_company"),
  sourceUrl: varchar("source_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertJobDescriptionSchema = createInsertSchema(jobDescriptions, {
  applicationData: z.object({
    applicationDueDate: z.string().optional(),
    applicationDueLabel: z.string().optional(),
    hasSuperraskSoknad: z.boolean().optional(),
    applicationEmail: z.string().optional(),
    applicationUrl: z.string().optional(),
  }).optional(),
  adDetails: z.object({
    adTextFormat: z.string().optional(),
    engagementType: z.string().optional(),
    jobArrangement: z.string().optional(),
    jobTitle: z.string().optional(),
    positionCount: z.number().optional(),
    remoteOptions: z.string().optional(),
    startDate: z.string().optional(),
    startDateLabel: z.string().optional(),
    extent: z.string().optional(),
    workDays: z.string().optional(),
    workHours: z.string().optional(),
    jobPercentage: z.string().optional(),
    workLanguages: z.array(z.string()).optional(),
  }).optional(),
  employer: z.object({
    orgnr: z.string().optional(),
    name: z.string().optional(),
    sector: z.string().optional(),
    homepage: z.string().optional(),
    linkedinPage: z.string().optional(),
    twitterAddress: z.string().optional(),
    facebookPage: z.string().optional(),
    descriptionHtml: z.string().optional(),
  }).optional(),
  contacts: z.array(z.object({
    name: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
    role: z.string().optional(),
    title: z.string().optional(),
  })).optional(),
  locations: z.array(z.object({
    address: z.string().optional(),
    postalCode: z.string().optional(),
    county: z.string().optional(),
    municipal: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
  })).optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type JobDescription = typeof jobDescriptions.$inferSelect;
export type InsertJobDescription = z.infer<typeof insertJobDescriptionSchema>;
