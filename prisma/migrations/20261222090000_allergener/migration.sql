-- Modulen Allergener (docs/allergener.md): rätterna, och enhetens lista med gästernas kod och kontrollen.
-- CreateTable
CREATE TABLE "Dish" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "heading" TEXT NOT NULL DEFAULT '',
    "allergens" TEXT[],
    "guestNote" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dish_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllergenList" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "code" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "reviewedByName" TEXT NOT NULL DEFAULT '',
    "changedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AllergenList_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Dish_unitId_idx" ON "Dish"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "AllergenList_unitId_key" ON "AllergenList"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "AllergenList_code_key" ON "AllergenList"("code");

-- AddForeignKey
ALTER TABLE "Dish" ADD CONSTRAINT "Dish_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllergenList" ADD CONSTRAINT "AllergenList_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllergenList" ADD CONSTRAINT "AllergenList_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ändringsloggen (docs/andringslogg.md).
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Dish" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "AllergenList" FOR EACH ROW EXECUTE FUNCTION qms_audit();
