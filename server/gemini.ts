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

// Enhanced Multi-Dimensional Analysis
export interface DimensionalScores {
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
}

export async function analyzeCVDimensions(cvText: string): Promise<DimensionalScores> {
  return retryWithBackoff(async () => {
    try {
      const systemPrompt = `You are an expert CV analyzer conducting a comprehensive 10-dimensional quality assessment.

Analyze the CV across these dimensions (each scored 0-10):

1. **Action Verbs**: Use of strong action verbs to describe actions and accomplishments. Score = max(0, 10 - # of bullets without action verbs)
2. **Methodology**: Include methodologies or strategies explaining HOW results were achieved. Score = max(0, 10 - # of bullets without methodology)
3. **Accomplishments**: Emphasis on results rather than duties. Score = max(0, 10 - # of bullets that don't highlight accomplishments)
4. **Quantification**: Use of numbers and metrics to demonstrate impact. Score = max(0, 10 - # of bullets without quantified achievements)
5. **Verb Diversity**: Avoid duplicate action verbs. Score = max(0, 10 - # of repetitions)
6. **Spelling & Grammar**: Accuracy in spelling and appropriate tense usage. Score = max(0, 10 - # of errors)
7. **Bullet Length**: Each bullet should be 15-30 words (enough information, not overcomplicated). Score = max(0, 10 - # of bullets with wrong length)
8. **Buzzwords**: Avoidance of buzzwords and clichés. Score = max(0, 10 - # of buzzwords/clichés)
9. **Pronouns**: Avoid personal pronouns (I, me, my). Score = max(0, 10 - # of personal pronouns used)
10. **Section Completeness**: Presence of recommended sections (Summary, Skills emphasized for technical roles). Score = 10 if all present, else 0

For each dimension, provide:
- score: numeric value 0-10
- comment: brief explanation (1-2 sentences) of what's working well or needs improvement

Return JSON in this exact format:
{
  "actionVerbs": { "score": number, "comment": string },
  "methodology": { "score": number, "comment": string },
  "accomplishments": { "score": number, "comment": string },
  "quantification": { "score": number, "comment": string },
  "verbDiversity": { "score": number, "comment": string },
  "spellingGrammar": { "score": number, "comment": string },
  "bulletLength": { "score": number, "comment": string },
  "buzzwords": { "score": number, "comment": string },
  "pronouns": { "score": number, "comment": string },
  "sectionCompleteness": { "score": number, "comment": string }
}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json"
        },
        contents: `Analyze this CV across all 10 dimensions:\n\n${cvText}`
      });

      const rawJson = response.text;
      if (!rawJson) {
        throw new Error("Empty response from Gemini");
      }

      const data: DimensionalScores = JSON.parse(rawJson);
      
      // Ensure scores are within bounds
      const dimensions = Object.keys(data) as Array<keyof DimensionalScores>;
      dimensions.forEach(dim => {
        data[dim].score = Math.max(0, Math.min(10, data[dim].score));
      });
      
      return data;
    } catch (error) {
      console.error("Dimensional analysis error:", error);
      throw new Error(`Failed to analyze CV dimensions: ${error}`);
    }
  });
}

export interface BulletPointAnalysis {
  experienceTitle: string;
  bullets: Array<{
    original: string;
    problems: string[];
    improved: string;
  }>;
}

export async function analyzeBulletPoints(cvText: string): Promise<BulletPointAnalysis[]> {
  return retryWithBackoff(async () => {
    try {
      const systemPrompt = `You are an expert CV improvement specialist. Analyze each work experience and provide detailed feedback on EVERY bullet point.

For each work experience:
1. Identify the job title
2. For EACH bullet point, analyze:
   - What problems exist (weak verbs, no metrics, duties not accomplishments, etc.)
   - Provide an improved version that:
     * Starts with a strong action verb
     * Explains the methodology/how it was done
     * Emphasizes the accomplishment/result
     * Includes quantification where possible
     * Is 15-30 words long

Return JSON array with this format:
[
  {
    "experienceTitle": "Job Title at Company",
    "bullets": [
      {
        "original": "original bullet text",
        "problems": ["specific issue 1", "specific issue 2"],
        "improved": "improved version with action verb, methodology, metrics, and results"
      }
    ]
  }
]`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json"
        },
        contents: `Analyze all bullet points in this CV:\n\n${cvText}`
      });

      const rawJson = response.text;
      if (!rawJson) {
        throw new Error("Empty response from Gemini");
      }

      const data: BulletPointAnalysis[] = JSON.parse(rawJson);
      return data;
    } catch (error) {
      console.error("Bullet point analysis error:", error);
      throw new Error(`Failed to analyze bullet points: ${error}`);
    }
  });
}

export interface JobMatchDetails {
  requiredSkills: string[];
  matchingSkills: string[];
  missingSkills: string[];
  tailoringTips: Array<{
    section: string;
    suggestion: string;
    example?: string;
  }>;
}

export async function analyzeJobMatchDetailed(cvText: string, jobPosting: string): Promise<JobMatchDetails> {
  return retryWithBackoff(async () => {
    try {
      const systemPrompt = `You are an expert job matching and CV tailoring specialist.

Analyze how the CV aligns with the job posting and provide:

1. **Required Skills**: List core hard skills and responsibilities from the job description
2. **Matching Skills**: Which required skills the candidate already has in their CV
3. **Missing Skills**: Which required skills are absent from the CV
4. **Tailoring Tips**: Specific suggestions to improve the CV for this job

Tailoring tips should include:
- How to rewrite the summary to align with the target role
- Which hard skills to integrate into the skills section
- How to weave required skills into existing work experience bullets
- Specific examples when possible

Return JSON in this exact format:
{
  "requiredSkills": ["skill1", "skill2"],
  "matchingSkills": ["skill1"],
  "missingSkills": ["skill2"],
  "tailoringTips": [
    {
      "section": "Summary|Skills|Experience",
      "suggestion": "detailed suggestion",
      "example": "optional example"
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json"
        },
        contents: `Job Posting:\n${jobPosting}\n\nCV:\n${cvText}`
      });

      const rawJson = response.text;
      if (!rawJson) {
        throw new Error("Empty response from Gemini");
      }

      const data: JobMatchDetails = JSON.parse(rawJson);
      return data;
    } catch (error) {
      console.error("Detailed job match analysis error:", error);
      throw new Error(`Failed to analyze detailed job match: ${error}`);
    }
  });
}

export interface SectionAnalysisResult {
  score: number; // 0-5 rating
  rationale: string;
  prioritizedIssues: string[];
  improvementDraft: string;
  alignmentFlag: boolean;
  tokensUsed?: number;
}

export interface SectionAnalysisInput {
  sectionType: 'summary' | 'experience' | 'education' | 'skills' | 'other';
  sectionContent: string;
  sectionIndex?: number | null;
  previousSuggestion?: string;
  cvContext?: {
    jobTitle?: string;
    company?: string;
    targetRole?: string;
  };
}

export async function analyzeSectionIncremental(input: SectionAnalysisInput): Promise<SectionAnalysisResult> {
  return retryWithBackoff(async () => {
    try {
      const { sectionType, sectionContent, sectionIndex, previousSuggestion, cvContext } = input;
      
      // Build contextual prompt based on section type
      const scoringRules = getScoringRulesForSection(sectionType);
      const contextDescription = cvContext 
        ? `Context: ${cvContext.jobTitle ? `Job: ${cvContext.jobTitle}` : ''}${cvContext.company ? ` at ${cvContext.company}` : ''}${cvContext.targetRole ? ` | Target: ${cvContext.targetRole}` : ''}`
        : '';
      
      const previousContext = previousSuggestion 
        ? `\n\nPrevious AI Suggestion (for reference):\n${previousSuggestion}`
        : '';
      
      const systemPrompt = `You are an expert CV optimizer specializing in ${sectionType} sections.

Analyze this CV ${sectionType} section and provide focused, actionable feedback.

${scoringRules}

${contextDescription}${previousContext}

Provide your analysis in this exact JSON format:
{
  "score": number (0-5, where 5 is excellent),
  "rationale": "Brief explanation of the score",
  "prioritizedIssues": ["Top issue 1", "Top issue 2", "Top issue 3"],
  "improvementDraft": "Your improved version of this section",
  "alignmentFlag": boolean (true if improvements align with best practices)
}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json"
        },
        contents: `Section Type: ${sectionType}${sectionIndex !== null && sectionIndex !== undefined ? ` (Entry #${sectionIndex + 1})` : ''}\n\nSection Content:\n${sectionContent}`
      });

      const rawJson = response.text;
      if (!rawJson) {
        throw new Error("Empty response from Gemini");
      }

      const data: SectionAnalysisResult = JSON.parse(rawJson);
      
      // Estimate token usage (rough approximation)
      const tokensUsed = Math.ceil((sectionContent.length + systemPrompt.length) / 4);
      data.tokensUsed = tokensUsed;
      
      return data;
    } catch (error) {
      console.error("Incremental section analysis error:", error);
      throw new Error(`Failed to analyze section: ${error}`);
    }
  });
}

function getScoringRulesForSection(sectionType: string): string {
  switch (sectionType) {
    case 'summary':
      return `**Scoring Rules for Summary:**
- Strong opening hook that captures attention
- Clear value proposition and unique strengths
- Quantified achievements where possible
- Alignment with target role (if known)
- Concise yet comprehensive (2-4 sentences ideal)`;
    
    case 'experience':
      return `**Scoring Rules for Experience:**
- Starts with strong action verbs (led, developed, achieved)
- Uses STAR method (Situation, Task, Action, Result)
- Includes quantifiable metrics and outcomes
- Avoids buzzwords and vague language
- Demonstrates impact and value delivered
- Bullet points are 1-2 lines each, not full paragraphs`;
    
    case 'education':
      return `**Scoring Rules for Education:**
- Clear degree, school, and graduation year
- Relevant coursework or honors (if applicable)
- GPA if strong (3.5+ typically)
- Relevant projects or thesis work
- Concise and well-formatted`;
    
    case 'skills':
      return `**Scoring Rules for Skills:**
- Organized by category (technical, tools, languages, etc.)
- Skills are specific and verifiable (not "fast learner")
- Relevant to target role
- Balanced between hard and soft skills
- No overuse of buzzwords`;
    
    default:
      return `**General Scoring Rules:**
- Clear and concise content
- Professional language
- Proper formatting and structure
- Relevant information
- No spelling or grammar errors`;
  }
}
