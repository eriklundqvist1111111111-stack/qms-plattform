-- Steg 9a: företagets egna bedömningar av kraven i en kravlista.
-- CreateTable
CREATE TABLE "RequirementJudgement" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "listKey" TEXT NOT NULL,
    "reqKey" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "judgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "judgedById" TEXT,
    "judgedByName" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "RequirementJudgement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RequirementJudgement_unitId_listKey_reqKey_key" ON "RequirementJudgement"("unitId", "listKey", "reqKey");

-- AddForeignKey
ALTER TABLE "RequirementJudgement" ADD CONSTRAINT "RequirementJudgement_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementJudgement" ADD CONSTRAINT "RequirementJudgement_judgedById_fkey" FOREIGN KEY ("judgedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "RequirementJudgement" FOR EACH ROW EXECUTE FUNCTION qms_audit();
