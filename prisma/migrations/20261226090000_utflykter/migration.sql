-- CreateTable
CREATE TABLE "ExcursionSite" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "hazards" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "measures" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExcursionSite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Excursion" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "siteId" TEXT,
    "siteName" TEXT NOT NULL,
    "children" INTEGER NOT NULL,
    "adults" INTEGER NOT NULL,
    "checks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "leaderId" TEXT,
    "leaderName" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'app',
    "phoneKeyHash" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "returnedAt" TIMESTAMP(3),
    "returnedChildren" INTEGER,
    "note" TEXT NOT NULL DEFAULT '',
    "returnedByName" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Excursion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExcursionSetup" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "checks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExcursionSetup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExcursionSite_unitId_idx" ON "ExcursionSite"("unitId");

-- CreateIndex
CREATE INDEX "Excursion_unitId_startedAt_idx" ON "Excursion"("unitId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Excursion_unitId_phoneKeyHash_key" ON "Excursion"("unitId", "phoneKeyHash");

-- CreateIndex
CREATE UNIQUE INDEX "ExcursionSetup_unitId_key" ON "ExcursionSetup"("unitId");

-- AddForeignKey
ALTER TABLE "ExcursionSite" ADD CONSTRAINT "ExcursionSite_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Excursion" ADD CONSTRAINT "Excursion_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Excursion" ADD CONSTRAINT "Excursion_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "ExcursionSite"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Excursion" ADD CONSTRAINT "Excursion_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExcursionSetup" ADD CONSTRAINT "ExcursionSetup_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "ExcursionSite" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Excursion" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "ExcursionSetup" FOR EACH ROW EXECUTE FUNCTION qms_audit();
