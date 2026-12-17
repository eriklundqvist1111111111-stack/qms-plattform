-- CreateTable
CREATE TABLE "Change" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "why" TEXT NOT NULL DEFAULT '',
    "plannedAt" TIMESTAMP(3),
    "stage" TEXT NOT NULL DEFAULT 'proposed',
    "proposedById" TEXT,
    "proposedByName" TEXT NOT NULL DEFAULT '',
    "responsibleId" TEXT,
    "assessment" JSONB,
    "riskNote" TEXT NOT NULL DEFAULT '',
    "assessedByName" TEXT NOT NULL DEFAULT '',
    "assessedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedByName" TEXT NOT NULL DEFAULT '',
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "rejectReason" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChangeCounter" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "last" INTEGER NOT NULL,

    CONSTRAINT "ChangeCounter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Change_unitId_stage_idx" ON "Change"("unitId", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "Change_unitId_number_key" ON "Change"("unitId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "ChangeCounter_unitId_key" ON "ChangeCounter"("unitId");

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_proposedById_fkey" FOREIGN KEY ("proposedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeCounter" ADD CONSTRAINT "ChangeCounter_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md). Räkneverket loggas inte.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Change" FOR EACH ROW EXECUTE FUNCTION qms_audit();
