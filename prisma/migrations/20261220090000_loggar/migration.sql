-- Modulen Loggar (docs/loggar.md): mätpunkter med gränser, och mätvärdena.
-- CreateTable
CREATE TABLE "LogPoint" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT '',
    "measure" TEXT NOT NULL DEFAULT '',
    "min" DOUBLE PRECISION,
    "max" DOUBLE PRECISION,
    "every" TEXT NOT NULL DEFAULT 'daily',
    "placeId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogPoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogReading" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "pointId" TEXT NOT NULL,
    "pointName" TEXT NOT NULL DEFAULT '',
    "value" DOUBLE PRECISION NOT NULL,
    "measure" TEXT NOT NULL DEFAULT '',
    "min" DOUBLE PRECISION,
    "max" DOUBLE PRECISION,
    "ok" BOOLEAN NOT NULL,
    "handled" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "doneById" TEXT,
    "doneByName" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'app',
    "measuredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogReading_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LogPoint_unitId_active_idx" ON "LogPoint"("unitId", "active");

-- CreateIndex
CREATE INDEX "LogReading_unitId_pointId_measuredAt_idx" ON "LogReading"("unitId", "pointId", "measuredAt");

-- CreateIndex
CREATE INDEX "LogReading_unitId_measuredAt_idx" ON "LogReading"("unitId", "measuredAt");

-- AddForeignKey
ALTER TABLE "LogPoint" ADD CONSTRAINT "LogPoint_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogPoint" ADD CONSTRAINT "LogPoint_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogReading" ADD CONSTRAINT "LogReading_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogReading" ADD CONSTRAINT "LogReading_pointId_fkey" FOREIGN KEY ("pointId") REFERENCES "LogPoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogReading" ADD CONSTRAINT "LogReading_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md). Mätpunkterna loggas som allt annat.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "LogPoint" FOR EACH ROW EXECUTE FUNCTION qms_audit();
-- Mätvärdena är själva en logg och ändras aldrig: varje nytt värde skrivs inte en gång till i
-- ändringsloggen. Tas ett värde bort, eller ändras, står det där.
CREATE TRIGGER audit AFTER UPDATE OR DELETE ON "LogReading" FOR EACH ROW EXECUTE FUNCTION qms_audit();
