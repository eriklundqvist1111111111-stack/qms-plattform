-- CreateTable
CREATE TABLE "CrisisPlan" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "adoptedAt" TIMESTAMP(3),
    "adoptedById" TEXT,
    "adoptedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrisisPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrisisRoutine" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "key" TEXT NOT NULL,
    "steps" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrisisRoutine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrisisContact" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "label" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrisisContact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CrisisPlan_unitId_key" ON "CrisisPlan"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "CrisisRoutine_unitId_key_key" ON "CrisisRoutine"("unitId", "key");

-- CreateIndex
CREATE INDEX "CrisisContact_unitId_idx" ON "CrisisContact"("unitId");

-- AddForeignKey
ALTER TABLE "CrisisPlan" ADD CONSTRAINT "CrisisPlan_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrisisPlan" ADD CONSTRAINT "CrisisPlan_adoptedById_fkey" FOREIGN KEY ("adoptedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrisisRoutine" ADD CONSTRAINT "CrisisRoutine_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrisisContact" ADD CONSTRAINT "CrisisContact_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "CrisisPlan" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "CrisisRoutine" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "CrisisContact" FOR EACH ROW EXECUTE FUNCTION qms_audit();
