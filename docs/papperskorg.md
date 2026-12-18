# Papperskorgen

Det som tas bort försvinner inte direkt. Ett ärende, ett dokument eller en åtgärd som tas bort läggs i
papperskorgen, ligger kvar där i **30 dagar** och kan återställas av en ansvarig. Sedan rensas det för gott.
(Bestämt av användaren den 18 december 2026, som en del av säkerhetschecklistan.)

## Vad som hamnar där

| Vad | Vad som följer med |
|---|---|
| Ett **ärende** (Avvikelser) | Bilderna, och åtgärderna som ärendet lade i handlingsplanen |
| Ett **dokument** | Alla versioner, filerna, kvittenserna och underskrifterna |
| En **åtgärd** som lagts in för hand i handlingsplanen | – |

Annat som tas bort (en bild, en fil på en version, en kvittens, ett utkast, en plats) tas bort direkt som förut.
En moduls åtgärder går inte att ta bort från handlingsplanen: de följer det de hör till.

## Så fungerar det för användaren

- Den som tar bort får veta att det läggs i papperskorgen.
- **Inställningar → Papperskorgen** (bara ansvariga) visar vad som ligger där, vem som tog bort det, när, och
  vilken dag det rensas. Knappen *Återställ* lägger tillbaka raden precis som den var.
- Så länge ett dokument ligger i papperskorgen är dess ID-nummer upptaget. Den som försöker lägga in ett nytt
  med samma nummer får veta att det kan ligga i papperskorgen.
- Det som ligger i papperskorgen syns ingen annanstans: inte i listor, sökningar, räkningar, påminnelser,
  revisionsmappen eller exporten, och adressen till ett borttaget ärende svarar att sidan inte finns.
- Ändringsloggen visar när något togs bort, återställdes och rensades.

## Så fungerar det i koden

- Tabellerna `Report`, `Document` och `Action` har `deletedAt` och `deletedByName`.
- **Spärren lägger själv till villkoret** (`src/core/trash.ts`, `scopeArgs` i `src/core/scope.ts`): allt som läser
  eller ändrar i de tabellerna får `deletedAt: null`, och tabellerna som hör till dem (bilder, versioner, filer,
  kvittenser, underskrifter, läsare) får villkoret genom sin koppling. Ingen sida behöver komma ihåg det, och
  en ny sida kan inte glömma det. Det gäller också läsningar utan enhet (`unscoped`), så att t.ex. länken till
  den som åtgärdar slutar gälla.
- Bara papperskorgen själv läser med `withTrash`: sidan, återställningen, rensningen, och de två ställen där
  det borttagna måste räknas (samma rapport från mobilen en gång till, och ID-nummer vid inläsning från Excel).
- En modul har sin del i kroken `trash` (`list`, `restore`, `purge`). Handlingsplanens egna åtgärder sköts av
  grunden (`src/core/trash-store.ts`). `trashFor`, `restoreFromTrash` och `purgeTrash` i
  `src/modules/hook-registry.ts` samlar ihop dem.
- **Rensningen** görs av morgonens körning (`/api/cron/daily`), för alla moduler, också de som är avstängda.
  Filerna till ett dokument ligger kvar i fillagringen så länge dokumentet går att återställa. Vid rensningen
  märks de som raderade i registret över filer (docs/fillagring.md): appen tar inte bort dem ur lagret.
- En ny tabell som ska ha papperskorg får `deletedAt` och `deletedByName`, läggs i `TRASH_MODELS` (och det som
  hör till den i `TRASH_PARENTS`), och modulen får kroken `trash`.

## Tester

- `src/core/__tests__/scope.test.ts`: villkoret läggs till, med och utan enhet.
- `src/core/__tests__/trash.db.test.ts`: ärende, dokument och åtgärd tas bort, syns inte, återställs och rensas,
  och ett annat företag kommer inte åt papperskorgen.
- `e2e/trash.spec.ts`: hela vägen i webbläsaren.

## Inte gjort

- Demoföretagen och avslutade företag rensas inte av morgonens körning: demon återställs vid varje bygge, och
  ett avslutat företag tas bort helt av ägaren.
- Papperskorgen visar bara det som hör till moduler som är på.
