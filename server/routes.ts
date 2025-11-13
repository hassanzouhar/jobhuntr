import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { extractTextFromFile, parseCVToStructuredData, mapParsedCVToInsertSchema } from "./cv-parser";
import {
  analyzeATSCompatibility,
  analyzeJobMatch,
  extractKeywords,
  generateGeneralSuggestions,
} from "./gemini";
import { cvAnalysisRequestSchema, insertCvSchema, patchCvSchema, type InsertCV, type CV, type PatchCV } from "@shared/schema";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { storage } from "./storage";
import { creditsService } from "./credits";
import { createCheckoutSession, handleSuccessfulPayment, constructWebhookEvent, CREDIT_PACKAGES, type PackageType } from "./stripe";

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
  
  // Experiences - merge by id, preserve untouched entries
  // At least one experience must remain after merge
  if (patch.experiences) {
    const patchMap = new Map(patch.experiences.map(exp => [exp.id, exp]));
    const newExperiences = patch.experiences.filter(patchExp => 
      !existing.experiences.some(exp => exp.id === patchExp.id)
    );
    
    // Check that we're not trying to delete all experiences
    if (patch.experiences.length === 0) {
      throw new Error("Cannot remove all experiences - at least one is required");
    }
    
    // Validate new experiences have all required fields with valid values
    for (const newExp of newExperiences) {
      if (!newExp.title || newExp.title.trim() === '') {
        throw new Error("New experiences must include a non-empty title");
      }
      if (!newExp.company || newExp.company.trim() === '') {
        throw new Error("New experiences must include a non-empty company");
      }
      if (!newExp.dateRange || newExp.dateRange.trim() === '') {
        throw new Error("New experiences must include a non-empty dateRange");
      }
      if (!newExp.bullets || !Array.isArray(newExp.bullets) || newExp.bullets.length === 0) {
        throw new Error("New experiences must include at least one bullet point");
      }
      // Validate bullets are non-empty strings
      for (const bullet of newExp.bullets) {
        if (typeof bullet !== 'string' || bullet.trim() === '') {
          throw new Error("Experience bullets must be non-empty strings");
        }
      }
    }
    
    result.experiences = existing.experiences.map(exp => {
      const patchExp = patchMap.get(exp.id);
      if (!patchExp) {
        // No update for this entry, keep as-is
        return exp;
      }
      // Merge update with existing, only updating fields that are valid
      const merged: any = { ...exp };
      if (patchExp.title !== undefined && patchExp.title.trim() !== '') merged.title = patchExp.title;
      if (patchExp.company !== undefined && patchExp.company.trim() !== '') merged.company = patchExp.company;
      if (patchExp.location !== undefined) merged.location = patchExp.location;
      if (patchExp.dateRange !== undefined && patchExp.dateRange.trim() !== '') merged.dateRange = patchExp.dateRange;
      if (patchExp.bullets !== undefined && Array.isArray(patchExp.bullets)) {
        // Validate all bullets are non-empty, require at least one
        const validBullets = patchExp.bullets.filter(b => b && b.trim() !== '');
        if (validBullets.length === 0) {
          throw new Error("Experience bullets cannot be empty - at least one bullet point is required");
        }
        merged.bullets = validBullets;
      }
      return merged;
    }).concat(newExperiences as any);
  }
  
  // Education - merge by id, preserve untouched entries
  // At least one education entry must remain after merge
  if (patch.education) {
    const patchMap = new Map(patch.education.map(edu => [edu.id, edu]));
    const newEducation = patch.education.filter(patchEdu => 
      !existing.education.some(edu => edu.id === patchEdu.id)
    );
    
    // Check that we're not trying to delete all education
    if (patch.education.length === 0) {
      throw new Error("Cannot remove all education - at least one entry is required");
    }
    
    // Validate new education entries have all required fields with valid values
    for (const newEdu of newEducation) {
      if (!newEdu.degree || newEdu.degree.trim() === '') {
        throw new Error("New education entries must include a non-empty degree");
      }
      if (!newEdu.school || newEdu.school.trim() === '') {
        throw new Error("New education entries must include a non-empty school");
      }
      if (!newEdu.years || newEdu.years.trim() === '') {
        throw new Error("New education entries must include a non-empty years");
      }
    }
    
    result.education = existing.education.map(edu => {
      const patchEdu = patchMap.get(edu.id);
      if (!patchEdu) {
        // No update for this entry, keep as-is
        return edu;
      }
      // Merge update with existing, only updating fields that are valid
      const merged: any = { ...edu };
      if (patchEdu.degree !== undefined && patchEdu.degree.trim() !== '') merged.degree = patchEdu.degree;
      if (patchEdu.school !== undefined && patchEdu.school.trim() !== '') merged.school = patchEdu.school;
      if (patchEdu.years !== undefined && patchEdu.years.trim() !== '') merged.years = patchEdu.years;
      return merged;
    }).concat(newEducation as any);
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
  app.post("/api/analyze", upload.single("file"), async (req, res) => {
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
      
      // Extract CV text from file or direct input
      if (req.file) {
        try {
          cvText = await extractTextFromFile(req.file.buffer, req.file.mimetype);
        } catch (parseError: any) {
          return res.status(400).json({ 
            message: `Failed to parse file: ${parseError.message}` 
          });
        }
      } else if (req.body.cvText) {
        cvText = req.body.cvText;
      } else {
        return res.status(400).json({ 
          message: "No CV provided. Please upload a file or paste text." 
        });
      }

      // Validate CV text length after extraction
      if (!cvText || cvText.trim().length < 50) {
        return res.status(400).json({ 
          message: "CV text is too short. Please provide at least 50 characters." 
        });
      }

      const jobPostingText = req.body.jobPostingText || "";

      // Perform ATS analysis
      const atsAnalysis = await analyzeATSCompatibility(cvText);

      // Calculate weighted ATS score
      const sectionScore = Object.values(atsAnalysis.hasSections).filter(Boolean).length / 5 * 100;
      const formatScore = atsAnalysis.formatIssues.length === 0 ? 100 : Math.max(0, 100 - atsAnalysis.formatIssues.length * 20);
      
      const finalATSScore = Math.round(
        (sectionScore * 0.25) +
        (formatScore * 0.20) +
        (atsAnalysis.score * 0.55) // AI score gets the remaining weight
      );

      // Perform job match analysis if job posting provided
      let matchScore: number | null = null;
      let allSuggestions: Array<{ id: string; label: string; prompt: string }> = [];

      if (jobPostingText.trim().length > 0) {
        const jobMatchAnalysis = await analyzeJobMatch(cvText, jobPostingText);
        matchScore = jobMatchAnalysis.matchScore;
        allSuggestions = jobMatchAnalysis.suggestions;
      } else {
        // Generate general suggestions if no job posting
        const generalSuggestions = await generateGeneralSuggestions(cvText);
        allSuggestions = generalSuggestions;
      }

      // Extract keywords
      const keywordAnalysis = await extractKeywords(cvText, jobPostingText || undefined);

      // Build response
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
      };

      // Save to history and consume credit/free analysis
      let analysisId: string | undefined;
      if (userId) {
        try {
          const savedAnalysis = await storage.createAnalysis({
            userId,
            cvText,
            jobPostingText: jobPostingText || null,
            fileName: req.file?.originalname || null,
            fileType: req.file ? req.file.mimetype : "paste",
            atsScore: finalATSScore,
            matchScore,
            strengths: response.strengths,
            weaknesses: response.weaknesses,
            suggestions: allSuggestions,
            keywords: keywordAnalysis.keywords,
            rawParse: response.rawParse,
          });
          analysisId = savedAnalysis.id;

          // Consume the credit or free analysis
          const consumption = await creditsService.consumeAnalysis(userId, analysisId);
          
          // Add usage info to response
          const updatedUsage = await creditsService.getOrCreateUsage(userId);
          (response as any).usageInfo = {
            usedFree: consumption.usedFree,
            freeAnalysesRemaining: 1 - updatedUsage.freeAnalysesUsed,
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
        freeAnalysesLimit: 1,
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
      const cvs = await storage.getCVsByUser(userId);
      res.json(cvs);
    } catch (error) {
      console.error("Error fetching CVs:", error);
      res.status(500).json({ message: "Failed to fetch CVs" });
    }
  });

  // Get single CV
  app.get("/api/cvs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cv = await storage.getCV(req.params.id);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }
      
      if (cv.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized" });
      }
      
      res.json(cv);
    } catch (error) {
      console.error("Error fetching CV:", error);
      res.status(500).json({ message: "Failed to fetch CV" });
    }
  });

  // Update CV
  app.patch("/api/cvs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cv = await storage.getCV(req.params.id);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }
      
      if (cv.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized" });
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
      
      const updated = await storage.updateCV(req.params.id, mergedUpdate);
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
      const cv = await storage.getCV(req.params.id);
      
      if (!cv) {
        return res.status(404).json({ message: "CV not found" });
      }
      
      if (cv.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized" });
      }

      await storage.deleteCV(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting CV:", error);
      res.status(500).json({ message: "Failed to delete CV" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
