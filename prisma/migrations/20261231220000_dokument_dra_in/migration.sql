-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "external" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "issuer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "withdrawReason" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "withdrawnAt" TIMESTAMP(3),
ADD COLUMN     "withdrawnByName" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "DocumentSettings" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "keepYears" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DocumentSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentSettings_unitId_key" ON "DocumentSettings"("unitId");

-- AddForeignKey
ALTER TABLE "DocumentSettings" ADD CONSTRAINT "DocumentSettings_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DocumentSettings" FOR EACH ROW EXECUTE FUNCTION qms_audit();
