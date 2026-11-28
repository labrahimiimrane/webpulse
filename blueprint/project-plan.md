# Project Plan

## 1. Problem - What problem are we solving?

Website owners and developers need a simple way to evaluate website quality and identify problems affecting performance, accessibility, SEO, and best practices.

Existing auditing tools can provide overwhelming technical information that is difficult for non-technical users to understand.

WebPulse provides an accessible website auditing experience with clear scores, detailed results, and actionable recommendations.

The main goal is to help users understand their website's quality and identify practical improvements through a professional SaaS-style interface.

## 2. Users - Who is this for?

- Website owners.
- Web developers.
- Freelancers.
- Digital agencies.
- Small businesses.

## 3. Features - What does the MVP need?

### Website Analysis

- Allow users to enter a website URL.
- Validate and normalize submitted URLs.
- Analyze websites using the Google PageSpeed Insights API.
- Support Mobile and Desktop analysis.
- Display an informative loading state while analysis is running.
- Handle invalid URLs, API errors, timeouts, and rate limits.
- Prevent duplicate submissions while an analysis is running.

### Audit Scores

- Display Performance score.
- Display Accessibility score.
- Display SEO score.
- Display Best Practices score.
- Use clear visual indicators for each score.
- Provide an overall summary of the audit results.

### Performance Metrics

- Display Largest Contentful Paint (LCP).
- Display First Contentful Paint (FCP).
- Display Cumulative Layout Shift (CLS).
- Display Total Blocking Time (TBT).
- Display Speed Index.
- Display Core Web Vitals assessment when available.
- Distinguish between lab data and field data.
- Clearly indicate when field data is unavailable.

### Detailed Audit Results

- Display passed audits.
- Display failed audits.
- Display opportunities for improvement.
- Organize audit results by category.
- Show descriptions and relevant metric values.
- Allow users to expand individual audit details.
- Display audit severity or priority when supported by the API.

### Recommendations

- Identify issues affecting website quality.
- Explain why each issue matters.
- Provide practical recommendations to fix problems.
- Organize recommendations by category.
- Prioritize important performance and accessibility issues.
- Link to relevant documentation when available.

### Report Experience

- Display the analyzed website URL.
- Display the analysis date and selected device.
- Allow switching between Mobile and Desktop reports.
- Provide a clear overview of audit results.
- Display all detailed metrics and recommendations.
- Allow users to run another analysis.

### Responsive Design

- Fully responsive interface.
- Optimized layouts for desktop, tablet, and mobile.
- Mobile-friendly URL input and analysis controls.
- Responsive charts, cards, and audit tables.

## 4. Data - What are we storing?

The initial version does not require a database.

Analysis results are retrieved from the Google PageSpeed Insights API and maintained temporarily in the browser session.

Data used by the application:

- **Website URL:** Submitted website address.
- **Device Strategy:** Mobile or Desktop.
- **Category Scores:** Performance, Accessibility, SEO, and Best Practices.
- **Performance Metrics:** LCP, FCP, CLS, TBT, and Speed Index.
- **Core Web Vitals:** Available field and lab assessment information.
- **Audit Results:** Audit identifiers, titles, descriptions, scores, and relevant details.
- **Recommendations:** Opportunities, explanations, and suggested improvements.
- **Analysis Metadata:** Analysis timestamp, requested device, and final website URL.

The application must preserve the distinction between lab data and field data.

Unavailable metrics must be displayed as unavailable rather than zero.

Analysis results do not need to be permanently stored in the initial MVP.

Post-MVP (feature 26): optional user accounts. Account data and the private
workspace (analyses saved to a signed-in account) are stored in Postgres via
Prisma, keyed by the Clerk user id. Anonymous visitors keep the browser-only
history.

## 5. Tech - What stack are we using?

- **Framework:** Next.js (App Router).
- **Language:** TypeScript.
- **Styling:** Tailwind CSS.
- **UI Components:** shadcn/ui with Radix UI.
- **Icons:** Lucide React.
- **Charts:** Recharts.
- **Validation:** Zod.
- **API:** Google PageSpeed Insights API.
- **Deployment:** Vercel.
- **Authentication (post-MVP, feature 26):** Clerk.
- **Database (post-MVP, feature 26b):** hosted Postgres with Prisma.

## 6. Monetize - How will this make money?

The initial version will be free and focused on providing useful website auditing functionality.

Potential future monetization:

- Free plan with limited monthly analyses.
- Pro plan with higher analysis limits.
- Saved reports and analysis history.
- Website monitoring and scheduled audits.
- PDF report exports.
- White-label reports for agencies.
- Client and project management.

Monetization is not part of the MVP.

## 7. UI/UX - How should this look and feel?

The application should have a modern, professional SaaS dashboard aesthetic.

**Design direction:**

- Clean and minimal interface.
- Professional typography.
- Neutral color palette with a distinctive accent color.
- Clear visual hierarchy.
- Consistent spacing and layouts.
- Modern cards and data visualizations.
- Easy-to-understand score indicators.
- Subtle animations and transitions.
- Responsive layouts.

**Main pages:**

- Landing Page.
- Audit Results Page.

**Landing Page experience:**

- Professional hero section.
- Clear explanation of WebPulse.
- Website URL input.
- Analyze Website button.
- Short explanation of how the analysis works.
- Features section.
- Footer.

**Audit Results experience:**

- Analyzed website URL.
- Analysis date and device selection.
- Four category score cards.
- Performance metrics overview.
- Core Web Vitals section.
- Detailed audit results.
- Opportunities and recommendations.
- Clear navigation between audit categories.

**Score visualization:**

Use understandable visual indicators for scores:

- Green: Good.
- Orange: Needs improvement.
- Red: Poor.

Unavailable scores should have a separate unavailable state.

**Loading experience:**

- Show analysis progress feedback.
- Use skeleton components for report sections.
- Prevent repeated submissions while a request is processing.
- Display clear error messages when analysis fails.

## 8. Deployment - Where and how will this ship?

- **Hosting:** Vercel.
- **Application:** Next.js full-stack web application.
- **Build command:** `npm run build`.
- **Start command:** `npm run start`.
- **Output directory:** Next.js default output.
- **API:** Google PageSpeed Insights API.
- **Environment variables:**
  - `PAGESPEED_API_KEY`
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (post-MVP, feature 26a)
  - `DATABASE_URL` (post-MVP, feature 26b)
- **Database:** Not required.
- **Storage:** No external storage required.
- **Domain:** Vercel deployment URL initially; custom domain optional.
- **Health check:** `/api/health`.

## 9. Usage model and constraints

- Public-facing application accessible without authentication.
- No user accounts.
- No database required for the initial MVP.
- Users can analyze publicly accessible websites.
- The application uses Google PageSpeed Insights for real website analysis.
- Lighthouse lab audits provide the main analysis results.
- Field data is displayed only when available.
- Lab data and field data must never be presented as equivalent measurements.
- Never invent audit results or display unavailable values as zero.
- API keys must remain server-side.
- Validate submitted URLs and accept only HTTP and HTTPS protocols.
- Handle API errors, timeouts, rate limits, and unavailable reports gracefully.
- Respect Google PageSpeed Insights API usage limits.
- Previous reports do not need to persist after the browser session.
- No authentication, subscriptions, payments, scheduled monitoring, or permanent report storage in the initial MVP.
- Post-MVP (feature 26): accounts are optional. Every analysis feature stays usable
  without signing in; accounts add a private workspace. User data is always scoped
  to the signed-in Clerk user id, never a client-supplied id.