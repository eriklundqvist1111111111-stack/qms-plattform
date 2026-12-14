-- CreateEnum
CREATE TYPE "Language" AS ENUM ('SV', 'EN');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'STAFF', 'SAFETY_REP', 'READER');

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "language" "Language" NOT NULL DEFAULT 'SV',
    "modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Unit" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "accountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STAFF',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginFailure" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginFailure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Action" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL,
    "why" TEXT,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "sourceKey" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 2,
    "responsibleId" TEXT,
    "dueDate" TIMESTAMP(3),
    "doneAt" TIMESTAMP(3),
    "doneComment" TEXT,
    "doneById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Action_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "unitId" TEXT,
    "seq" INTEGER NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "actorEmail" TEXT,
    "tableName" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "rowId" TEXT NOT NULL,
    "oldData" JSONB,
    "newData" JSONB,
    "context" JSONB,
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "prevHash" TEXT NOT NULL,
    "hash" TEXT NOT NULL,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Unit_companyId_idx" ON "Unit"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_email_key" ON "Account"("email");

-- CreateIndex
CREATE INDEX "Account_companyId_idx" ON "Account"("companyId");

-- CreateIndex
CREATE INDEX "User_unitId_idx" ON "User"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "User_accountId_unitId_key" ON "User"("accountId", "unitId");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "LoginFailure_email_createdAt_idx" ON "LoginFailure"("email", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_userId_key" ON "Invitation"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "Invitation_unitId_idx" ON "Invitation"("unitId");

-- CreateIndex
CREATE INDEX "Action_unitId_doneAt_idx" ON "Action"("unitId", "doneAt");

-- CreateIndex
CREATE INDEX "Action_unitId_source_sourceKey_idx" ON "Action"("unitId", "source", "sourceKey");

-- CreateIndex
CREATE INDEX "AuditLog_companyId_unitId_seq_idx" ON "AuditLog"("companyId", "unitId", "seq");

-- CreateIndex
CREATE INDEX "AuditLog_companyId_tableName_rowId_idx" ON "AuditLog"("companyId", "tableName", "rowId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditLog_companyId_seq_key" ON "AuditLog"("companyId", "seq");

-- AddForeignKey
ALTER TABLE "Unit" ADD CONSTRAINT "Unit_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Action" ADD CONSTRAINT "Action_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Action" ADD CONSTRAINT "Action_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Action" ADD CONSTRAINT "Action_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================================
-- Ändringsloggen skrivs av databasen själv (docs/andringslogg.md). Varje tillägg, ändring och
-- borttagning i företagens tabeller sparas med vem, när, före och efter. Ingen ändring går igenom
-- utan att det står vem som gör den (inställningen qms.actor_name, som appen sätter i varje
-- ändring). Loggen kan inte ändras eller tas bort, och varje rad har ett fingeravtryck som bygger
-- på raden före. En kedja per företag.
-- ============================================================================================

-- Fingeravtrycket för en rad: SHA-256 av föregående fingeravtryck och radens innehåll.
CREATE FUNCTION qms_audit_hash(prev text, seq int, company text, unit text, at timestamp, actor_id text, actor_name text, actor_email text,
  tbl text, op text, row_id text, old_data jsonb, new_data jsonb, context jsonb) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT encode(sha256(convert_to(concat_ws('|', prev, seq::text, company, coalesce(unit, ''),
    (extract(epoch FROM at) * 1000000)::bigint::text, coalesce(actor_id, ''), actor_name, coalesce(actor_email, ''),
    tbl, op, row_id, coalesce(old_data::text, ''), coalesce(new_data::text, ''), coalesce(context::text, '')), 'UTF8')), 'hex')
$$;

CREATE FUNCTION qms_audit() RETURNS trigger LANGUAGE plpgsql AS $$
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

CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Company" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Unit" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Account" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "User" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Invitation" FOR EACH ROW EXECUTE FUNCTION qms_audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON "Action" FOR EACH ROW EXECUTE FUNCTION qms_audit();

-- En enhet i ett riktigt företag kan inte tas bort: det som hör till den skulle försvinna utan att loggas.
CREATE FUNCTION qms_unit_protect() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_demo boolean;
BEGIN
  SELECT "isDemo" INTO v_demo FROM "Company" WHERE id = OLD."companyId";
  IF FOUND AND NOT v_demo THEN
    RAISE EXCEPTION 'A unit cannot be deleted.';
  END IF;
  RETURN OLD;
END
$$;

CREATE TRIGGER protect BEFORE DELETE ON "Unit" FOR EACH ROW EXECUTE FUNCTION qms_unit_protect();

-- Loggen är låst: inga ändringar och inga borttagningar, utom demoföretagets rader när demon återställs.
CREATE FUNCTION qms_audit_protect() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.demo THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'The change log cannot be changed or deleted.';
END
$$;

CREATE FUNCTION qms_audit_no_truncate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The change log cannot be emptied.';
END
$$;

CREATE TRIGGER protect BEFORE UPDATE OR DELETE ON "AuditLog" FOR EACH ROW EXECUTE FUNCTION qms_audit_protect();
CREATE TRIGGER no_truncate BEFORE TRUNCATE ON "AuditLog" FOR EACH STATEMENT EXECUTE FUNCTION qms_audit_no_truncate();

-- Kontrollerar hela kedjan för ett företag: antal rader och det första löpnummer som inte stämmer (NULL = hel).
CREATE FUNCTION qms_audit_verify(company text) RETURNS TABLE (entries int, broken_seq int, last_hash text)
LANGUAGE sql STABLE AS $$
  WITH l AS (
    SELECT a.*, lag(hash) OVER (ORDER BY seq) AS real_prev, lag(seq) OVER (ORDER BY seq) AS prev_seq
    FROM "AuditLog" a WHERE "companyId" = company
  )
  SELECT
    (SELECT count(*)::int FROM l),
    (SELECT min(seq) FROM l WHERE "prevHash" <> coalesce(real_prev, '') OR seq <> coalesce(prev_seq, 0) + 1
       OR hash <> qms_audit_hash("prevHash", seq, "companyId", "unitId", at, "actorId", "actorName", "actorEmail", "tableName", operation, "rowId", "oldData", "newData", context)),
    (SELECT hash FROM l ORDER BY seq DESC LIMIT 1)
$$;
