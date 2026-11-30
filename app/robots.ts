import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

// /report is disallowed so crawlers never spend the shared PageSpeed quota on report links, and
// /history only renders browser-local saved analyses. Both also carry a noindex meta for links
// that reach them another way.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/report", "/history", "/account", "/projects", "/shared", "/sign-in", "/sign-up", "/sso-callback", "/api/"] },
    sitemap: `${siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL })}/sitemap.xml`,
  };
}
