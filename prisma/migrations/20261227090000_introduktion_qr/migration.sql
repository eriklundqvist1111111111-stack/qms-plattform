-- CreateTable
CREATE TABLE "CompetenceSetup" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "introQr" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompetenceSetup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntroRun" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "points" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "placeName" TEXT NOT NULL DEFAULT '',
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntroRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompetenceSetup_unitId_key" ON "CompetenceSetup"("unitId");

-- CreateIndex
CREATE INDEX "IntroRun_unitId_doneAt_idx" ON "IntroRun"("unitId", "doneAt");

-- AddForeignKey
ALTER TABLE "CompetenceSetup" ADD CONSTRAINT "CompetenceSetup_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntroRun" ADD CONSTRAINT "IntroRun_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "CompetenceSetup" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "IntroRun" FOR EACH ROW EXECUTE FUNCTION qms_audit();
