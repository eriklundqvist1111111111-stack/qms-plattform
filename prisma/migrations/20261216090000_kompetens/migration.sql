-- Steg 8a: kompetensregistret: personalen, kompetenserna och tillfällena. Alla tre loggas i ändringsloggen.

-- CreateTable
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "userId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "introDone" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "introDoneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "validMonths" INTEGER,
    "forAll" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffSkill" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "staffId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "staffName" TEXT NOT NULL,
    "skillName" TEXT NOT NULL,
    "takenAt" DATE NOT NULL,
    "expiresAt" DATE,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffSkill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Staff_unitId_name_key" ON "Staff"("unitId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Skill_unitId_name_key" ON "Skill"("unitId", "name");

-- CreateIndex
CREATE INDEX "StaffSkill_unitId_staffId_idx" ON "StaffSkill"("unitId", "staffId");

-- CreateIndex
CREATE INDEX "StaffSkill_unitId_expiresAt_idx" ON "StaffSkill"("unitId", "expiresAt");

-- AddForeignKey
ALTER TABLE "Staff" ADD CONSTRAINT "Staff_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Staff" ADD CONSTRAINT "Staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffSkill" ADD CONSTRAINT "StaffSkill_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffSkill" ADD CONSTRAINT "StaffSkill_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffSkill" ADD CONSTRAINT "StaffSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ändringsloggen: samma funktion som för de andra tabellerna med en enhet.
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Staff" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Skill" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "StaffSkill" FOR EACH ROW EXECUTE FUNCTION qms_audit();
