import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { GoogleGenAI } from "@google/genai";

const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface ParsedCV {
  name: string;
  contactInfo: {
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    website?: string;
  };
  profile?: string;
  experiences: Array<{
    title: string;
    company: string;
    location?: string;
    startDate: string;
    endDate?: string;
    current: boolean;
    description: string;
    achievements?: string[];
  }>;
  education: Array<{
    degree: string;
    institution: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    gpa?: string;
    description?: string;
  }>;
  skills: Array<{
    category: string;
    items: string[];
  }>;
  certifications?: Array<{
    name: string;
    issuer: string;
    date?: string;
    expiryDate?: string;
    credentialId?: string;
  }>;
  languages?: Array<{
    language: string;
    proficiency: string;
  }>;
}

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text;
  } catch (error) {
    throw new Error(`Failed to parse PDF: ${error}`);
  }
}

export async function extractTextFromDOCX(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (error) {
    throw new Error(`Failed to parse DOCX: ${error}`);
  }
}

export async function extractTextFromFile(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === "application/pdf") {
    return extractTextFromPDF(buffer);
  } else if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimeType === "application/msword"
  ) {
    return extractTextFromDOCX(buffer);
  } else if (mimeType === "text/plain") {
    return buffer.toString("utf-8");
  } else {
    throw new Error(`Unsupported file type: ${mimeType}`);
  }
}

// Map ParsedCV to database InsertCV format
export function mapParsedCVToInsertSchema(parsed: ParsedCV, customName?: string): {
  name: string;
  contactInfo: {
    fullName: string;
    email: string;
    phone?: string;
    linkedin?: string;
    location?: string;
  };
  profile?: string;
  experiences: Array<{
    id: string;
    title: string;
    company: string;
    location?: string;
    dateRange: string;
    bullets: string[];
  }>;
  education: Array<{
    id: string;
    degree: string;
    school: string;
    years: string;
  }>;
  skills: string[];
  certifications?: string[];
  languages?: string[];
} {
  // Helper function to create dateRange string
  const createDateRange = (start?: string, end?: string, current?: boolean) => {
    if (!start) return "Present";
    const endDate = current ? "Present" : (end || "Present");
    return `${start} - ${endDate}`;
  };

  // Helper function to generate UUID
  const generateId = () => crypto.randomUUID();

  // Use custom name if provided, otherwise use parsed name
  const cvName = customName || parsed.name;

  return {
    name: cvName,
    contactInfo: {
      fullName: parsed.name,
      email: parsed.contactInfo.email || "no-email@example.com", // Provide fallback for required field
      phone: parsed.contactInfo.phone,
      linkedin: parsed.contactInfo.linkedin,
      location: parsed.contactInfo.location,
    },
    profile: parsed.profile,
    experiences: parsed.experiences.map(exp => ({
      id: generateId(),
      title: exp.title,
      company: exp.company,
      location: exp.location,
      dateRange: createDateRange(exp.startDate, exp.endDate, exp.current),
      bullets: (exp.achievements || [exp.description]).filter(b => b && b.trim() !== ''),
    })),
    education: parsed.education.map(edu => ({
      id: generateId(),
      degree: edu.degree,
      school: edu.institution,
      years: createDateRange(edu.startDate, edu.endDate),
    })),
    skills: parsed.skills.flatMap(category => category.items),
    certifications: parsed.certifications?.map(cert => cert.name),
    languages: parsed.languages?.map(lang => `${lang.language} (${lang.proficiency})`),
  };
}

export async function parseCVToStructuredData(cvText: string): Promise<ParsedCV> {

  const prompt = `Extract structured information from the following CV/resume text and return it as valid JSON matching the exact schema below.

**Schema Requirements:**
{
  "name": "string (full name)",
  "contactInfo": {
    "email": "string (optional)",
    "phone": "string (optional)",
    "location": "string (city, country - optional)",
    "linkedin": "string (optional)",
    "website": "string (optional)"
  },
  "profile": "string (professional summary/objective - optional)",
  "experiences": [
    {
      "title": "string (job title)",
      "company": "string (company name)",
      "location": "string (city, country - optional)",
      "startDate": "string (YYYY-MM or YYYY format)",
      "endDate": "string (YYYY-MM or YYYY format - optional, use 'Present' for current)",
      "current": "boolean (true if currently working here)",
      "description": "string (role description)",
      "achievements": ["string array of key achievements - optional"]
    }
  ],
  "education": [
    {
      "degree": "string (degree name)",
      "institution": "string (institution name)",
      "location": "string (city, country - optional)",
      "startDate": "string (YYYY - optional)",
      "endDate": "string (YYYY - optional)",
      "gpa": "string (optional)",
      "description": "string (relevant coursework, honors - optional)"
    }
  ],
  "skills": [
    {
      "category": "string (e.g., 'Programming Languages', 'Tools', 'Soft Skills')",
      "items": ["string array of skills in this category"]
    }
  ],
  "certifications": [
    {
      "name": "string (certification name)",
      "issuer": "string (issuing organization)",
      "date": "string (YYYY-MM - optional)",
      "expiryDate": "string (YYYY-MM - optional)",
      "credentialId": "string (optional)"
    }
  ],
  "languages": [
    {
      "language": "string (language name)",
      "proficiency": "string (Native, Fluent, Professional, Basic, etc.)"
    }
  ]
}

**Instructions:**
- Extract ALL information comprehensively from the CV
- For experiences, include ALL positions mentioned
- Group skills into logical categories (Programming Languages, Frameworks, Tools, Soft Skills, etc.)
- If a field is not present in the CV, omit it from the output
- For current positions, set "current": true and use "Present" for endDate
- Return ONLY the JSON object, no additional text

**CV Text:**
${cvText}`;

  try {
    const result = await genAI.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });
    
    if (!result.text) {
      throw new Error("Empty response from Gemini API");
    }
    
    const responseText = result.text;
    
    // Remove markdown code blocks if present (fallback in case model doesn't respect JSON mode)
    let jsonText = responseText.trim();
    if (jsonText.startsWith("```json")) {
      jsonText = jsonText.slice(7);
    } else if (jsonText.startsWith("```")) {
      jsonText = jsonText.slice(3);
    }
    if (jsonText.endsWith("```")) {
      jsonText = jsonText.slice(0, -3);
    }
    jsonText = jsonText.trim();

    const parsed = JSON.parse(jsonText) as ParsedCV;
    
    // Validate required fields
    if (!parsed.name || !parsed.contactInfo) {
      throw new Error("Invalid CV format: missing required fields (name, contactInfo)");
    }

    // Ensure arrays exist with defaults
    parsed.experiences = parsed.experiences || [];
    parsed.education = parsed.education || [];
    parsed.skills = parsed.skills || [];
    parsed.certifications = parsed.certifications || [];
    parsed.languages = parsed.languages || [];

    return parsed;
  } catch (error) {
    console.error("CV parsing error:", error);
    if (error instanceof Error) {
      throw new Error(`Failed to parse CV: ${error.message}`);
    }
    throw new Error("Failed to parse CV: Unknown error");
  }
}
