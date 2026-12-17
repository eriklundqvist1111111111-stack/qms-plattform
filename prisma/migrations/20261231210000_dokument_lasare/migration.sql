-- CreateTable
CREATE TABLE "DocumentReader" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "documentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentReader_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentReader_unitId_documentId_idx" ON "DocumentReader"("unitId", "documentId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentReader_documentId_userId_key" ON "DocumentReader"("documentId", "userId");

-- AddForeignKey
ALTER TABLE "DocumentReader" ADD CONSTRAINT "DocumentReader_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReader" ADD CONSTRAINT "DocumentReader_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReader" ADD CONSTRAINT "DocumentReader_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DocumentReader" FOR EACH ROW EXECUTE FUNCTION qms_audit();
