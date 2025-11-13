import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { extractTextFromFile } from "./cv-parser";
import {
  analyzeATSCompatibility,
  analyzeJobMatch,
  extractKeywords,
  generateGeneralSuggestions,
} from "./gemini";
import { cvAnalysisRequestSchema } from "@shared/schema";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { storage } from "./storage";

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

  // Analysis endpoint - optionally save to history if user is logged in
  app.post("/api/analyze", upload.single("file"), async (req, res) => {
    try {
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

      // Save to history if user is authenticated
      if (req.isAuthenticated && req.isAuthenticated()) {
        const user = req.user as any;
        const userId = user?.claims?.sub;
        if (userId) {
          try {
            await storage.createAnalysis({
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
          } catch (saveError) {
            console.error("Error saving analysis:", saveError);
            // Continue anyway - don't fail the request
          }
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

  const httpServer = createServer(app);
  return httpServer;
}
