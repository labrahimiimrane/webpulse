import { defineConfig } from "prisma/config";

// The Prisma CLI doesn't read .env.local, so load it for local commands. On Vercel the
// variables come from the environment and the file doesn't exist.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: rely on the process environment.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Optional so `prisma generate` (run on install) works without a database URL.
  datasource: { url: process.env.DATABASE_URL },
});
