-- AlterTable
ALTER TABLE "ReportPhoto" ADD COLUMN     "key" TEXT,
ADD COLUMN     "size" INTEGER,
ALTER COLUMN "data" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ReportPhoto_key_key" ON "ReportPhoto"("key");

