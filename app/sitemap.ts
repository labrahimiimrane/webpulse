import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

// Only the landing page is indexable; reports are per-request and noindex.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL })}/` }];
}
