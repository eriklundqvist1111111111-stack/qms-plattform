-- Platser med QR-kod och ärenden (avvikelser och rapporter), med bilder. Platser och ärenden loggas i
-- ändringsloggen; bilderna gör det inte.

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('NEW', 'ONGOING', 'VERIFY', 'DONE');

-- CreateTable
CREATE TABLE "Place" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Place_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "number" INTEGER NOT NULL,
    "clientId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'app',
    "placeId" TEXT,
    "placeName" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL,
    "reporterName" TEXT NOT NULL DEFAULT '',
    "status" "ReportStatus" NOT NULL DEFAULT 'NEW',
    "responsibleId" TEXT,
    "cause" TEXT NOT NULL DEFAULT '',
    "fix" TEXT NOT NULL DEFAULT '',
    "fixedById" TEXT,
    "fixedAt" TIMESTAMP(3),
    "verifyNote" TEXT NOT NULL DEFAULT '',
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportPhoto" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "reportId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Place_code_key" ON "Place"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Place_unitId_name_key" ON "Place"("unitId", "name");

-- CreateIndex
CREATE INDEX "Report_unitId_status_idx" ON "Report"("unitId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Report_unitId_number_key" ON "Report"("unitId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Report_unitId_clientId_key" ON "Report"("unitId", "clientId");

-- CreateIndex
CREATE INDEX "ReportPhoto_reportId_idx" ON "ReportPhoto"("reportId");

-- AddForeignKey
ALTER TABLE "Place" ADD CONSTRAINT "Place_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_fixedById_fkey" FOREIGN KEY ("fixedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportPhoto" ADD CONSTRAINT "ReportPhoto_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportPhoto" ADD CONSTRAINT "ReportPhoto_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ändringsloggen: samma funktion som förut, med namnen för ärenden (ansvarig, den som åtgärdade och den som stängde).
CREATE OR REPLACE FUNCTION qms_audit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  old_j jsonb;
  new_j jsonb;
  rec jsonb;
  v_company text;
  v_unit text;
  v_demo boolean;
  v_row text;
  v_actor_id text := nullif(current_setting('qms.actor_id', true), '');
  v_actor_name text := nullif(current_setting('qms.actor_name', true), '');
  v_actor_email text := nullif(current_setting('qms.actor_email', true), '');
  v_at timestamp(3) := now();
  v_ctx jsonb;
  v_seq int;
  v_prev text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN old_j := to_jsonb(OLD); END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN new_j := to_jsonb(NEW); END IF;
  rec := coalesce(new_j, old_j);
  v_row := rec->>'id';
  -- Företaget och enheten raden hör till. Tabeller med unitId hör till enhetens företag.
  IF TG_TABLE_NAME = 'Company' THEN
    v_company := v_row;
  ELSIF rec ? 'companyId' THEN
    v_company := rec->>'companyId';
    IF TG_TABLE_NAME = 'Unit' THEN v_unit := v_row; END IF;
  ELSE
    v_unit := rec->>'unitId';
    SELECT "companyId" INTO v_company FROM "Unit" WHERE id = v_unit;
  END IF;
  SELECT "isDemo" INTO v_demo FROM "Company" WHERE id = v_company;
  -- Företaget håller på att tas bort. Det går bara för demon: ett riktigt företags logg kan inte tas bort.
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF TG_OP = 'UPDATE' AND old_j = new_j THEN RETURN NULL; END IF;
  IF v_actor_name IS NULL THEN
    RAISE EXCEPTION 'Every change must say who makes it (qms.actor_name is missing), so that it is logged.';
  END IF;

  -- Hemligheter loggas aldrig, bara att lösenordet ändrades.
  IF TG_TABLE_NAME = 'Account' THEN
    IF TG_OP = 'UPDATE' AND old_j->>'passwordHash' IS DISTINCT FROM new_j->>'passwordHash' THEN
      new_j := new_j || '{"password": "changed"}'::jsonb;
    END IF;
    old_j := old_j - 'passwordHash';
    new_j := new_j - 'passwordHash';
  ELSIF TG_TABLE_NAME = 'Invitation' THEN
    old_j := old_j - 'tokenHash';
    new_j := new_j - 'tokenHash';
  END IF;

  -- Namn som gör raden begriplig även när det den pekar på har tagits bort.
  IF TG_TABLE_NAME = 'User' THEN
    v_ctx := (SELECT jsonb_build_object('email', email) FROM "Account" WHERE id = rec->>'accountId');
  ELSIF TG_TABLE_NAME = 'Invitation' THEN
    v_ctx := (SELECT jsonb_build_object('user', u.name, 'email', a.email) FROM "User" u JOIN "Account" a ON a.id = u."accountId" WHERE u.id = rec->>'userId');
  ELSIF TG_TABLE_NAME = 'Action' THEN
    v_ctx := jsonb_build_object(
      'responsible', (SELECT name FROM "User" WHERE id = rec->>'responsibleId'),
      'doneBy', (SELECT name FROM "User" WHERE id = rec->>'doneById'));
    IF TG_OP = 'UPDATE' THEN
      v_ctx := v_ctx || jsonb_build_object('oldResponsible', (SELECT name FROM "User" WHERE id = old_j->>'responsibleId'));
    END IF;
  ELSIF TG_TABLE_NAME = 'Document' THEN
    v_ctx := jsonb_build_object(
      'area', (SELECT name FROM "DocumentArea" WHERE id = rec->>'areaId'),
      'type', (SELECT name FROM "DocumentType" WHERE id = rec->>'typeId'),
      'owner', (SELECT name FROM "User" WHERE id = rec->>'ownerId'));
    IF TG_OP = 'UPDATE' THEN
      v_ctx := v_ctx || jsonb_build_object(
        'oldArea', (SELECT name FROM "DocumentArea" WHERE id = old_j->>'areaId'),
        'oldType', (SELECT name FROM "DocumentType" WHERE id = old_j->>'typeId'),
        'oldOwner', (SELECT name FROM "User" WHERE id = old_j->>'ownerId'));
    END IF;
  ELSIF TG_TABLE_NAME = 'DocumentVersion' THEN
    v_ctx := (SELECT jsonb_build_object('documentCode', code, 'documentTitle', title) FROM "Document" WHERE id = rec->>'documentId');
  ELSIF TG_TABLE_NAME = 'Activity' THEN
    v_ctx := jsonb_build_object('owner', (SELECT name FROM "User" WHERE id = rec->>'ownerId'));
    IF TG_OP = 'UPDATE' THEN
      v_ctx := v_ctx || jsonb_build_object('oldOwner', (SELECT name FROM "User" WHERE id = old_j->>'ownerId'));
    END IF;
  ELSIF TG_TABLE_NAME = 'Report' THEN
    v_ctx := jsonb_build_object(
      'responsible', (SELECT name FROM "User" WHERE id = rec->>'responsibleId'),
      'fixedBy', (SELECT name FROM "User" WHERE id = rec->>'fixedById'),
      'closedBy', (SELECT name FROM "User" WHERE id = rec->>'closedById'));
    IF TG_OP = 'UPDATE' THEN
      v_ctx := v_ctx || jsonb_build_object('oldResponsible', (SELECT name FROM "User" WHERE id = old_j->>'responsibleId'));
    END IF;
  ELSIF TG_TABLE_NAME = 'ActivityCompletion' THEN
    v_ctx := jsonb_build_object(
      'activity', (SELECT name FROM "Activity" WHERE id = rec->>'activityId'),
      'user', (SELECT name FROM "User" WHERE id = rec->>'userId'));
  END IF;

  -- En rad i taget per företag, så att löpnumret och kedjan aldrig krockar.
  PERFORM pg_advisory_xact_lock(hashtext('qms_audit:' || v_company));
  SELECT seq, hash INTO v_seq, v_prev FROM "AuditLog" WHERE "companyId" = v_company ORDER BY seq DESC LIMIT 1;
  v_seq := coalesce(v_seq, 0) + 1;
  v_prev := coalesce(v_prev, '');
  INSERT INTO "AuditLog" (id, "companyId", "unitId", seq, at, "actorId", "actorName", "actorEmail", "tableName", operation, "rowId",
    "oldData", "newData", context, demo, "prevHash", hash)
  VALUES (gen_random_uuid()::text, v_company, v_unit, v_seq, v_at, v_actor_id, v_actor_name, v_actor_email, TG_TABLE_NAME, TG_OP, v_row,
    old_j, new_j, v_ctx, v_demo, v_prev,
    qms_audit_hash(v_prev, v_seq, v_company, v_unit, v_at, v_actor_id, v_actor_name, v_actor_email, TG_TABLE_NAME, TG_OP, v_row, old_j, new_j, v_ctx));
  RETURN NULL;
END
$$;

CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Place" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Report" FOR EACH ROW EXECUTE FUNCTION qms_audit();
