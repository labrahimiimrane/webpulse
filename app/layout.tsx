import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { siteUrl } from "@/lib/seo";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION =
  "Check your website's performance, accessibility, SEO and best practices with Google PageSpeed Insights, and get plain-language fixes you can act on today.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL })),
  title: {
    default: "WebPulse: Free website performance, accessibility and SEO audits",
    template: "%s · WebPulse",
  },
  description: DESCRIPTION,
  applicationName: "WebPulse",
  openGraph: {
    type: "website",
    siteName: "WebPulse",
    locale: "en_US",
    url: "/",
    title: "WebPulse: Free website audits",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "WebPulse: Free website audits",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // The inline theme script sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved Light/Dark/System choice before the first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* The site runs on Clerk development keys until it has a custom domain; hide the dev-mode label. */}
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          appearance={{ options: { unsafe_disableDevelopmentModeWarnings: true } }}
        >
          <a
            href="#main-content"
            className="sr-only rounded-md bg-background px-3 py-2 text-sm font-medium print:hidden ring-3 ring-ring/50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-20"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
            {children}
          </main>
          <SiteFooter />
        </ClerkProvider>
      </body>
    </html>
  );
}
