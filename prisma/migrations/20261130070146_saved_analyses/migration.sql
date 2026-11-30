-- CreateEnum
CREATE TYPE "Strategy" AS ENUM ('mobile', 'desktop');

-- CreateTable
CREATE TABLE "SavedAnalysis" (
    "id" UUID NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "strategy" "Strategy" NOT NULL,
    "analyzedAt" TEXT NOT NULL,
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "snapshot" JSONB NOT NULL,
    "summary" JSONB NOT NULL,

    CONSTRAINT "SavedAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SavedAnalysis_clerkUserId_savedAt_idx" ON "SavedAnalysis"("clerkUserId", "savedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "SavedAnalysis_clerkUserId_url_strategy_analyzedAt_key" ON "SavedAnalysis"("clerkUserId", "url", "strategy", "analyzedAt");
