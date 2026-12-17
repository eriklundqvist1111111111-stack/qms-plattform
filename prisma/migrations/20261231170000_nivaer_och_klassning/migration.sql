-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "levels" JSONB;

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "classifiedAt" TIMESTAMP(3),
ADD COLUMN     "dismissReason" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "dismissedAt" TIMESTAMP(3),
ADD COLUMN     "dueDate" DATE,
ADD COLUMN     "eventType" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "severity" TEXT NOT NULL DEFAULT '';

