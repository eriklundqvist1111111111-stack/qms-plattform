-- Steg 7c: brandskyddet och utrymningsövningarna, och om en avvikelse är anmäld till Arbetsmiljöverket.
-- De nya tabellerna loggas i ändringsloggen. Avvikelserna loggas redan.

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "avReference" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "avReportedAt" DATE,
ADD COLUMN     "serious" BOOLEAN;

-- CreateTable
CREATE TABLE "FireInfo" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "owner" TEXT NOT NULL DEFAULT '',
    "ownerNote" TEXT NOT NULL DEFAULT '',
    "landlord" TEXT NOT NULL DEFAULT '',
    "leadName" TEXT NOT NULL DEFAULT '',
    "equipment" TEXT NOT NULL DEFAULT '',
    "assembly" TEXT NOT NULL DEFAULT '',
    "rules" TEXT NOT NULL DEFAULT '',
    "trainingAt" DATE,
    "trainingNote" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FireInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FireDrill" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "heldAt" DATE NOT NULL,
    "people" INTEGER NOT NULL,
    "seconds" INTEGER,
    "scenario" TEXT NOT NULL DEFAULT '',
    "checks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "wentWell" TEXT NOT NULL DEFAULT '',
    "improve" TEXT NOT NULL DEFAULT '',
    "nextAt" DATE NOT NULL,
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FireDrill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FireInfo_unitId_key" ON "FireInfo"("unitId");

-- CreateIndex
CREATE INDEX "FireDrill_unitId_heldAt_idx" ON "FireDrill"("unitId", "heldAt");

-- AddForeignKey
ALTER TABLE "FireInfo" ADD CONSTRAINT "FireInfo_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FireDrill" ADD CONSTRAINT "FireDrill_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FireDrill" ADD CONSTRAINT "FireDrill_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "FireInfo" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "FireDrill" FOR EACH ROW EXECUTE FUNCTION qms_audit();
