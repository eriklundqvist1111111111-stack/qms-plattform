-- Modulen Dokument och rutiner (docs/dokument.md): områden, typer, dokument och versioner, och
-- varningstiden på enheten.
-- AlterTable
ALTER TABLE "Unit" ADD COLUMN     "warnDays" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE "DocumentArea" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentArea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentType" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "typeId" TEXT NOT NULL,
    "ownerId" TEXT,
    "location" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentVersion" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "documentId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "signedAt" DATE NOT NULL,
    "validMonths" INTEGER NOT NULL,
    "reviewAt" DATE NOT NULL,
    "obsoleteAt" DATE,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentArea_unitId_name_key" ON "DocumentArea"("unitId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentType_unitId_name_key" ON "DocumentType"("unitId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Document_unitId_code_key" ON "Document"("unitId", "code");

-- CreateIndex
CREATE INDEX "DocumentVersion_unitId_obsoleteAt_reviewAt_idx" ON "DocumentVersion"("unitId", "obsoleteAt", "reviewAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVersion_documentId_version_key" ON "DocumentVersion"("documentId", "version");

-- AddForeignKey
ALTER TABLE "DocumentArea" ADD CONSTRAINT "DocumentArea_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentType" ADD CONSTRAINT "DocumentType_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "DocumentArea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "DocumentType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Ändringsloggen (docs/andringslogg.md): de nya tabellerna loggas som alla andra, och raderna får med sig
-- namn som gör dem begripliga även när det de pekar på har tagits bort.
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


CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DocumentArea" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DocumentType" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Document" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "DocumentVersion" FOR EACH ROW EXECUTE FUNCTION qms_audit();
