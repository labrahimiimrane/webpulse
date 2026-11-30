-- CreateEnum
CREATE TYPE "AnalysisSource" AS ENUM ('manual', 'monitor');

-- CreateEnum
CREATE TYPE "MonitorStatus" AS ENUM ('ok', 'failed');

-- AlterTable
ALTER TABLE "SavedAnalysis" ADD COLUMN     "source" "AnalysisSource" NOT NULL DEFAULT 'manual';

-- CreateTable
CREATE TABLE "Monitor" (
    "id" UUID NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "strategy" "Strategy" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastRunAt" TIMESTAMP(3),
    "lastStatus" "MonitorStatus",
    "lastErrorKind" TEXT,

    CONSTRAINT "Monitor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Monitor_lastRunAt_idx" ON "Monitor"("lastRunAt");

-- CreateIndex
CREATE UNIQUE INDEX "Monitor_clerkUserId_url_strategy_key" ON "Monitor"("clerkUserId", "url", "strategy");

-- CreateIndex
CREATE INDEX "SavedAnalysis_clerkUserId_source_savedAt_idx" ON "SavedAnalysis"("clerkUserId", "source", "savedAt" DESC);
