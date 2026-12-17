-- AlterTable
ALTER TABLE "Change" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "closedByName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "doneAt" TIMESTAMP(3),
ADD COLUMN     "doneByName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "followUpAt" TIMESTAMP(3),
ADD COLUMN     "followUpNote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "followUpOk" BOOLEAN;

