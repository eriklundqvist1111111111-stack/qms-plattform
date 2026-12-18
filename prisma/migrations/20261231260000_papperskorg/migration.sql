-- AlterTable
ALTER TABLE "Action" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedByName" TEXT;

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedByName" TEXT;

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedByName" TEXT;

