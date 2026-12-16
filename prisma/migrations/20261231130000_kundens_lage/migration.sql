-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAUSED', 'CLOSED');

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "activeUntil" TIMESTAMP(3),
ADD COLUMN     "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "OwnerNote" (
    "companyId" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OwnerNote_pkey" PRIMARY KEY ("companyId")
);

-- AddForeignKey
ALTER TABLE "OwnerNote" ADD CONSTRAINT "OwnerNote_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

