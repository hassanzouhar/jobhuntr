# JobHuntr.co - Professional CV Analysis & Job Matching

## Project Overview
JobHuntr is a professional web application that provides AI-powered CV analysis and job matching services. The application helps job seekers optimize their resumes for Applicant Tracking Systems (ATS) and improve their chances of getting hired.

## Tech Stack
- **Frontend**: React, TypeScript, Wouter, TanStack Query, Tailwind CSS, Shadcn UI
- **Backend**: Express.js, Node.js, TypeScript
- **Database**: PostgreSQL (Neon) with Drizzle ORM
- **Authentication**: Replit Auth (OAuth with Google, GitHub, Email)
- **AI Integration**: Google Gemini API (gemini-2.0-flash model)
- **File Processing**: PDF, DOCX, TXT parsing

## Features

### Core Features (MVP - Completed)
1. **CV Input Methods**
   - File upload (PDF, DOCX, TXT)
   - Direct text paste
   - LinkedIn import (planned)

2. **ATS Compatibility Analysis**
   - Comprehensive scoring (0-100)
   - Section detection (Contact, Summary, Experience, Education, Skills)
   - Format issue identification
   - Strengths and weaknesses analysis

3. **Job Match Analysis**
   - Match score against job postings (0-100)
   - Keyword extraction and relevance scoring
   - Missing skills identification

4. **AI-Powered Suggestions**
   - Job-specific recommendations when job posting provided
   - General CV improvement suggestions otherwise
   - Actionable feedback with specific prompts

5. **User Authentication**
   - Replit Auth integration
   - OAuth login (Google, GitHub, Email)
   - User profile management
   - Session persistence (7 days)

6. **Analysis History**
   - Automatic saving when authenticated
   - View past analyses
   - Compare CV versions (planned)
   - Delete history items

### Recent Changes (Latest Session - Bug Fixes)
- ✅ **Fixed infinite 401 polling loop** - Updated useAuth hook to return null on 401 instead of throwing errors, preventing infinite refetch loop
- ✅ **Fixed TypeScript errors** - Added explicit Zod schema overrides in createInsertSchema for JSONB array fields to ensure proper type inference
- ✅ **Fixed DOM nesting warnings** - Removed Link wrappers around Button components in navigation, using onClick handlers instead
- ✅ **Verified theme toggle** - Component works correctly at runtime (LSP error is caching issue only)

### Previous Session Changes
- ✅ Integrated Replit Auth for user authentication
- ✅ Added PostgreSQL database with Drizzle ORM
- ✅ Created database schema for users, sessions, and analyses
- ✅ Built landing page for logged-out users
- ✅ Updated App.tsx to handle authentication state
- ✅ Added analysis history endpoints (GET, DELETE)
- ✅ Implemented automatic analysis saving for authenticated users
- ✅ Created user profile dropdown in header
- ✅ Added theme toggle component

## Database Schema

### Tables
1. **users** - User accounts from Replit Auth
   - id (varchar, primary key, UUID)
   - email, firstName, lastName, profileImageUrl
   - createdAt, updatedAt

2. **sessions** - Session storage for Replit Auth
   - sid (varchar, primary key)
   - sess (jsonb)
   - expire (timestamp)

3. **analyses** - Saved CV analysis results
   - id (varchar, primary key, UUID)
   - userId (foreign key to users)
   - cvText, jobPostingText, fileName, fileType
   - atsScore, matchScore
   - strengths, weaknesses, suggestions, keywords (jsonb)
   - rawParse (jsonb)
   - createdAt

## API Endpoints

### Authentication
- `GET /api/login` - Initiate login flow
- `GET /api/logout` - Log out user
- `GET /api/callback` - OAuth callback
- `GET /api/auth/user` - Get current user (protected)

### Analysis
- `POST /api/analyze` - Analyze CV (public, saves to history if authenticated)
  - Accepts multipart form data with file upload or JSON with cvText
  - Optional jobPostingText parameter
  
### History (Protected)
- `GET /api/analyses` - Get all analyses for current user
- `GET /api/analyses/:id` - Get specific analysis
- `DELETE /api/analyses/:id` - Delete analysis

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection string (auto-configured)
- `SESSION_SECRET` - Session encryption secret (auto-configured)
- `GEMINI_API_KEY` - Google Gemini API key (required)
- `REPL_ID` - Replit app ID (auto-configured)
- `ISSUER_URL` - OIDC issuer URL (auto-configured)

## Design Guidelines
The application follows a clean, professional design inspired by Linear and Notion:
- Neutral color palette with accent colors
- Generous whitespace and padding
- Consistent component hierarchy
- Smooth hover states and transitions
- Responsive layout for all screen sizes
- Dark mode support

See `design_guidelines.md` for detailed design specifications.

## Important Files

### Server
- `server/routes.ts` - API routes and authentication setup
- `server/gemini.ts` - Google Gemini API integration with retry logic
- `server/cv-parser.ts` - File parsing (PDF, DOCX, TXT)
- `server/storage.ts` - Database operations
- `server/replitAuth.ts` - Authentication middleware
- `server/db.ts` - Database connection

### Client
- `client/src/pages/home.tsx` - Main CV analysis page (authenticated)
- `client/src/pages/landing.tsx` - Landing page (public)
- `client/src/components/header.tsx` - Navigation with auth state
- `client/src/hooks/useAuth.ts` - Authentication hook

### Shared
- `shared/schema.ts` - Database schema and TypeScript types

## Development

### Running the Application
```bash
npm run dev
```
Starts the Express server and Vite dev server on port 5000.

### Database Migrations
```bash
npm run db:push
```
Pushes schema changes to the database. Never use `--force` unless needed.

## Next Features (Planned)
1. LinkedIn profile import
2. Analysis history UI page
3. CV version comparison
4. PDF export of analysis results
5. Embeddings-based semantic matching
6. Batch analysis for multiple CVs
7. Custom ATS rules configuration
8. Industry-specific optimization

## Known Issues
- Browser console may show 401 status for /api/auth/user when not logged in - this is expected HTTP behavior and not a bug
- Gemini API may hit rate limits during heavy usage (429 errors) - retry logic with exponential backoff is in place

## Performance Notes
- Gemini API has rate limits - retry logic implemented with exponential backoff
- Analysis typically takes 3-5 seconds
- File uploads limited to 10MB
- Session TTL: 7 days

## Testing
- Manual testing completed for core flows
- Authenticated and unauthenticated user experiences verified
- File upload and text paste tested
- Analysis saving to database confirmed

## Credits
Built with Google Gemini AI for intelligent CV analysis.
