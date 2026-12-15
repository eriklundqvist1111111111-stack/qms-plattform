-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "supplierName" TEXT NOT NULL,
    "subjectKind" TEXT NOT NULL DEFAULT '',
    "subjectId" TEXT NOT NULL DEFAULT '',
    "what" TEXT NOT NULL DEFAULT '',
    "readings" JSONB NOT NULL DEFAULT '[]',
    "checks" JSONB NOT NULL DEFAULT '[]',
    "outcome" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "placeId" TEXT,
    "placeName" TEXT NOT NULL DEFAULT '',
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'app',
    "clientId" TEXT,
    "issueKind" TEXT NOT NULL DEFAULT '',
    "issueId" TEXT NOT NULL DEFAULT '',
    "issueLabel" TEXT NOT NULL DEFAULT '',
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryPlace" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "placeId" TEXT NOT NULL,
    "placeName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryPlace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Delivery_unitId_receivedAt_idx" ON "Delivery"("unitId", "receivedAt");

-- CreateIndex
CREATE INDEX "Delivery_unitId_subjectKind_subjectId_idx" ON "Delivery"("unitId", "subjectKind", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_unitId_clientId_key" ON "Delivery"("unitId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryPlace_unitId_placeId_key" ON "DeliveryPlace"("unitId", "placeId");

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryPlace" ADD CONSTRAINT "DeliveryPlace_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryPlace" ADD CONSTRAINT "DeliveryPlace_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Delivery" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DeliveryPlace" FOR EACH ROW EXECUTE FUNCTION qms_audit();
