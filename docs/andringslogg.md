# Ändringsloggen

Varje ändring i appen loggas: vem som gjorde den, när, och hur det såg ut före och efter. Loggen kan inte
ändras eller tas bort. Sidan *Ändringslogg* (`/log`, från *Inställningar*) visar den för den ansvariga
och för läsaren. Upplägget kommer från qms-appen och finns här från första steget, på alla tabeller.

## Hur det fungerar

- **Databasen skriver loggen själv.** Varje tabell med företagets uppgifter (företaget, enheten,
  inloggningen, användaren, inbjudan och åtgärden) har en trigger som skriver en rad i `AuditLog` vid
  varje tillägg, ändring och borttagning. Det gäller också ändringar som görs direkt i databasen, utanför
  appen.
- **Ingen ändring utan namn.** Appen gör alla ändringar i `audited(...)` (`src/core/audit.ts`), som talar
  om för databasen vem som ändrar. Saknas det stoppar databasen ändringen.
- **Loggen är låst.** Databasen vägrar ändra, ta bort eller tömma rader i loggen. Ett riktigt företag och
  dess enheter kan därför inte tas bort. Två undantag: demoföretaget, vars logg försvinner när demon
  återställs, och ett avslutat företag som ägaren tar bort med alla uppgifter (docs/kunder.md). Då pekar
  appen ut företaget i samma ändring, och bara det företagets rader släpps igenom.
- **Kedja av fingeravtryck.** Varje rad har ett löpnummer och ett fingeravtryck (SHA-256) av raden och av
  raden före, en kedja per företag. Knappen *Kontrollera loggen* räknar om hela kedjan. Ändras eller tas en
  rad bort i efterhand syns det från den raden.
- **Lösenord och länkar loggas aldrig**, bara att lösenordet ändrades. Det gäller inbjudningar, länken
  till den som åtgärdar ett ärende och läslänkar: nyckeln tas bort ur raden innan den skrivs, även som
  hash. En ny tabell med en nyckel läggs till i databasens funktion (`qms_audit`), annars loggas den.
- **När en läslänk öppnas** är det en ändring (antalet gånger räknas upp), och står i loggen med namnet
  länken är till (docs/grunden.md).
- **Inloggningar** är inte ändringar av uppgifter och loggas inte här.
- **Mätvärdena i Loggar** är själva en logg: ett nytt värde skrivs inte en gång till här. Tas ett värde
  bort, eller ändras, står det i loggen (triggern på `LogReading` gäller bara ändring och borttagning,
  docs/loggar.md).

## Vad man ser

- En enhet ser sina egna rader och de som gäller hela företaget (företaget självt och inloggningarna,
  märkta *Hela företaget*), aldrig en annan enhets.
- Varje rad är en mening (*Bockade av åtgärden "…"*) och fälten som ändrades, från → till. Meningarna
  skrivs på företagets språk av `src/core/audit-text.ts`.
- Det som skript gör står med namnet *Uppsättning*, och demons egna rader med *Demo*.

## Gränsen för skyddet

Skyddet stoppar alla ändringar via appen och via vanliga databaskonton. Den som äger själva databasen (hos
Neon) kan i teorin stänga av triggers. Ändras då loggen i efterhand visar kontrollen det. För att också
kunna visa att inget har ändrats vid sidan av loggen: skriv ner det senaste fingeravtrycket (visas efter
*Kontrollera loggen*) vid till exempel varje ledningens genomgång, och låt Neon spara historiken.

## För utvecklare

- Alla ändringar görs med `asUser(user, async (db) => { ... })` i sidornas åtgärder, eller
  `audited(actor, ...)` i skript, och med `db` i stället för `prisma`. Läsningar kan använda `prisma`.
- En ny tabell med företagets data behöver triggern `audit` (i sin migrering), en rad i `AUDITED_MODELS`
  (`src/core/scoped-models.ts`) och en mening i `title()` i `src/core/audit-text.ts`. Ett test jämför
  listan med triggarna i databasen.
- Triggern hittar företaget via `companyId` eller `unitId` på raden. En tabell utan något av dem behöver
  en egen gren i funktionen `qms_audit`.
- En migrering som ändrar data måste först sätta `SELECT set_config('qms.actor_name', 'Migrering <namn>', true);`.
- Testerna: `src/core/__tests__/audit.db.test.ts` (låsningen och kontrollen), `audit-text.test.ts`
  (meningarna) och `e2e/log.spec.ts`.
