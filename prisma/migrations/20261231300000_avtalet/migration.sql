-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "included" JSONB;

-- CreateTable
CREATE TABLE "ModuleRequest" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "extended" BOOLEAN NOT NULL DEFAULT false,
    "byName" TEXT NOT NULL,
    "byEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModuleRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ModuleRequest_createdAt_idx" ON "ModuleRequest"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModuleRequest_companyId_moduleKey_extended_key" ON "ModuleRequest"("companyId", "moduleKey", "extended");

-- AddForeignKey
ALTER TABLE "ModuleRequest" ADD CONSTRAINT "ModuleRequest_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

