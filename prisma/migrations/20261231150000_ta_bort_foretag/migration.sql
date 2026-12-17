-- CreateTable
CREATE TABLE "ErasedCompany" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "erasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "units" INTEGER NOT NULL,
    "people" INTEGER NOT NULL,

    CONSTRAINT "ErasedCompany_pkey" PRIMARY KEY ("id")
);


-- Loggen är låst: inga ändringar och inga borttagningar. Två undantag: demoföretagets rader när demon
-- återställs, och ett företag som ägaren tar bort med alla uppgifter (docs/kunder.md). Appen talar då om
-- vilket företag det gäller i samma transaktion (qms.erase_company), och kontrollerar först att det är avslutat.
CREATE OR REPLACE FUNCTION qms_audit_protect() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.demo THEN RETURN OLD; END IF;
  IF TG_OP = 'DELETE' AND OLD."companyId" = current_setting('qms.erase_company', true) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'The change log cannot be changed or deleted.';
END
$$;
