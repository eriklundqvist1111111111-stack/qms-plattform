-- Steg 8c: utrustning med service och kalibrering som återkommer.
-- CreateTable
CREATE TABLE "Equipment" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "tag" TEXT NOT NULL DEFAULT '',
    "placeId" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "ownerId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentCheck" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "equipmentId" TEXT NOT NULL,
    "equipmentName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "months" INTEGER NOT NULL,
    "blocks" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EquipmentCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentRecord" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "checkId" TEXT NOT NULL,
    "equipmentName" TEXT NOT NULL,
    "checkName" TEXT NOT NULL,
    "doneAt" DATE NOT NULL,
    "result" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "nextAt" DATE,
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Equipment_unitId_active_idx" ON "Equipment"("unitId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_unitId_name_tag_key" ON "Equipment"("unitId", "name", "tag");

-- CreateIndex
CREATE INDEX "EquipmentCheck_unitId_equipmentId_idx" ON "EquipmentCheck"("unitId", "equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentRecord_unitId_checkId_idx" ON "EquipmentRecord"("unitId", "checkId");

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentCheck" ADD CONSTRAINT "EquipmentCheck_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentCheck" ADD CONSTRAINT "EquipmentCheck_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentRecord" ADD CONSTRAINT "EquipmentRecord_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentRecord" ADD CONSTRAINT "EquipmentRecord_checkId_fkey" FOREIGN KEY ("checkId") REFERENCES "EquipmentCheck"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentRecord" ADD CONSTRAINT "EquipmentRecord_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Equipment" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "EquipmentCheck" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "EquipmentRecord" FOR EACH ROW EXECUTE FUNCTION qms_audit();
