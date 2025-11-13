import { GoogleGenAI } from "@google/genai";

// DON'T DELETE THIS COMMENT
// Follow these instructions when using this blueprint:
// - Using gemini-2.0-flash as specified
//   - Model endpoint: https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent

// This API key is from Gemini Developer API Key, not vertex AI API Key
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// Retry helper with exponential backoff
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  initialDelay = 1000
): Promise<T> {
  let lastError: any;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      // Check if it's a retryable error (503, 429, or network issues)
      const isRetryable = 
        error.message?.includes("503") ||
        error.message?.includes("429") ||
        error.message?.includes("overloaded") ||
        error.message?.includes("UNAVAILABLE");
      
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      
      // Exponential backoff: wait longer each retry
      const delay = initialDelay * Math.pow(2, attempt);
      console.log(`Gemini API retry ${attempt + 1}/${maxRetries} after ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

export interface ATSAnalysis {
  score: number;
  strengths: string[];
  weaknesses: string[];
  hasSections: {
    contact: boolean;
    summary: boolean;
    experience: boolean;
    education: boolean;
    skills: boolean;
  };
  formatIssues: string[];
}

export interface JobMatchAnalysis {
  matchScore: number;
  missingKeywords: string[];
  suggestions: Array<{
    id: string;
    label: string;
    prompt: string;
  }>;
}

export interface KeywordAnalysis {
  keywords: Array<{
    term: string;
    count: number;
    relevance: number;
  }>;
}

export async function analyzeATSCompatibility(cvText: string): Promise<ATSAnalysis> {
  return retryWithBackoff(async () => {
    try {
      const systemPrompt = `You are an expert ATS (Applicant Tracking System) analyzer. 
Analyze the CV text and provide:
1. An ATS compatibility score (0-100)
2. List of strengths (specific achievements, clear formatting, etc.)
3. List of weaknesses (missing sections, formatting issues, etc.)
4. Which standard sections are present (contact, summary, experience, education, skills)
5. Any format issues that might break ATS parsing

Respond with JSON in this exact format:
{
  "score": number,
  "strengths": string[],
  "weaknesses": string[],
  "hasSections": {
    "contact": boolean,
    "summary": boolean,
    "experience": boolean,
    "education": boolean,
    "skills": boolean
  },
  "formatIssues": string[]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            score: { type: "number" },
            strengths: {
              type: "array",
              items: { type: "string" }
            },
            weaknesses: {
              type: "array",
              items: { type: "string" }
            },
            hasSections: {
              type: "object",
              properties: {
                contact: { type: "boolean" },
                summary: { type: "boolean" },
                experience: { type: "boolean" },
                education: { type: "boolean" },
                skills: { type: "boolean" }
              },
              required: ["contact", "summary", "experience", "education", "skills"]
            },
            formatIssues: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: ["score", "strengths", "weaknesses", "hasSections", "formatIssues"]
        }
      },
      contents: `Analyze this CV:\n\n${cvText}`
    });

    const rawJson = response.text;
    if (!rawJson) {
      throw new Error("Empty response from Gemini");
    }

    const data: ATSAnalysis = JSON.parse(rawJson);
    
    // Ensure score is within bounds
    data.score = Math.max(0, Math.min(100, data.score));
    
      return data;
    } catch (error) {
      console.error("ATS analysis error:", error);
      throw new Error(`Failed to analyze ATS compatibility: ${error}`);
    }
  });
}

export async function analyzeJobMatch(cvText: string, jobPosting: string): Promise<JobMatchAnalysis> {
  return retryWithBackoff(async () => {
    try {
      const systemPrompt = `You are an expert job matching analyzer. 
Compare the CV against the job posting and provide:
1. A match score (0-100) indicating how well the candidate fits the role
2. List of important keywords/skills from the job posting that are missing in the CV
3. Actionable suggestions to improve the CV for this specific job (3-5 suggestions)

Each suggestion should have:
- id: a unique identifier (e.g., "s1", "s2")
- label: a short title (e.g., "Rewrite summary to match role")
- prompt: detailed actionable advice

Respond with JSON in this exact format:
{
  "matchScore": number,
  "missingKeywords": string[],
  "suggestions": [
    {
      "id": string,
      "label": string,
      "prompt": string
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            matchScore: { type: "number" },
            missingKeywords: {
              type: "array",
              items: { type: "string" }
            },
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  label: { type: "string" },
                  prompt: { type: "string" }
                },
                required: ["id", "label", "prompt"]
              }
            }
          },
          required: ["matchScore", "missingKeywords", "suggestions"]
        }
      },
      contents: `Job Posting:\n${jobPosting}\n\nCV:\n${cvText}`
    });

    const rawJson = response.text;
    if (!rawJson) {
      throw new Error("Empty response from Gemini");
    }

    const data: JobMatchAnalysis = JSON.parse(rawJson);
    
    // Ensure score is within bounds
    data.matchScore = Math.max(0, Math.min(100, data.matchScore));
    
      return data;
    } catch (error) {
      console.error("Job match analysis error:", error);
      throw new Error(`Failed to analyze job match: ${error}`);
    }
  });
}

export async function extractKeywords(cvText: string, jobPosting?: string): Promise<KeywordAnalysis> {
  return retryWithBackoff(async () => {
    try {
      const contextText = jobPosting 
      ? `Extract and analyze key terms from both the CV and job posting. Focus on skills, technologies, methodologies, and industry terms.\n\nJob Posting:\n${jobPosting}\n\nCV:\n${cvText}`
      : `Extract and analyze key terms from the CV. Focus on skills, technologies, methodologies, and industry terms.\n\nCV:\n${cvText}`;

    const systemPrompt = `You are a keyword extraction expert.
Extract the most important keywords/terms and provide:
- term: the keyword or phrase
- count: how many times it appears in the CV
- relevance: a score from 0 to 1 indicating how relevant/important this term is

Return 8-15 most important keywords.

Respond with JSON in this exact format:
{
  "keywords": [
    {
      "term": string,
      "count": number,
      "relevance": number
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            keywords: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  term: { type: "string" },
                  count: { type: "number" },
                  relevance: { type: "number" }
                },
                required: ["term", "count", "relevance"]
              }
            }
          },
          required: ["keywords"]
        }
      },
      contents: contextText
    });

    const rawJson = response.text;
    if (!rawJson) {
      throw new Error("Empty response from Gemini");
    }

    const data: KeywordAnalysis = JSON.parse(rawJson);
    
    // Ensure relevance scores are within bounds
    data.keywords = data.keywords.map(k => ({
      ...k,
      relevance: Math.max(0, Math.min(1, k.relevance))
    }));
    
      return data;
    } catch (error) {
      console.error("Keyword extraction error:", error);
      throw new Error(`Failed to extract keywords: ${error}`);
    }
  });
}

export async function generateGeneralSuggestions(cvText: string): Promise<Array<{ id: string; label: string; prompt: string }>> {
  return retryWithBackoff(async () => {
    try {
      const systemPrompt = `You are a CV improvement expert.
Analyze the CV and provide 3-5 actionable suggestions to improve it (not specific to any job posting).
Focus on:
- Improving bullet points with metrics and achievements
- Strengthening the summary/objective
- Better keyword usage
- Formatting and clarity improvements

Each suggestion should have:
- id: a unique identifier (e.g., "g1", "g2")
- label: a short title (e.g., "Add metrics to achievements")
- prompt: detailed actionable advice

Respond with JSON in this exact format:
{
  "suggestions": [
    {
      "id": string,
      "label": string,
      "prompt": string
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  label: { type: "string" },
                  prompt: { type: "string" }
                },
                required: ["id", "label", "prompt"]
              }
            }
          },
          required: ["suggestions"]
        }
      },
      contents: `Analyze this CV and provide improvement suggestions:\n\n${cvText}`
    });

    const rawJson = response.text;
    if (!rawJson) {
      throw new Error("Empty response from Gemini");
    }

      const data = JSON.parse(rawJson);
      return data.suggestions;
    } catch (error) {
      console.error("General suggestions error:", error);
      throw new Error(`Failed to generate suggestions: ${error}`);
    }
  });
}
