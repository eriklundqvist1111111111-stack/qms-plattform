-- AlterTable
ALTER TABLE "Equipment" ADD COLUMN     "maker" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "model" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "serial" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "EquipmentCheck" ADD COLUMN     "every" TEXT NOT NULL DEFAULT 'month';

-- CreateTable
CREATE TABLE "EquipmentFile" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "recordId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "pathname" TEXT NOT NULL,
    "uploadedById" TEXT,
    "uploadedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentFile_recordId_key" ON "EquipmentFile"("recordId");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentFile_pathname_key" ON "EquipmentFile"("pathname");

-- CreateIndex
CREATE INDEX "EquipmentFile_unitId_idx" ON "EquipmentFile"("unitId");

-- AddForeignKey
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "EquipmentRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "EquipmentFile" FOR EACH ROW EXECUTE FUNCTION qms_audit();
