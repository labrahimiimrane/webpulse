import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // Seconds a 'use cache' fill may run on the dev server. Must stay above the PageSpeed
    // client's 60 s timeout, so a slow analysis ends as the timeout card, not a cache error.
    useCacheTimeout: 70,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Shared report links (/shared/<token>) are public capability URLs. Their page metadata only
  // arrives in the streamed part of the response, so send noindex and no-referrer as headers
  // too: search engines never index them and the token never leaks through a Referer header.
  async headers() {
    return [
      {
        source: "/shared/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
