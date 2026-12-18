-- CreateTable
CREATE TABLE "StoredFile" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT,
    "uploadedById" TEXT,
    "uploadedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "deletedByName" TEXT,
    "purgedAt" TIMESTAMP(3),

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_key_key" ON "StoredFile"("key");

-- CreateIndex
CREATE INDEX "StoredFile_unitId_idx" ON "StoredFile"("unitId");

-- CreateIndex
CREATE INDEX "StoredFile_deletedAt_purgedAt_idx" ON "StoredFile"("deletedAt", "purgedAt");

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Filerna som redan finns får en rad i registret. Kontrollsumman räknas första gången filerna kontrolleras.
INSERT INTO "StoredFile" ("id", "unitId", "key", "kind", "name", "type", "size", "uploadedById", "uploadedByName", "createdAt")
SELECT 'sf' || "id", "unitId", "pathname", 'dokument', "name", "type", "size", "uploadedById", "uploadedByName", "createdAt" FROM "DocumentFile";
INSERT INTO "StoredFile" ("id", "unitId", "key", "kind", "name", "type", "size", "uploadedById", "uploadedByName", "createdAt")
SELECT 'sf' || "id", "unitId", "pathname", 'utrustning', "name", "type", "size", "uploadedById", "uploadedByName", "createdAt" FROM "EquipmentFile";

-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "StoredFile" FOR EACH ROW EXECUTE FUNCTION qms_audit();
