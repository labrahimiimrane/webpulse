// WebPulse-written guidance for common Lighthouse audits. Plain text only:
// no numbers, no promised gains, no URLs (docs links come from Google's descriptions).
// Audits not listed here fall back to Google's own description.

export type RecommendationCopy = { title: string; whyItMatters: string; howToFix: string };

export const RECOMMENDATION_COPY: Record<string, RecommendationCopy> = {
  // Performance
  "render-blocking-resources": {
    title: "Stop scripts and styles from blocking the first paint",
    whyItMatters:
      "The browser can't show anything until it has downloaded and processed these files, so visitors stare at a blank screen for longer.",
    howToFix:
      "Load non-critical scripts with defer or async, inline the small amount of CSS needed for the top of the page, and load the rest later.",
  },
  "uses-responsive-images": {
    title: "Serve images at the size they're displayed",
    whyItMatters:
      "Images larger than their display size waste bandwidth and slow down loading, especially on mobile connections.",
    howToFix:
      "Export images closer to their displayed dimensions and use srcset and sizes so each device downloads an appropriate version.",
  },
  "offscreen-images": {
    title: "Lazy-load images below the fold",
    whyItMatters:
      "Images the visitor can't see yet compete for bandwidth with the content they're waiting for.",
    howToFix:
      "Add loading=\"lazy\" to images that start outside the viewport, and keep the main above-the-fold image loading eagerly.",
  },
  "modern-image-formats": {
    title: "Use modern image formats",
    whyItMatters: "Formats such as WebP and AVIF usually deliver the same visual quality in smaller files.",
    howToFix:
      "Convert images to WebP or AVIF, or let your image CDN or framework serve them automatically with a fallback for older browsers.",
  },
  "unused-javascript": {
    title: "Remove or defer unused JavaScript",
    whyItMatters:
      "Code that isn't needed for the current page still has to be downloaded, parsed and compiled, which delays interactivity.",
    howToFix:
      "Split bundles by route, load rarely used features on demand, and remove libraries or plugins the page no longer needs.",
  },
  "unused-css-rules": {
    title: "Remove unused CSS",
    whyItMatters: "Large stylesheets with rules the page never uses slow down rendering.",
    howToFix:
      "Remove dead styles, split CSS by page or component, and load styles for below-the-fold content later.",
  },
  "uses-text-compression": {
    title: "Enable text compression",
    whyItMatters: "Uncompressed HTML, CSS and JavaScript take longer to download than they need to.",
    howToFix: "Turn on Brotli or gzip compression for text responses on your server or CDN.",
  },
  "server-response-time": {
    title: "Speed up the server response",
    whyItMatters: "Every other part of the page waits for the first response from your server.",
    howToFix:
      "Cache pages or data where possible, use a CDN, and look for slow database queries or backend work on this route.",
  },
  // Accessibility
  "image-alt": {
    title: "Add alternative text to images",
    whyItMatters:
      "Screen reader users hear nothing useful for images without alt text, and search engines can't understand them.",
    howToFix:
      "Give meaningful images a short alt attribute that describes their purpose, and use an empty alt for purely decorative images.",
  },
  "color-contrast": {
    title: "Increase text contrast",
    whyItMatters: "Low-contrast text is hard to read for many people, especially on small screens or in bright light.",
    howToFix: "Darken the text or lighten the background until the contrast meets accessibility guidelines.",
  },
  label: {
    title: "Give every form field a label",
    whyItMatters: "Without a label, screen reader users can't tell what a field is for.",
    howToFix:
      "Add a visible label element linked to each input with for and id, or an aria-label when a visible label isn't possible.",
  },
  "button-name": {
    title: "Give buttons an accessible name",
    whyItMatters: "Buttons without a name are announced only as \"button\", so users can't tell what they do.",
    howToFix: "Add visible text to the button, or an aria-label for icon-only buttons.",
  },
  "link-name": {
    title: "Give links descriptive text",
    whyItMatters: "Links without readable text are confusing for screen reader users and harder to scan for everyone.",
    howToFix: "Make sure every link has visible text that describes its destination, or an aria-label for icon links.",
  },
  // SEO
  "document-title": {
    title: "Add a page title",
    whyItMatters:
      "The title is what people see in search results and browser tabs, so a missing one hurts both search and usability.",
    howToFix: "Add a unique, descriptive title element to the page's head.",
  },
  "meta-description": {
    title: "Add a meta description",
    whyItMatters: "Search engines often show the meta description as the summary under your result.",
    howToFix: "Add a short, unique meta description that explains what the page offers.",
  },
  // Best practices
  "is-on-https": {
    title: "Serve the whole site over HTTPS",
    whyItMatters:
      "Insecure pages and resources can be intercepted or altered, and browsers warn visitors about them.",
    howToFix:
      "Install a TLS certificate, redirect all HTTP traffic to HTTPS, and update any insecure resource references.",
  },
};
