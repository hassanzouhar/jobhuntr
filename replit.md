# JobHuntr.co - ATS CV Analysis Platform

## Overview

JobHuntr.co is a web application that helps job seekers optimize their CVs for Applicant Tracking Systems (ATS). Users can upload, paste, or link their CV, optionally provide a job posting, and receive AI-powered analysis including ATS compatibility scores, match scores, keyword analysis, and actionable improvement suggestions. The platform aims to increase users' chances of getting past automated screening systems by providing clear, data-driven insights.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React with TypeScript for type safety and component-based development
- Vite as the build tool and development server for fast refresh and optimized builds
- Wouter for lightweight client-side routing
- TanStack Query (React Query) for server state management and data fetching
- Shadcn/ui components built on Radix UI primitives for accessible, customizable UI components
- Tailwind CSS for utility-first styling with custom design system

**Design System:**
- Custom theme inspired by Linear and Notion with focus on clarity and professionalism
- Typography: Inter/DM Sans for primary text, JetBrains Mono for metrics and scores
- Color system using CSS custom properties with HSL values for consistent theming
- Spacing primitives using Tailwind's standardized scale (3, 4, 6, 8, 12, 16, 20)
- Component elevation system using subtle shadows and opacity variations

**Key UI Components:**
- Multi-method CV input (file upload, text paste, LinkedIn URL) using tab-based interface
- Circular score gauges with animated SVG progress indicators
- Insights cards displaying strengths and weaknesses
- AI suggestions section with copy-to-clipboard functionality
- Keywords section showing term frequency and relevance

**State Management:**
- React Query for server state, caching, and automatic refetching
- Local React state (useState) for form inputs and UI interactions
- No global state management library needed due to simple data flow

### Backend Architecture

**Technology Stack:**
- Express.js as the web server framework
- TypeScript for type-safe server code
- Node.js runtime environment

**API Design:**
- RESTful endpoint at `/api/analyze` accepting multipart/form-data
- File upload handling via Multer middleware with size limits (10MB) and type validation
- Support for PDF, DOCX, and TXT file formats

**File Processing:**
- PDF parsing using pdf-parse library to extract text content
- DOCX parsing using mammoth library for Word document text extraction
- Plain text files processed directly from buffer

**AI Integration:**
- Google Gemini AI (via @google/genai) for intelligent CV analysis
- Multiple AI analysis functions:
  - `analyzeATSCompatibility`: Evaluates CV structure, formatting, and ATS-friendliness
  - `analyzeJobMatch`: Compares CV against job posting for keyword matching
  - `extractKeywords`: Identifies important terms with frequency and relevance scoring
  - `generateGeneralSuggestions`: Provides actionable improvement recommendations

**Analysis Scoring System:**
- ATS score (0-100) calculated from weighted components:
  - Standard sections presence: 25%
  - Format compatibility: 20%
  - Keyword coverage: 30%
  - Readability and clarity: 25%
- Match score (0-100) when job posting provided, based on keyword overlap and relevance

**Request Validation:**
- Zod schemas for runtime type checking and validation
- Input validation for CV text minimum length (50 characters)
- File type and size validation at middleware and application layers

**Development Features:**
- Hot module replacement in development via Vite integration
- Custom logging middleware for API request/response tracking
- Error handling with descriptive error messages

### Data Storage

**Current Implementation:**
- In-memory storage using Map data structure (MemStorage class)
- User schema defined but not actively used in current flow
- Analysis results returned directly to client without persistence

**Database Configuration:**
- Drizzle ORM configured for PostgreSQL via @neondatabase/serverless
- Schema location: `shared/schema.ts`
- Migration output directory: `./migrations`
- Database prepared for future user authentication and analysis history features

**Schema Definitions:**
- User model with id, username fields (defined but unused)
- CV analysis request/response schemas using Zod for validation
- Keyword, Suggestion, and CVAnalysisResponse types for type safety

### External Dependencies

**AI Service:**
- Google Gemini API (Developer API, not Vertex AI)
- Used for natural language processing and CV analysis
- API key configured via `GEMINI_API_KEY` environment variable
- Recommended models: "gemini-2.5-flash" or "gemini-2.5-pro"

**Database:**
- Neon Database (serverless PostgreSQL)
- Connected via `DATABASE_URL` environment variable
- Connection pooling managed by @neondatabase/serverless driver
- Currently configured but not actively used for data persistence

**UI Component Library:**
- Radix UI primitives for headless, accessible components
- Shadcn/ui configuration with "new-york" style preset
- Components aliased to `@/components` for clean imports

**Fonts:**
- Google Fonts for Inter and JetBrains Mono typefaces
- Preconnected to fonts.googleapis.com and fonts.gstatic.com for performance

**Build and Development Tools:**
- Replit-specific plugins for dev banner, error overlay, and cartographer (development only)
- ESBuild for server-side bundling in production
- TypeScript compiler for type checking (check script)

**Session Management:**
- connect-pg-simple for PostgreSQL session store (configured but not actively used)
- Session infrastructure prepared for future authentication features