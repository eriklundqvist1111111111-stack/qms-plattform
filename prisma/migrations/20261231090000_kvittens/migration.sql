-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "mustRead" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "DocumentAck" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "versionId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "how" TEXT NOT NULL DEFAULT 'app',
    "addedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentAck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentAck_unitId_versionId_idx" ON "DocumentAck"("unitId", "versionId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentAck_versionId_userId_key" ON "DocumentAck"("versionId", "userId");

-- AddForeignKey
ALTER TABLE "DocumentAck" ADD CONSTRAINT "DocumentAck_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentAck" ADD CONSTRAINT "DocumentAck_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "DocumentVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentAck" ADD CONSTRAINT "DocumentAck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DocumentAck" FOR EACH ROW EXECUTE FUNCTION qms_audit();
