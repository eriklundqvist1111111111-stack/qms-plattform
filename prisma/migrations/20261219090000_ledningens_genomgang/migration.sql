-- Ledningens genomgång (docs/revision.md): protokollet som det blev. Raden ändras aldrig.
-- CreateTable
CREATE TABLE "ManagementReview" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "heldAt" TIMESTAMP(3) NOT NULL,
    "attendees" TEXT NOT NULL DEFAULT '',
    "conclusion" TEXT NOT NULL DEFAULT '',
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "points" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManagementReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ManagementReview_unitId_heldAt_idx" ON "ManagementReview"("unitId", "heldAt");

-- AddForeignKey
ALTER TABLE "ManagementReview" ADD CONSTRAINT "ManagementReview_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagementReview" ADD CONSTRAINT "ManagementReview_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "ManagementReview" FOR EACH ROW EXECUTE FUNCTION qms_audit();
