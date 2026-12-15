-- Steg 8b: leverantörer med intyg och bedömningar, och det ett ärende gäller i en annan modul.
-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "subjectId" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "subjectKind" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "subjectName" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "supplies" TEXT NOT NULL DEFAULT '',
    "contact" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "critical" BOOLEAN NOT NULL DEFAULT false,
    "ownerId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierCert" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "supplierId" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "expiresAt" DATE,
    "location" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierCert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierReview" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "supplierId" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "reviewedAt" DATE NOT NULL,
    "verdict" TEXT NOT NULL,
    "checks" TEXT[],
    "comment" TEXT NOT NULL DEFAULT '',
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Supplier_unitId_active_idx" ON "Supplier"("unitId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_unitId_name_key" ON "Supplier"("unitId", "name");

-- CreateIndex
CREATE INDEX "SupplierCert_unitId_supplierId_idx" ON "SupplierCert"("unitId", "supplierId");

-- CreateIndex
CREATE INDEX "SupplierReview_unitId_supplierId_idx" ON "SupplierReview"("unitId", "supplierId");

-- CreateIndex
CREATE INDEX "Report_unitId_subjectKind_subjectId_idx" ON "Report"("unitId", "subjectKind", "subjectId");

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierCert" ADD CONSTRAINT "SupplierCert_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierCert" ADD CONSTRAINT "SupplierCert_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReview" ADD CONSTRAINT "SupplierReview_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReview" ADD CONSTRAINT "SupplierReview_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReview" ADD CONSTRAINT "SupplierReview_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Supplier" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "SupplierCert" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "SupplierReview" FOR EACH ROW EXECUTE FUNCTION qms_audit();
