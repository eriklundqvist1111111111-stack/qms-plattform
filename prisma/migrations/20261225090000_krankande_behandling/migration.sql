-- CreateTable
CREATE TABLE "AbuseCase" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "number" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "serious" BOOLEAN NOT NULL DEFAULT false,
    "byStaff" BOOLEAN NOT NULL DEFAULT false,
    "placeId" TEXT,
    "placeName" TEXT NOT NULL DEFAULT '',
    "reporterId" TEXT,
    "reporterName" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'app',
    "clientId" TEXT,
    "dueFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handled" TEXT NOT NULL DEFAULT '',
    "principalAt" TIMESTAMP(3),
    "investigation" TEXT NOT NULL DEFAULT '',
    "found" TEXT NOT NULL DEFAULT '',
    "measures" TEXT NOT NULL DEFAULT '',
    "investigatedAt" TIMESTAMP(3),
    "followUp" TEXT NOT NULL DEFAULT '',
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "closedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AbuseCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbuseCounter" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AbuseCounter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbusePlan" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "content" JSONB NOT NULL DEFAULT '{}',
    "doneParts" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "adoptedAt" TIMESTAMP(3),
    "adoptedById" TEXT,
    "adoptedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AbusePlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AbuseCase_unitId_closedAt_idx" ON "AbuseCase"("unitId", "closedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AbuseCase_unitId_number_key" ON "AbuseCase"("unitId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "AbuseCase_unitId_clientId_key" ON "AbuseCase"("unitId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "AbuseCounter_unitId_key" ON "AbuseCounter"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "AbusePlan_unitId_key" ON "AbusePlan"("unitId");

-- AddForeignKey
ALTER TABLE "AbuseCase" ADD CONSTRAINT "AbuseCase_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseCase" ADD CONSTRAINT "AbuseCase_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseCase" ADD CONSTRAINT "AbuseCase_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseCase" ADD CONSTRAINT "AbuseCase_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseCounter" ADD CONSTRAINT "AbuseCounter_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbusePlan" ADD CONSTRAINT "AbusePlan_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbusePlan" ADD CONSTRAINT "AbusePlan_adoptedById_fkey" FOREIGN KEY ("adoptedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md). Räkneverket loggas inte, som för avvikelserna.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "AbuseCase" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "AbusePlan" FOR EACH ROW EXECUTE FUNCTION qms_audit();
