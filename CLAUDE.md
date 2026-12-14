# QMS-plattformen – arbetssätt för Claude

(Arbetsnamn.) Ett kvalitetssystem för små företag med 5–50 anställda, byggt i moduler. Samma app ska
passa företaget som bara vill ha ordning på sina dokument och företaget som vill ha hela paketet inför
en certifiering. Den samlar det bästa ur förskoleappen, kök-appen, qms-appen och avvikelse-appen i en
kodbas, i stället för en kopia per bransch.
Planen: docs/plan.md. Byggklossar, moduler och branschpaket: docs/moduler.md. Beslut: docs/beslut.md.
Skissen: https://claude.ai/artifact/DnQYbG7QbQvXhBonvGHgom

## Kärnprinciper

- **En app, många storlekar.** Bransch och storlek är inställningar. En ny bransch är ett nytt
  branschpaket med innehåll, aldrig en ny app eller en kopia av koden.
- **Appen säger vad som ska göras.** Översikten visar högst tre saker att göra först. Allt som saknas
  eller är försenat hamnar i handlingsplanen.
- **En handlingsplan.** Alla moduler lägger sina åtgärder i samma lista, med varifrån de kom.
- **Avstängt syns inte.** En modul som inte är påslagen finns inte i menyn, inte som grå knapp och inte
  som lås. Det som redan är sparat ligger kvar och kommer tillbaka om modulen slås på igen.
- **Inställning före modul, innehåll före kod.** Ett nytt önskemål prövas först mot byggklossarna
  (docs/moduler.md). Går det att lösa med en inställning eller nytt innehåll i ett paket blir det så.
- **Spårbarheten kommer av sig själv.** Varje ändring loggas av databasen, och loggen går inte att
  ändra. Ingen ska behöva göra något extra för att det ska gå att visa för en revisor.
- **Snabbt i fält.** En rapport via QR-kod tar under 20 sekunder, utan inloggning, och fungerar utan
  täckning. Få fält när något rapporteras; grundorsak och kontroll krävs först när ärendet stängs.
- **Svenska och engelska i appen.** Kod, variabler och databasfält på engelska. Kommentarer i koden
  och dokumentationen på svenska.

## Kommunikation

- Svara alltid på **svenska**, enkelt och utan tekniska ord där det går. Användaren driver projektet
  och är inte utvecklare.
- Fråga innan något stort byggs om det finns flera rimliga vägar (förslag först, gärna en skiss).
- Ett nytt önskemål eller en ny modul: jämför först med byggklossarna som redan finns och föreslå
  inställning, innehåll i ett paket, utbyggnad eller egen modul (docs/moduler.md).

## Teknik

- Next.js (App Router), React, TypeScript (strict), Tailwind CSS, Lucide-ikoner.
- PostgreSQL (Neon) och Prisma. Zod för all indata.
- Egen inloggning (e-post + lösenord, sessioner i databasen). **Aldrig** inloggning på QR-sidorna.
- Håll beroendena få: samma paket som förskoleappen, inget komponentbibliotek.

## Källorna

Koden hämtas från de andra apparna, som finns kvar som de är:

- **forskola-app** är grunden: inloggning, spärren, handlingsplanen, QR-rapporter, kontroller, guiden,
  påminnelser och flera enheter.
- **qms-app**: dokumentregistret, de återkommande aktiviteterna och ändringsloggen.
- **kok-app**: loggarna (temperaturer), allergener, leveranser, utbildningar och leverantörer.
- **avvikelse-app**: riskmatrisen, engångslänken till den som åtgärdar, kvittens via länk och PDF.

Filer kopieras hit och anpassas. Repona länkas inte ihop, och inget ändras i källorna.
**AeroClean (repot Test) rörs aldrig.** Därifrån kommer bara idéer, ingen kod.

## Regler

- **Allt mot databasen går genom spärren** (`prisma` i `src/core/db.ts`, `src/core/scope.ts`): varje
  enhets data hålls isär, och enheten kommer från inloggningen eller QR-koden, aldrig från det
  webbläsaren skickar. Ny tabell med företagets data: `unitId String @default("")` och lägg den i
  `src/core/scoped-models.ts` (ett test kontrollerar det).
- **Alla ändringar går genom ändringsloggen:** skriv med `audited(...)`, aldrig med `prisma` direkt.
  Loggen får aldrig kunna ändras eller tas bort. Ny tabell med företagets data får triggern `audit`.
- **En modul ligger i sin egen mapp** (`src/modules/<modul>`) och beskriver sig själv i `module.ts`:
  nyckel, namn, menyval, vad den kräver och vad den kopplar till. Grunden (`src/core`) får inte
  importera från en modul. En modul får aldrig kräva något annat än grunden för att fungera.
- **Sidor, menyval och knappar kontrollerar att modulen är påslagen.** En koppling mellan två moduler
  (t.ex. fältet Leverantör på en avvikelse) visas bara när båda är på.
- **Branschens innehåll ligger i paketet** (`src/packs/<paket>`): frågor, checklistor, mallar och ord.
  Ingen kod i en modul får fråga vilken bransch det är.
- **Ny text i appen läggs på både svenska och engelska.**
- **Inga onödiga personuppgifter.** Paketet säger vad som gäller i branschen (t.ex. barn utan namn i
  förskolan, gäster utan namn i köket). E-post innehåller aldrig rapporternas fritext.
- **Ändra aldrig en migrering som är pushad.** Gör en ny migrering i stället.
- Kör aldrig `prettier` eller `prisma format`. Koden är formaterad för hand.
- UI byggs med Tailwind, utan komponentbibliotek. Knappar minst 48 px höga. Läget visas alltid med
  text, inte bara med färg.
- **Utseendet:** designsystemet Linje (grafit, lime som enda signalfärg, tydliga statusfärger). En kund
  kan ha egen logotyp och egen färg i toppen.
- Demoföretagen är påhittade, ett per paket, och återställs vid varje bygge. De skickar aldrig e-post.
- Kontrollera regler, gränsvärden och intervall mot källan (Arbetsmiljöverket, Livsmedelsverket,
  räddningstjänsten, standarden) innan de skrivs in i ett paket. Skriv källan i docs/.
- Varje ändring dokumenteras i `docs/` och varje beslut i `docs/beslut.md`.
- Commit-meddelanden och PR-beskrivningar på svenska. Varje steg i planen blir en egen PR.
  Användaren mergar själv.

## Före varje push

1. `npm run typecheck` och `npm test`.
2. `npm run test:db` mot en lokal databas (spärren mellan enheter och ändringsloggen).
3. Webbläsartesterna, dator och mobil: `bash scripts/e2e-local.sh` (bygger först). Allt ska vara grönt.
   Testerna körs med olika moduler påslagna, så att en avstängd modul verkligen inte syns.
4. Ändras databasen: ny migrering med `npx prisma migrate dev --name <namn>`, och kontrollera att
   `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url <tom databas>`
   svarar "No difference detected".
5. Ny modell eller nytt fält: uppdatera demoföretagen.

## Inte i appen

Scheman, lön och bokföring, kopplingar till andra system (Slack, Teams, affärssystem), en egen
ordbehandlare, AI som skriver långa dokument och AeroCleans driftdelar (flyg, tvätt, rekrytering).
