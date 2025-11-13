# Design Guidelines for JobHuntr.co

## Design Approach: Productivity System Hybrid
Inspired by Linear's clarity and Notion's information hierarchy, with influences from professional tools like Grammarly. The design prioritizes credibility, clarity, and actionable insights - users are trusting this tool with their career advancement.

## Typography System

**Font Families:**
- Primary: Inter or DM Sans via Google Fonts (clean, professional)
- Monospace: JetBrains Mono for scores, metrics, keywords

**Hierarchy:**
- Hero/Section Headers: text-4xl to text-5xl, font-semibold
- Card Headers: text-xl, font-semibold
- Body Text: text-base, font-normal
- Labels/Metadata: text-sm, font-medium
- Scores/Numbers: text-6xl to text-7xl, font-bold (monospace)
- Action Items: text-base with strategic font-medium for emphasis

## Layout & Spacing System

**Spacing Primitives:** Use Tailwind units of 3, 4, 6, 8, 12, 16, 20
- Component padding: p-6 to p-8
- Section spacing: space-y-12 to space-y-16
- Card gaps: gap-6
- Tight groupings: space-y-3

**Container Strategy:**
- Main container: max-w-7xl mx-auto px-6
- Content sections: max-w-6xl
- Form inputs: max-w-2xl
- Text content (recommendations): max-w-prose

## Core Components

### 1. Hero Section (Above Fold)
- Clean, minimal header with compelling headline: "Get Your CV Past ATS Systems"
- Subheadline explaining the value proposition
- Direct CTA: "Analyze My CV" button (lg size, rounded-lg)
- Trust indicators: "Used by 10,000+ job seekers" or similar metric
- No background image - focus on clarity and immediate action

### 2. CV Input Component
**Multi-method input with tab-based interface:**
- Three tabs: Upload File | Paste Text | LinkedIn URL
- Upload area: Large dropzone (min-h-64) with dashed border, drag-and-drop affordance
- Visual states: default, drag-over, uploading, success, error
- File type indicators with icons (PDF, DOCX, TXT)
- Clear file size limits and format requirements
- Validation feedback inline, real-time

### 3. Job Posting Input (Optional Field)
- Expandable textarea (min-h-48)
- Character count indicator
- Helper text: "Paste job description for match analysis"
- Collapsible by default, expands on click

### 4. Score Display Components

**ATS Score Gauge:**
- Large circular progress indicator (w-48 h-48)
- Score displayed prominently in center (text-6xl)
- Color-neutral presentation (no green/red references)
- Label below: "ATS Compatibility Score"
- Breakdown visible on hover/click

**Match Score Gauge:**
- Identical styling to ATS Score for consistency
- Only visible when job posting provided
- Side-by-side layout with ATS score on desktop (grid-cols-2)
- Stacked on mobile

### 5. Analysis Results Layout

**Three-Column Grid (lg screens):**
- Left: Strengths card
- Center: AI Suggestions 
- Right: Weaknesses card
- Single column stack on mobile

**Strengths/Weaknesses Cards:**
- List format with checkmark/alert icons from Heroicons
- Each item is a complete sentence, scannable
- Maximum 5-6 items per card
- Subtle borders, rounded-xl corners
- Equal height cards

### 6. Keywords Section
**Data table or tag cloud format:**
- Each keyword as a pill/badge component
- Show frequency count and relevance score
- Sortable or filterable
- Grouped by category if possible (Skills, Tools, Industries)

### 7. AI Suggestions Component
**Actionable prompt cards:**
- Each suggestion as a distinct card
- Title/label at top (font-semibold)
- Full prompt text below
- Copy button for each suggestion (top-right corner)
- Export all button at section level
- Numbered or prioritized order

### 8. Navigation
- Sticky header with logo and primary CTA
- Secondary nav: How It Works | Pricing | Sign In
- Mobile: Hamburger menu with slide-out drawer

### 9. Footer
**Comprehensive footer with:**
- Newsletter signup form (email + submit)
- Quick links: About, Blog, FAQ, Privacy, Terms
- Social proof: User count or testimonial snippet
- Contact information
- Social media icons

## Interaction Patterns

**File Upload Flow:**
1. Default state with clear upload instructions
2. Drag-over state with visual feedback
3. Processing state with progress indicator
4. Success state with file preview
5. Clear "Analyze" CTA button appears

**Analysis Display:**
- Smooth scroll to results section after submission
- Scores animate in with count-up effect
- Cards fade in sequentially
- Loading state: skeleton screens for all result sections

**Copy Interactions:**
- Single-click copy for prompts
- Visual confirmation (checkmark icon swap)
- Toast notification: "Copied to clipboard"

## Responsive Behavior

**Desktop (lg+):**
- Multi-column layouts for comparisons
- Side-by-side score displays
- Horizontal navigation

**Tablet (md):**
- 2-column max
- Scores stack horizontally

**Mobile:**
- Single column throughout
- Collapsible sections for dense content
- Fixed bottom CTA for re-analysis

## Accessibility Standards
- All interactive elements keyboard-navigable
- ARIA labels for score gauges and progress indicators
- Clear focus states (ring-2 ring-offset-2)
- Semantic HTML structure
- Alt text for all icons serving informational purpose

## Images

**Hero Section:** No hero image - clean, focused interface for immediate action

**Throughout App:**
- Icon library: Heroicons for consistency
- Illustrations: Optional spot illustrations for empty states ("Upload your first CV")
- No decorative imagery - maintain professional, tool-focused aesthetic