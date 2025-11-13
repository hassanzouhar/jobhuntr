import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { extractTextFromFile, parseCVToStructuredData, mapParsedCVToInsertSchema } from "./cv-parser";
import {
  analyzeATSCompatibility,
  analyzeJobMatch,
  extractKeywords,
  generateGeneralSuggestions,
  analyzeCVDimensions,
  analyzeBulletPoints,
  analyzeJobMatchDetailed,
  analyzeSectionIncremental,
  type DimensionalScores,
  type BulletPointAnalysis,
  type JobMatchDetails,
} from "./gemini";
import { cvAnalysisRequestSchema, insertCvSchema, patchCvSchema, type InsertCV, type CV, type PatchCV } from "@shared/schema";
import { z } from "zod";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { storage, computeContentHash } from "./storage";
import { creditsService } from "./credits";
import { db } from "./db";
import { cvSectionAnalyses, userUsage, creditLedger } from "@shared/schema";
import { createCheckoutSession, handleSuccessfulPayment, constructWebhookEvent, CREDIT_PACKAGES, type PackageType } from "./stripe";

// Helper function to escape HTML to prevent XSS
function escapeHTML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Helper function to generate HTML from CV data
function generateCVHTML(cv: CV): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHTML(cv.name)}</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; line-height: 1.6; }
    h1 { color: #333; border-bottom: 2px solid #333; padding-bottom: 10px; }
    h2 { color: #555; margin-top: 30px; }
    .contact-info { margin-bottom: 20px; }
    .section { margin-bottom: 30px; }
    .experience, .education { margin-bottom: 20px; }
    .title { font-weight: bold; }
    .company, .school { font-style: italic; }
    .date-range, .years { color: #666; }
    ul { margin: 5px 0; }
    .skills, .certifications, .languages { display: flex; flex-wrap: wrap; gap: 10px; }
    .badge { background: #f0f0f0; padding: 5px 10px; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>${escapeHTML(cv.contactInfo.fullName)}</h1>
  <div class="contact-info">
    <p><strong>Email:</strong> ${escapeHTML(cv.contactInfo.email)}</p>
    ${cv.contactInfo.phone ? `<p><strong>Phone:</strong> ${escapeHTML(cv.contactInfo.phone)}</p>` : ''}
    ${cv.contactInfo.linkedin ? `<p><strong>LinkedIn:</strong> ${escapeHTML(cv.contactInfo.linkedin)}</p>` : ''}
    ${cv.contactInfo.location ? `<p><strong>Location:</strong> ${escapeHTML(cv.contactInfo.location)}</p>` : ''}
  </div>
  
  ${cv.profile ? `<div class="section"><h2>Profile</h2><p>${escapeHTML(cv.profile)}</p></div>` : ''}
  
  <div class="section">
    <h2>Experience</h2>
    ${cv.experiences.map(exp => `
      <div class="experience">
        <div class="title">${escapeHTML(exp.title)}</div>
        <div class="company">${escapeHTML(exp.company)}${exp.location ? ` - ${escapeHTML(exp.location)}` : ''}</div>
        <div class="date-range">${escapeHTML(exp.dateRange)}</div>
        <ul>${exp.bullets.map(bullet => `<li>${escapeHTML(bullet)}</li>`).join('')}</ul>
      </div>
    `).join('')}
  </div>
  
  <div class="section">
    <h2>Education</h2>
    ${cv.education.map(edu => `
      <div class="education">
        <div class="title">${escapeHTML(edu.degree)}</div>
        <div class="school">${escapeHTML(edu.school)}</div>
        <div class="years">${escapeHTML(edu.years)}</div>
      </div>
    `).join('')}
  </div>
  
  <div class="section">
    <h2>Skills</h2>
    <div class="skills">
      ${cv.skills.map(skill => `<span class="badge">${escapeHTML(skill)}</span>`).join('')}
    </div>
  </div>
  
  ${cv.certifications && cv.certifications.length > 0 ? `
    <div class="section">
      <h2>Certifications</h2>
      <div class="certifications">
        ${cv.certifications.map(cert => `<span class="badge">${escapeHTML(cert)}</span>`).join('')}
      </div>
    </div>
  ` : ''}
  
  ${cv.languages && cv.languages.length > 0 ? `
    <div class="section">
      <h2>Languages</h2>
      <div class="languages">
        ${cv.languages.map(lang => `<span class="badge">${escapeHTML(lang)}</span>`).join('')}
      </div>
    </div>
  ` : ''}
</body>
</html>`;
}

// Helper function to merge CV patches with existing CV data
function applyCvPatch(existing: CV, patch: PatchCV): Partial<InsertCV> {
  const result: any = {};
  
  // Simple scalar fields - only update if valid
  if (patch.name !== undefined && patch.name.trim() !== '') result.name = patch.name;
  if (patch.profile !== undefined) result.profile = patch.profile;
  
  // Array field rules:
  // - skills: Required, must have at least one valid entry
  // - certifications/languages: Optional, can be cleared
  
  if (patch.skills !== undefined) {
    const filteredSkills = patch.skills.filter(s => s && s.trim() !== '');
    if (filteredSkills.length === 0) {
      throw new Error("Skills cannot be empty - at least one skill is required");
    }
    result.skills = filteredSkills;
  }
  
  // Certifications and languages are optional and can be explicitly cleared
  if (patch.certifications !== undefined) {
    const filteredCerts = patch.certifications.filter(c => c && c.trim() !== '');
    result.certifications = filteredCerts; // Can be empty array
  }
  if (patch.languages !== undefined) {
    const filteredLangs = patch.languages.filter(l => l && l.trim() !== '');
    result.languages = filteredLangs; // Can be empty array
  }
  
  // Contact info - merge with existing, protect required fields
  if (patch.contactInfo) {
    const merged = {
      ...existing.contactInfo,
      ...patch.contactInfo,
    };
    // Ensure required fields are not removed or set to invalid values
    if (!merged.fullName || merged.fullName.trim() === '') {
      throw new Error("Contact fullName is required and cannot be empty");
    }
    if (!merged.email || merged.email.trim() === '') {
      throw new Error("Contact email is required and cannot be empty");
    }
    result.contactInfo = merged;
  }
  
  // Experiences - treat patch array as complete desired set
  // At least one experience must remain
  if (patch.experiences) {
    if (patch.experiences.length === 0) {
      throw new Error("Cannot remove all experiences - at least one is required");
    }
    
    const existingMap = new Map(existing.experiences.map(exp => [exp.id, exp]));
    
    // Build final experiences from patch
    result.experiences = patch.experiences.map(patchExp => {
      // If no ID provided or empty, treat as new entry
      const existingExp = patchExp.id ? existingMap.get(patchExp.id) : null;
      
      if (!existingExp) {
        // New experience - validate all required fields and generate server-side ID
        if (!patchExp.title || patchExp.title.trim() === '') {
          throw new Error("New experiences must include a non-empty title");
        }
        if (!patchExp.company || patchExp.company.trim() === '') {
          throw new Error("New experiences must include a non-empty company");
        }
        if (!patchExp.dateRange || patchExp.dateRange.trim() === '') {
          throw new Error("New experiences must include a non-empty dateRange");
        }
        if (!patchExp.bullets || !Array.isArray(patchExp.bullets) || patchExp.bullets.length === 0) {
          throw new Error("New experiences must include at least one bullet point");
        }
        // Validate bullets are non-empty strings
        for (const bullet of patchExp.bullets) {
          if (typeof bullet !== 'string' || bullet.trim() === '') {
            throw new Error("Experience bullets must be non-empty strings");
          }
        }
        // Generate server-side ID for new entry
        return {
          id: crypto.randomUUID(),
          title: patchExp.title,
          company: patchExp.company,
          location: patchExp.location,
          dateRange: patchExp.dateRange,
          bullets: patchExp.bullets,
        };
      }
      
      // Existing experience - merge updates
      const merged: any = { ...existingExp };
      if (patchExp.title !== undefined && patchExp.title.trim() !== '') merged.title = patchExp.title;
      if (patchExp.company !== undefined && patchExp.company.trim() !== '') merged.company = patchExp.company;
      if (patchExp.location !== undefined) merged.location = patchExp.location;
      if (patchExp.dateRange !== undefined && patchExp.dateRange.trim() !== '') merged.dateRange = patchExp.dateRange;
      if (patchExp.bullets !== undefined && Array.isArray(patchExp.bullets)) {
        const validBullets = patchExp.bullets.filter(b => b && b.trim() !== '');
        if (validBullets.length === 0) {
          throw new Error("Experience bullets cannot be empty - at least one bullet point is required");
        }
        merged.bullets = validBullets;
      }
      return merged;
    });
  }
  
  // Education - treat patch array as complete desired set
  // At least one education entry must remain
  if (patch.education) {
    if (patch.education.length === 0) {
      throw new Error("Cannot remove all education - at least one entry is required");
    }
    
    const existingMap = new Map(existing.education.map(edu => [edu.id, edu]));
    
    // Build final education from patch
    result.education = patch.education.map(patchEdu => {
      // If no ID provided or empty, treat as new entry
      const existingEdu = patchEdu.id ? existingMap.get(patchEdu.id) : null;
      
      if (!existingEdu) {
        // New education - validate all required fields and generate server-side ID
        if (!patchEdu.degree || patchEdu.degree.trim() === '') {
          throw new Error("New education entries must include a non-empty degree");
        }
        if (!patchEdu.school || patchEdu.school.trim() === '') {
          throw new Error("New education entries must include a non-empty school");
        }
        if (!patchEdu.years || patchEdu.years.trim() === '') {
          throw new Error("New education entries must include a non-empty years");
        }
        // Generate server-side ID for new entry
        return {
          id: crypto.randomUUID(),
          degree: patchEdu.degree,
          school: patchEdu.school,
          years: patchEdu.years,
        };
      }
      
      // Existing education - merge updates
      const merged: any = { ...existingEdu };
      if (patchEdu.degree !== undefined && patchEdu.degree.trim() !== '') merged.degree = patchEdu.degree;
      if (patchEdu.school !== undefined && patchEdu.school.trim() !== '') merged.school = patchEdu.school;
      if (patchEdu.years !== undefined && patchEdu.years.trim() !== '') merged.years = patchEdu.years;
      return merged;
    });
  }
  
  return result;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "text/plain",
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only PDF, DOCX, and TXT files are allowed."));
    }
  },
});

// Helper function to convert structured CV to text
function formatCVAsText(cv: any): string {
  let text = `${cv.name || 'Untitled CV'}\n\n`;
  
  // Contact Info - guard against missing contactInfo
  if (cv.contactInfo) {
    text += `Contact Information:\n`;
    if (cv.contactInfo.fullName) text += `${cv.contactInfo.fullName}\n`;
    if (cv.contactInfo.email) text += `Email: ${cv.contactInfo.email}\n`;
    if (cv.contactInfo.phone) text += `Phone: ${cv.contactInfo.phone}\n`;
    if (cv.contactInfo.linkedin) text += `LinkedIn: ${cv.contactInfo.linkedin}\n`;
    if (cv.contactInfo.location) text += `Location: ${cv.contactInfo.location}\n`;
    text += '\n';
  }
  
  // Profile
  if (cv.profile && cv.profile.trim()) {
    text += `Profile:\n${cv.profile}\n\n`;
  }
  
  // Experience - guard against undefined/empty arrays
  if (Array.isArray(cv.experiences) && cv.experiences.length > 0) {
    text += `Work Experience:\n`;
    cv.experiences.forEach((exp: any) => {
      if (!exp) return; // Skip null/undefined entries
      text += `${exp.title || 'Position'} at ${exp.company || 'Company'}\n`;
      if (exp.location) text += `${exp.location}\n`;
      if (exp.dateRange) text += `${exp.dateRange}\n`;
      if (Array.isArray(exp.bullets) && exp.bullets.length > 0) {
        exp.bullets.forEach((bullet: string) => {
          if (bullet && bullet.trim()) text += `• ${bullet}\n`;
        });
      }
      text += '\n';
    });
  }
  
  // Education - guard against undefined/empty arrays
  if (Array.isArray(cv.education) && cv.education.length > 0) {
    text += `Education:\n`;
    cv.education.forEach((edu: any) => {
      if (!edu) return; // Skip null/undefined entries
      text += `${edu.degree || 'Degree'}\n`;
      text += `${edu.school || 'Institution'}`;
      if (edu.years) text += ` | ${edu.years}`;
      text += '\n\n';
    });
  }
  
  // Skills - guard against undefined/empty arrays
  if (Array.isArray(cv.skills) && cv.skills.length > 0) {
    const validSkills = cv.skills.filter((s: string) => s && s.trim());
    if (validSkills.length > 0) {
      text += `Skills:\n`;
      text += validSkills.join(', ');
      text += '\n\n';
    }
  }
  
  // Certifications - guard against undefined/empty arrays
  if (Array.isArray(cv.certifications) && cv.certifications.length > 0) {
    const validCerts = cv.certifications.filter((c: string) => c && c.trim());
    if (validCerts.length > 0) {
      text += `Certifications:\n`;
      validCerts.forEach((cert: string) => {
        text += `• ${cert}\n`;
      });
      text += '\n';
    }
  }
  
  // Languages - guard against undefined/empty arrays
  if (Array.isArray(cv.languages) && cv.languages.length > 0) {
    const validLangs = cv.languages.filter((l: string) => l && l.trim());
    if (validLangs.length > 0) {
      text += `Languages:\n`;
      validLangs.forEach((lang: string) => {
        text += `• ${lang}\n`;
      });
    }
  }
  
  return text.trim() + '\n'; // Ensure consistent ending
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Analysis endpoint - check credits before allowing analysis
  // Use upload.fields to parse both file and body fields (cvId, cvText, jobPostingText)
  app.post("/api/analyze", upload.fields([{ name: 'file', maxCount: 1 }]), async (req, res) => {
    try {
      // Check if user is authenticated
      const isAuth = req.isAuthenticated && req.isAuthenticated();
      const userId = isAuth ? (req.user as any)?.claims?.sub : null;

      // For authenticated users, check if they have credits or free analyses left
      if (userId) {
        const creditCheck = await creditsService.canPerformAnalysis(userId);
        if (!creditCheck.allowed) {
          return res.status(402).json({
            message: "Insufficient credits",
            reason: creditCheck.reason,
            usage: creditCheck.usage,
          });
        }
      } else {
        // Anonymous users not allowed - require authentication
        return res.status(401).json({
          message: "Authentication required",
          reason: "login_required",
        });
      }

      let cvText = "";
      
      // Extract CV text from saved CV, file, or direct input
      const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
      const uploadedFile = files?.file?.[0];
      
      if (req.body.cvId) {
        // Fetch saved CV and convert to text (ownership enforced at storage layer)
        try {
          const cv = await storage.getCV(req.body.cvId, userId);
          if (!cv) {
            return res.status(404).json({ message: "CV not found" });
          }
          
          // Convert structured CV to text format
          cvText = formatCVAsText(cv);
        } catch (error: any) {
          return res.status(400).json({ 
            message: `Failed to load CV: ${error.message}` 
          });
        }
      } else if (uploadedFile) {
        try {
          cvText = await extractTextFromFile(uploadedFile.buffer, uploadedFile.mimetype);
        } catch (parseError: any) {
          return res.status(400).json({ 
            message: `Failed to parse file: ${parseError.message}` 
          });
        }
      } else if (req.body.cvText) {
        cvText = req.body.cvText;
      } else {
        return res.status(400).json({ 
          message: "No CV provided. Please upload a file, paste text, or select a saved CV." 
        });
      }

      // Validate CV text length after extraction
      if (!cvText || cvText.trim().length < 50) {
        return res.status(400).json({ 
          message: "CV text is too short. Please provide at least 50 characters." 
        });
      }

      const jobPostingText = req.body.jobPostingText || "";
      const hasJobPosting = jobPostingText.trim().length > 0;

      // Run core analyses in parallel for better performance
      // Each wrapped in try/catch for graceful degradation
      const [
        atsAnalysis,
        keywordAnalysis,
        dimensionalScores,
        bulletPointAnalysis
      ] = await Promise.all([
        // Core ATS analysis (required)
        analyzeATSCompatibility(cvText).catch(err => {
          console.error("ATS analysis failed:", err);
          // Return minimal fallback
          return {
            score: 50,
            strengths: ["Unable to perform full ATS analysis"],
            weaknesses: ["Analysis partially failed - please try again"],
            hasSections: { contact: false, summary: false, experience: false, education: false, skills: false },
            formatIssues: []
          };
        }),
        
        // Keyword extraction
        extractKeywords(cvText, jobPostingText || undefined).catch(err => {
          console.error("Keyword extraction failed:", err);
          return { keywords: [] };
        }),
        
        // Enhanced dimensional scoring (default on)
        analyzeCVDimensions(cvText).catch(err => {
          console.error("Dimensional analysis failed:", err);
          return null;
        }),
        
        // Enhanced bullet point analysis (default on)
        analyzeBulletPoints(cvText).catch(err => {
          console.error("Bullet point analysis failed:", err);
          return null;
        })
      ]);

      // Calculate weighted ATS score
      const sectionScore = Object.values(atsAnalysis.hasSections).filter(Boolean).length / 5 * 100;
      const formatScore = atsAnalysis.formatIssues.length === 0 ? 100 : Math.max(0, 100 - atsAnalysis.formatIssues.length * 20);
      
      const finalATSScore = Math.round(
        (sectionScore * 0.25) +
        (formatScore * 0.20) +
        (atsAnalysis.score * 0.55) // AI score gets the remaining weight
      );

      // Job-specific analyses (conditional on job posting)
      let matchScore: number | null = null;
      let allSuggestions: Array<{ id: string; label: string; prompt: string }> = [];
      let jobMatchDetails: JobMatchDetails | null = null;

      if (hasJobPosting) {
        // Run job match analyses in parallel
        const [jobMatchAnalysis, detailedJobMatch] = await Promise.all([
          analyzeJobMatch(cvText, jobPostingText).catch(err => {
            console.error("Job match analysis failed:", err);
            return null;
          }),
          analyzeJobMatchDetailed(cvText, jobPostingText).catch(err => {
            console.error("Detailed job match analysis failed:", err);
            return null;
          })
        ]);

        if (jobMatchAnalysis) {
          matchScore = jobMatchAnalysis.matchScore;
          allSuggestions = jobMatchAnalysis.suggestions;
        } else {
          // Fall back to general suggestions if job match fails
          const generalSuggestions = await generateGeneralSuggestions(cvText).catch(err => {
            console.error("General suggestions failed:", err);
            return [];
          });
          allSuggestions = generalSuggestions;
        }
        
        jobMatchDetails = detailedJobMatch;
      } else {
        // Generate general suggestions if no job posting
        const generalSuggestions = await generateGeneralSuggestions(cvText).catch(err => {
          console.error("General suggestions failed:", err);
          return [];
        });
        allSuggestions = generalSuggestions;
      }

      // Build response with enhanced analysis data
      const response = {
        atsScore: finalATSScore,
        matchScore,
        strengths: atsAnalysis.strengths.slice(0, 6), // Limit to 6 items
        weaknesses: atsAnalysis.weaknesses.slice(0, 6), // Limit to 6 items
        suggestions: allSuggestions,
        keywords: keywordAnalysis.keywords,
        rawParse: {
          hasSections: atsAnalysis.hasSections,
          formatIssues: atsAnalysis.formatIssues,
        },
        // Enhanced multi-dimensional analysis
        dimensionalScores: dimensionalScores || undefined,
        bulletPointAnalysis: bulletPointAnalysis || undefined,
        jobMatchDetails: jobMatchDetails || undefined,
      };

      // Save to history and consume credit/free analysis
      let analysisId: string | undefined;
      if (userId) {
        try {
          const savedAnalysis = await storage.createAnalysis({
            userId,
            cvText,
            jobPostingText: jobPostingText || null,
            fileName: uploadedFile?.originalname || null,
            fileType: uploadedFile ? uploadedFile.mimetype : (req.body.cvId ? "saved_cv" : "paste"),
            atsScore: finalATSScore,
            matchScore,
            strengths: response.strengths,
            weaknesses: response.weaknesses,
            suggestions: allSuggestions,
            keywords: keywordAnalysis.keywords,
            rawParse: response.rawParse,
            // Store enhanced analysis data
            dimensionalScores: dimensionalScores || undefined,
            bulletPointAnalysis: bulletPointAnalysis || undefined,
            jobMatchDetails: jobMatchDetails || undefined,
          });
          analysisId = savedAnalysis.id;

          // Consume the credit or free analysis
          const consumption = await creditsService.consumeAnalysis(userId, analysisId);
          
          // Add usage info and analysisId to response
          const updatedUsage = await creditsService.getOrCreateUsage(userId);
          (response as any).analysisId = analysisId;
          (response as any).usageInfo = {
            usedFree: consumption.usedFree,
            freeAnalysesRemaining: 10 - updatedUsage.freeAnalysesUsed,
            creditsRemaining: updatedUsage.creditsBalance,
          };
        } catch (saveError) {
          console.error("Error saving analysis or consuming credit:", saveError);
          return res.status(500).json({
            message: "Failed to process analysis",
          });
        }
      }

      res.json(response);
    } catch (error: any) {
      console.error("Analysis error:", error);
      res.status(500).json({
        message: error.message || "Failed to analyze CV. Please try again.",
      });
    }
  });

  // Get analysis history (protected)
  app.get("/api/analyses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analyses = await storage.getAnalysesByUser(userId);
      res.json(analyses);
    } catch (error) {
      console.error("Error fetching analyses:", error);
      res.status(500).json({ message: "Failed to fetch analyses" });
    }
  });

  // Get single analysis (protected)
  app.get("/api/analyses/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analysis = await storage.getAnalysisById(req.params.id);
      
      if (!analysis) {
        return res.status(404).json({ message: "Analysis not found" });
      }
      
      // Verify ownership
      if (analysis.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      res.json(analysis);
    } catch (error) {
      console.error("Error fetching analysis:", error);
      res.status(500).json({ message: "Failed to fetch analysis" });
    }
  });

  // Delete analysis (protected)
  app.delete("/api/analyses/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analysis = await storage.getAnalysisById(req.params.id);
      
      if (!analysis) {
        return res.status(404).json({ message: "Analysis not found" });
      }
      
      // Verify ownership
      if (analysis.userId !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      await storage.deleteAnalysis(req.params.id, userId);
      res.json({ message: "Analysis deleted successfully" });
    } catch (error) {
      console.error("Error deleting analysis:", error);
      res.status(500).json({ message: "Failed to delete analysis" });
    }
  });

  // Get user usage/credits (protected)
  app.get("/api/credits/usage", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const usage = await creditsService.getOrCreateUsage(userId);
      res.json({
        freeAnalysesUsed: usage.freeAnalysesUsed,
        freeAnalysesLimit: 10,
        creditsBalance: usage.creditsBalance,
      });
    } catch (error) {
      console.error("Error fetching credits:", error);
      res.status(500).json({ message: "Failed to fetch credits" });
    }
  });

  // Get credit history (protected)
  app.get("/api/credits/history", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const history = await creditsService.getCreditHistory(userId);
      res.json(history);
    } catch (error) {
      console.error("Error fetching credit history:", error);
      res.status(500).json({ message: "Failed to fetch credit history" });
    }
  });

  // Create Stripe checkout session (protected)
  app.post("/api/credits/checkout", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user?.email) {
        return res.status(400).json({ message: "User email required" });
      }

      const { packageType } = req.body as { packageType: PackageType };
      
      if (!CREDIT_PACKAGES[packageType]) {
        return res.status(400).json({ message: "Invalid package type" });
      }

      const successUrl = `${req.protocol}://${req.get('host')}/payment/success?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${req.protocol}://${req.get('host')}/payment/cancel`;

      const session = await createCheckoutSession(
        userId,
        user.email,
        packageType,
        successUrl,
        cancelUrl
      );

      res.json({ sessionId: session.id, url: session.url });
    } catch (error: any) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ message: error.message || "Failed to create checkout session" });
    }
  });

  // Stripe webhook handler
  app.post("/api/webhooks/stripe", async (req, res) => {
    const sig = req.headers['stripe-signature'];
    
    if (!sig || Array.isArray(sig)) {
      return res.status(400).send('Missing or invalid stripe-signature header');
    }

    try {
      const event = await constructWebhookEvent(req.body, sig);

      switch (event.type) {
        case 'checkout.session.completed':
          const session = event.data.object as any;
          await handleSuccessfulPayment(session.id);
          break;
        default:
          console.log(`Unhandled event type: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error('Webhook error:', error);
      res.status(400).send(`Webhook Error: ${error.message}`);
    }
  });

  // Get available credit packages
  app.get("/api/credits/packages", async (req, res) => {
    res.json(CREDIT_PACKAGES);
  });

  // CV CRUD Routes (Protected)
  
  // Parse CV text and save to library
  app.post("/api/cvs/parse-and-save", isAuthenticated, async (req, res) => {
    try {
      const userId = (req.user as any)?.claims?.sub;
      const { cvText, name, analysisId } = req.body;

      if (!cvText || !name || cvText.trim().length === 0) {
        return res.status(400).json({ message: "CV text and name are required" });
      }

      // Parse CV using Gemini
      let parsedCV;
      try {
        parsedCV = await parseCVToStructuredData(cvText);
      } catch (error: any) {
        return res.status(400).json({ 
          message: "Failed to parse CV. Please try again or use the manual CV builder.",
          error: error.message 
        });
      }

      // Map to insert schema
      const cvData = mapParsedCVToInsertSchema(parsedCV, name);

      // Save to database with raw text
      const savedCV = await storage.createCV({
        ...cvData,
        userId,
        rawText: cvText,
      });

      // If analysisId provided, link the analysis to this CV
      if (analysisId) {
        try {
          await storage.linkAnalysisToCV(analysisId, savedCV.id, userId);
        } catch (linkError) {
          console.error("Error linking analysis to CV:", linkError);
          // Don't fail the whole request if linking fails
        }
      }

      res.json(savedCV);
    } catch (error: any) {
      console.error("Error in parse-and-save:", error);
      res.status(500).json({ message: "Failed to save CV", error: error.message });
    }
  });
  
  // Create or parse CV from file/text
  app.post("/api/cvs", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      let cvData;
      
      if (req.file) {
        // Parse from uploaded file
        const cvText = await extractTextFromFile(req.file.buffer, req.file.mimetype);
        const parsed = await parseCVToStructuredData(cvText);
        try {
          cvData = mapParsedCVToInsertSchema(parsed);
        } catch (mapError: any) {
          // Mapping errors (like missing email) are client errors
          return res.status(400).json({ message: mapError.message || "Invalid CV data" });
        }
      } else if (req.body.cvText) {
        // Parse from provided text
        const parsed = await parseCVToStructuredData(req.body.cvText);
        try {
          cvData = mapParsedCVToInsertSchema(parsed);
        } catch (mapError: any) {
          return res.status(400).json({ message: mapError.message || "Invalid CV data" });
        }
      } else if (req.body.cvData) {
        // Direct structured data provided (already in correct format)
        cvData = req.body.cvData;
      } else {
        return res.status(400).json({ message: "No CV data provided" });
      }

      // Validate and insert
      const validated = insertCvSchema.parse({
        userId,
        name: req.body.name || cvData.name || "Untitled CV",
        ...cvData,
      });

      const cv = await storage.createCV(validated);
      res.json(cv);
    } catch (error: any) {
      console.error("Error creating CV:", error);
      // Zod validation errors are client errors
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid CV data", errors: error.errors });
      }
      res.status(500).json({ message: error.message || "Failed to create CV" });
    }
  });

  // List all CVs for user
  app.get("/api/cvs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const includeAnalyses = req.query.includeAnalyses === 'true';
      
      if (includeAnalyses) {
        // Fetch all CVs with their analyses in a single optimized query
        const cvsWithAnalyses = await storage.getCVsWithAnalyses(userId);
        res.json(cvsWithAnalyses);
      } else {
        const cvs = await storage.getCVsByUser(userId);
        res.json(cvs);
      }
    } catch (error) {
      console.error("Error fetching CVs:", error);
      res.status(500).json({ message: "Failed to fetch CVs" });
    }
  });

  // Get single CV
  app.get("/api/cvs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cv = await storage.getCV(req.params.id, userId);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }
      
      res.json(cv);
    } catch (error) {
      console.error("Error fetching CV:", error);
      res.status(500).json({ message: "Failed to fetch CV" });
    }
  });

  // Get all analyses for a CV
  app.get("/api/cvs/:id/analyses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cvId = req.params.id;
      
      // First verify CV ownership
      const cv = await storage.getCV(cvId, userId);
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }
      
      // Get all analyses for this CV
      const analyses = await storage.getCVAnalyses(cvId, userId);
      res.json(analyses);
    } catch (error) {
      console.error("Error fetching CV analyses:", error);
      res.status(500).json({ message: "Failed to fetch CV analyses" });
    }
  });

  // Update CV
  app.patch("/api/cvs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cv = await storage.getCV(req.params.id, userId);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }

      // Validate patch with dedicated schema
      const patch = patchCvSchema.parse(req.body);
      
      // Merge patch with existing CV data (throws on validation errors)
      let mergedUpdate;
      try {
        mergedUpdate = applyCvPatch(cv, patch);
      } catch (mergeError: any) {
        // Merge validation errors (like missing required fields for new entries) are client errors
        return res.status(400).json({ message: mergeError.message });
      }
      
      // Validate the complete merged CV against insert schema to ensure data integrity
      // This prevents destructive updates like empty strings or cleared arrays
      const finalCV = { ...cv, ...mergedUpdate };
      try {
        insertCvSchema.parse({
          userId: finalCV.userId,
          name: finalCV.name,
          contactInfo: finalCV.contactInfo,
          profile: finalCV.profile,
          experiences: finalCV.experiences,
          education: finalCV.education,
          skills: finalCV.skills,
          certifications: finalCV.certifications,
          languages: finalCV.languages,
        });
      } catch (validationError: any) {
        return res.status(400).json({ 
          message: "Update would result in invalid CV data", 
          errors: validationError.errors 
        });
      }
      
      const updated = await storage.updateCV(req.params.id, userId, mergedUpdate);
      res.json(updated);
    } catch (error: any) {
      console.error("Error updating CV:", error);
      // Zod validation errors are client errors
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid update data", errors: error.errors });
      }
      res.status(500).json({ message: error.message || "Failed to update CV" });
    }
  });

  // Delete CV
  app.delete("/api/cvs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.deleteCV(req.params.id, userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting CV:", error);
      res.status(500).json({ message: "Failed to delete CV" });
    }
  });

  // Export CV as JSON
  app.get("/api/cvs/:id/export/json", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cv = await storage.getCV(req.params.id, userId);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${cv.name.replace(/[^a-z0-9]/gi, '_')}.json"`);
      res.json(cv);
    } catch (error) {
      console.error("Error exporting CV as JSON:", error);
      res.status(500).json({ message: "Failed to export CV" });
    }
  });

  // Export CV as HTML
  app.get("/api/cvs/:id/export/html", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cv = await storage.getCV(req.params.id, userId);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }

      const html = generateCVHTML(cv);
      
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Content-Disposition', `attachment; filename="${cv.name.replace(/[^a-z0-9]/gi, '_')}.html"`);
      res.send(html);
    } catch (error) {
      console.error("Error exporting CV as HTML:", error);
      res.status(500).json({ message: "Failed to export CV" });
    }
  });

  // Validation schema for section analysis request
  const sectionAnalysisRequestSchema = z.object({
    content: z.string().min(1, "Content cannot be empty").max(5000, "Content too long (max 5000 characters)"),
  });

  // Helper to extract minimal CV context for AI analysis
  function extractSectionContext(cv: CV, sectionType: string, sectionIndexStr: string | undefined) {
    const sectionIndex = sectionIndexStr && sectionIndexStr !== 'null' ? parseInt(sectionIndexStr, 10) : null;
    
    if (sectionType === 'experience' && sectionIndex !== null && !isNaN(sectionIndex)) {
      const experience = cv.experiences[sectionIndex];
      if (experience) {
        return {
          jobTitle: experience.title,
          company: experience.company,
        };
      }
    }
    
    // For other sections or if experience not found, return minimal context
    return {};
  }

  // Incremental section analysis endpoint
  app.post("/api/cvs/:cvId/sections/:sectionType/analyze", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { cvId, sectionType } = req.params;
      const sectionIndexStr = req.query.index; // Optional query param for indexed sections
      
      // Validate section type
      const validSectionTypes = ['summary', 'experience', 'education', 'skills', 'other'];
      if (!validSectionTypes.includes(sectionType)) {
        return res.status(400).json({ message: "Invalid section type" });
      }
      
      // Parse and validate sectionIndex
      let sectionIndex: number | null = null;
      if (sectionIndexStr !== undefined && sectionIndexStr !== null && sectionIndexStr !== '') {
        const parsed = parseInt(sectionIndexStr, 10);
        if (isNaN(parsed) || parsed < 0) {
          return res.status(400).json({ message: "Invalid section index" });
        }
        sectionIndex = parsed;
      }
      
      // Validate request body
      const validation = sectionAnalysisRequestSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid request body", 
          errors: validation.error.errors 
        });
      }
      const { content } = validation.data;
      
      // Validate CV ownership
      const cv = await storage.getCV(cvId, userId);
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }
      
      // Validate section index is within bounds for indexed sections
      if (sectionIndex !== null && sectionType === 'experience') {
        if (sectionIndex >= cv.experiences.length) {
          return res.status(400).json({ message: "Section index out of range" });
        }
      } else if (sectionIndex !== null && sectionType === 'education') {
        if (sectionIndex >= cv.education.length) {
          return res.status(400).json({ message: "Section index out of range" });
        }
      }
      
      // Compute content hash
      const contentHash = computeContentHash(content);
      
      // Check if existing analysis has same hash (optimization: skip AI if unchanged)
      const existing = await storage.getSectionAnalysis(cvId, sectionType, sectionIndex);
      if (existing && existing.contentHash === contentHash) {
        // Content unchanged - return existing analysis without AI call or credit deduction
        return res.json(existing);
      }
      
      // Check if user can perform analysis (has credits or free analyses remaining)
      const canAnalyze = await creditsService.canPerformAnalysis(userId);
      if (!canAnalyze.allowed) {
        return res.status(402).json({ 
          message: "Insufficient credits", 
          reason: canAnalyze.reason 
        });
      }
      
      // Get previous suggestion for context (if exists)
      const previousSuggestion = existing?.analysisResult?.improvementDraft;
      
      // Extract minimal CV context for better AI analysis
      const cvContext = extractSectionContext(cv, sectionType, sectionIndexStr);
      
      // Call AI to analyze section
      const analysisResult = await analyzeSectionIncremental({
        sectionType: sectionType as any,
        sectionContent: content,
        sectionIndex,
        previousSuggestion,
        cvContext,
      });
      
      // Perform database operations and credit deduction in a transaction
      const saved = await db.transaction(async (tx) => {
        // Upsert section analysis
        const analysisData = {
          cvId,
          sectionType,
          sectionIndex,
          contentHash,
          analysisResult: {
            ...analysisResult,
            metadata: {
              ...analysisResult.metadata,
              tokensUsed: analysisResult.tokensUsed,
              aiModel: 'gemini-2.0-flash',
              previousSuggestion: previousSuggestion || undefined,
            },
          },
        };
        
        // Manually perform upsert within transaction
        const existingInTx = await tx.query.cvSectionAnalyses.findFirst({
          where: (cvSectionAnalyses: any, { eq, and, isNull }: any) => 
            and(
              eq(cvSectionAnalyses.cvId, cvId),
              eq(cvSectionAnalyses.sectionType, sectionType),
              sectionIndex !== null 
                ? eq(cvSectionAnalyses.sectionIndex, sectionIndex)
                : isNull(cvSectionAnalyses.sectionIndex)
            ),
        });
        
        let result;
        if (existingInTx) {
          const [updated] = await tx
            .update(cvSectionAnalyses)
            .set({
              ...analysisData,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(cvSectionAnalyses.cvId, cvId),
                eq(cvSectionAnalyses.sectionType, sectionType),
                sectionIndex !== null
                  ? eq(cvSectionAnalyses.sectionIndex, sectionIndex)
                  : isNull(cvSectionAnalyses.sectionIndex)
              )
            )
            .returning();
          result = updated;
        } else {
          const [inserted] = await tx
            .insert(cvSectionAnalyses)
            .values(analysisData)
            .returning();
          result = inserted;
        }
        
        // Deduct credit (similar to consumeAnalysis logic)
        // Lock user usage row to prevent race conditions
        const [usage] = await tx
          .select()
          .from(userUsage)
          .where(eq(userUsage.userId, userId))
          .for("update");
        
        if (!usage) {
          throw new Error("User usage not found");
        }
        
        const FREE_LIMIT = 10;
        if (usage.freeAnalysesUsed < FREE_LIMIT) {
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
            reason: "section_analysis_free",
            metadata: { sectionType, cvId, sectionIndex },
          });
        } else if (usage.creditsBalance >= 1) {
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
            reason: "section_analysis_consumed",
            metadata: { sectionType, cvId, sectionIndex },
          });
        } else {
          throw new Error("Insufficient credits");
        }
        
        return result;
      });
      
      res.json(saved);
    } catch (error: any) {
      console.error("Section analysis error:", error);
      if (error.message?.includes("Gemini") || error.message?.includes("Insufficient")) {
        return res.status(502).json({ message: "AI service unavailable or insufficient credits" });
      }
      res.status(500).json({ message: error.message || "Failed to analyze section" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
