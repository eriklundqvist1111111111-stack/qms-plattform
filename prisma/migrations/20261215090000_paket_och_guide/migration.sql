-- Steg 6: företagets branschpaket och svaren i Kom igång-guiden. Svaren loggas i ändringsloggen.
-- Företag som redan finns får paketet Allmänt företag.

-- CreateEnum
CREATE TYPE "GuideValue" AS ENUM ('YES', 'NO', 'UNSURE');

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "pack" TEXT NOT NULL DEFAULT 'general';

-- CreateTable
CREATE TABLE "GuideAnswer" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "questionKey" TEXT NOT NULL,
    "value" "GuideValue" NOT NULL,
    "answeredById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuideAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GuideAnswer_unitId_questionKey_key" ON "GuideAnswer"("unitId", "questionKey");

-- AddForeignKey
ALTER TABLE "GuideAnswer" ADD CONSTRAINT "GuideAnswer_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideAnswer" ADD CONSTRAINT "GuideAnswer_answeredById_fkey" FOREIGN KEY ("answeredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "GuideAnswer" FOR EACH ROW EXECUTE FUNCTION qms_audit();
