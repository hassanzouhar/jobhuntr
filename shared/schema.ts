import { z } from "zod";

// CV Analysis Request Schema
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

// File Upload Schema (for multipart form data)
export const fileUploadSchema = z.object({
  file: z.any().optional(), // File object from multer
  cvText: z.string().optional(),
  jobPostingText: z.string().optional(),
});

export type FileUpload = z.infer<typeof fileUploadSchema>;
