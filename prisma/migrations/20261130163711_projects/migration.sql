-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectSite" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectSite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Project_clerkUserId_createdAt_idx" ON "Project"("clerkUserId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectSite_projectId_url_key" ON "ProjectSite"("projectId", "url");

-- AddForeignKey
ALTER TABLE "ProjectSite" ADD CONSTRAINT "ProjectSite_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
