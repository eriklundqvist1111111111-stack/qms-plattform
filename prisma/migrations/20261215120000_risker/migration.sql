-- Steg 7a: riskbedömningen. Raderna och genomgångarna loggas i ändringsloggen.

-- CreateEnum
CREATE TYPE "RiskAnswer" AS ENUM ('YES', 'NO', 'NA');

-- CreateTable
CREATE TABLE "Risk" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "questionKey" TEXT,
    "title" TEXT,
    "answer" "RiskAnswer" NOT NULL,
    "probability" INTEGER,
    "consequence" INTEGER,
    "note" TEXT NOT NULL DEFAULT '',
    "answeredById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Risk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskReview" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "high" INTEGER NOT NULL DEFAULT 0,
    "medium" INTEGER NOT NULL DEFAULT 0,
    "low" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RiskReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Risk_unitId_answer_idx" ON "Risk"("unitId", "answer");

-- CreateIndex
CREATE UNIQUE INDEX "Risk_unitId_questionKey_key" ON "Risk"("unitId", "questionKey");

-- CreateIndex
CREATE INDEX "RiskReview_unitId_doneAt_idx" ON "RiskReview"("unitId", "doneAt");

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_answeredById_fkey" FOREIGN KEY ("answeredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskReview" ADD CONSTRAINT "RiskReview_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskReview" ADD CONSTRAINT "RiskReview_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Risk" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "RiskReview" FOR EACH ROW EXECUTE FUNCTION qms_audit();
