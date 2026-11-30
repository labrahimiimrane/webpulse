# Build Plan

List the features that make up your project, high level and in rough build order.
Keep each item to one line; the details come later in `/feature`.

Plain bullets are fine. When both planning docs are ready, run `/overview`.
It adds tracking numbers and checkboxes to your feature list before generating
the project overview.

Run `/feature` to spec the next unchecked item, or `/feature 2` to pick one.
Keep completed items checked and append new features as the project grows.
Do not renumber completed features; their archived specs refer to those IDs.

Scaffolding the app and prototyping its look are pre-build steps, not features.
Start with your first real slice of functionality.

## Your features

### Core website

- [x] 1. **Landing Page** - Create a professional homepage introducing WebPulse, its benefits, and website analysis functionality.
- [x] 2. **Website URL Input** - Build a URL input component with validation, URL normalization, and analysis submission.
- [x] 3. **Responsive Application Layout** - Implement reusable layouts, navigation, and responsive page structure.

### Website analysis

- [x] 4. **PageSpeed Insights API Integration** - Create a secure server-side integration with Google PageSpeed Insights API.
- [x] 5. **Analysis Request Handling** - Support Mobile and Desktop analysis, loading states, request validation, and API error handling.
- [x] 6. **Audit Score Processing** - Extract and normalize Performance, Accessibility, SEO, and Best Practices scores.
- [x] 7. **Performance Metrics** - Extract and display LCP, FCP, CLS, TBT, and Speed Index.
- [x] 8. **Core Web Vitals** - Display available Core Web Vitals assessments and distinguish lab data from field data.

### Audit results

- [x] 9. **Audit Results Overview** - Display the analyzed URL, analysis metadata, category scores, and overall report summary.
- [x] 10. **Detailed Audit Results** - Display passed audits, failed audits, and opportunities for improvement.
- [x] 11. **Audit Category Navigation** - Organize audit results into Performance, Accessibility, SEO, and Best Practices.
- [x] 12. **Audit Details** - Allow users to expand audit items and view descriptions, metric information, and relevant details.
- [x] 13. **Recommendations** - Present actionable recommendations with explanations and relevant documentation links.

### Report experience

- [x] 14. **Mobile and Desktop Reports** - Allow users to switch between device strategies and view the corresponding analysis.
- [x] 15. **Analysis Session Management** - Keep the current report available during the browser session and support running another analysis.
  - [x] 15a. **Report Caching and Re-run** - Cache successful analyses on the server for 10 minutes and let users re-run a fresh analysis.
  - [x] 15b. **Run Another Analysis** - Add a header URL form and a recent-analyses list for the current browser session.

### Final improvements

- [x] 16. **Loading and Error States** - Add polished loading skeletons, empty states, and clear API error feedback.
- [x] 17. **Responsive Design Optimization** - Refine all pages and components for desktop, tablet, and mobile.
- [x] 18. **Accessibility and Performance** - Improve keyboard navigation, semantic HTML, image optimization, and application performance.
- [x] 19. **SEO and Metadata** - Configure page titles, descriptions, Open Graph metadata, and appropriate SEO structure.
- [x] 20. **Deployment** - Configure environment variables and deploy the application to Vercel.

### Post-MVP enhancements

- [x] 21. **PDF Report Export** - Allow users to export audit reports as professional PDF documents.
- [x] 22. **Analysis History** - Save and revisit previous website audit reports.
- [x] 23. **Website Monitoring** - Schedule recurring audits and track website performance over time.
  - [x] 23a. **Performance Trends** - Show score and lab-metric trends per website and device from saved history, with a one-click re-check.
  - [x] 23b. **Scheduled Monitoring** - Run recurring audits on the server; needs accounts (feature 26) and a database.
- [ ] 24. **Multiple Website Projects** - Organize and manage audits for multiple websites.
- [ ] 25. **Shareable Reports** - Generate shareable report links for clients and team members.
- [x] 26. **User Authentication** - Introduce accounts and private user workspaces.
  - [x] 26a. **Accounts and Sign-in** - Optional sign up, sign in and sign out with Clerk, an account menu, and a protected account page; anonymous use stays fully supported.
  - [x] 26b. **Private Workspace** - Save analyses to the signed-in account in Postgres (Prisma) and show them in History.