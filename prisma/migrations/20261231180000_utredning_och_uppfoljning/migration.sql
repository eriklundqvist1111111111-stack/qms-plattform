-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "causeCategory" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "followUpAt" DATE,
ADD COLUMN     "followUpNote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "followUpTries" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "whys" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "ReportSettings" ADD COLUMN     "followUpDays" INTEGER NOT NULL DEFAULT 14;

