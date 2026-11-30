-- CreateTable
CREATE TABLE "SharedReport" (
    "id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "strategy" "Strategy" NOT NULL,
    "analyzedAt" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SharedReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SharedReport_token_key" ON "SharedReport"("token");

-- CreateIndex
CREATE INDEX "SharedReport_clerkUserId_expiresAt_idx" ON "SharedReport"("clerkUserId", "expiresAt");
