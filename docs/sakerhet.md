# Säkerheten

Läget i december 2026: vad som skyddar kundernas uppgifter, vad som saknas och i vilken ordning det ska
rättas. Sidan ska gå att visa för en kund som frågar. Den bygger på en genomgång av koden, inte på en
oberoende granskning.

## Det som finns

| Område | Så fungerar det | Var |
| --- | --- | --- |
| Lösenord | Sparas aldrig i klartext, utan som ett avtryck (argon2). Minst 12 tecken. | `src/core/password.ts` |
| Tvåstegsinloggning | En kod från en app i mobilen utöver lösenordet. Frivilligt, och företaget kan kräva det av sina ansvariga. Se nedan. | `src/core/two-step.ts` |
| Gissning av lösenord | Efter 5 fel på 15 minuter är e-postadressen låst en stund. | `src/core/login-limit.ts` |
| Inloggningen | Nyckeln ligger i en kaka som skript inte kan läsa och som bara skickas krypterat. I databasen sparas bara ett avtryck av nyckeln. Inloggningen gäller i 12 timmar. | `src/core/auth.ts` |
| Företagen hålls isär | Allt mot databasen går genom en spärr som lägger till enheten på varje fråga. Tester kontrollerar att ett företag inte kan se eller ändra ett annats uppgifter. | `src/core/db.ts`, `src/core/scope.ts` |
| Behörigheter | Varje sida och varje ändring kontrollerar rollen, och behörigheten per del (ser inte, ser, arbetar). | `src/modules/guard.ts`, docs/grunden.md |
| Ändringsloggen | Förs av databasen själv. Appen kan varken ändra eller ta bort i den. | docs/andringslogg.md |
| Länkar utan inloggning | QR-koder, inbjudningar, demolänkar och läslänkar har slumpade nycklar. Bara ett avtryck sparas, och länkarna slutar gälla. | docs/platser.md, docs/demo.md |
| Indata | Allt som kommer från en webbläsare granskas innan det sparas. | Zod, i varje modul |
| Filer | Ligger privat i Frankfurt, hämtas bara genom appen av den som är inloggad och laddas alltid ner som bilaga. Bara vissa sorters filer tas emot, högst 25 MB. | docs/dokument.md |
| Webbläsaren | Sidan får inte bäddas in på andra webbplatser, tvingar krypterad anslutning och lämnar inte ut adresser till andra sajter. Kamera, mikrofon och plats är avstängda. | `next.config.ts` |
| Skript på sidan | Webbläsaren kör bara skript som bär en slumpad nyckel som är ny för varje sidvisning. Se *Reglerna för skript* nedan. | `src/core/csp.ts`, `src/proxy.ts` |
| Barn | I en förskola sparas inga uppgifter om barn, och en spärr varnar för namn i fritext. | docs/forskola.md |
| E-post | Innehåller aldrig fritext från en rapport. | docs/paminnelser.md |
| Demon | Påhittade uppgifter, bara via personlig länk, och den skickar aldrig riktig e-post. | docs/demo.md |
| Var uppgifterna finns | Databasen (Neon) och filerna (Vercel Blob) ligger i Frankfurt. | docs/drift.md |
| Hemligheter | Nycklar ligger bara i Vercels inställningar, aldrig i koden. | docs/drift.md |

## Tvåstegsinloggning

Efter lösenordet skriver personen en sexsiffrig kod från en app i mobilen (Google Authenticator, Microsoft
Authenticator eller liknande). Koderna följer standarden RFC 6238 och byts var 30:e sekund.

- **Frivilligt för var och en,** under *Inställningar → Ditt konto → Öppna tvåstegsinloggning* (`/two-step`).
  Personen skannar en QR-kod, bekräftar med en kod och får tio reservkoder att skriva ut.
- **Företaget kan kräva det av sina ansvariga,** med ett val under *Inställningar*. Den som slår på kravet
  måste ha det själv. En ansvarig som inte har det skickas till `/two-step` och kommer inte åt något annat
  förrän det är påslaget. Personal och läsare väljer själva.
- **Vid inloggning:** lösenordet, sedan koden. Fel kod räknas som ett misslyckat försök (5 fel på 15
  minuter låser). En kod går bara att använda en gång.
- **Reservkoder** för den som inte har mobilen: tio stycken, en gång var. Sidan visar hur många som är kvar,
  och nya görs mot en kod från appen.
- **"Fråga inte på den här enheten på 30 dagar"** är ett val vid koden. Under `/two-step` går det att
  glömma alla sådana enheter.
- **Tappad mobil:** en reservkod. Annars stänger en annan ansvarig av det för personen (*Inställningar →
  Användare → Stäng av tvåsteg*), eller ägaren av tjänsten från ägarsidan. Det står i ändringsloggen.
- **Inte i demon, och inte för läslänkar.** QR-sidorna har ingen inloggning och berörs inte.

Så sparas det: hemligheten bakom koderna är krypterad (AES-256-GCM) med nyckeln i `TWO_STEP_KEY`, och av
reservkoderna sparas bara avtryck. **Utan `TWO_STEP_KEY` går tvåstegsinloggning inte att slå på,** och sidan
säger det. **Nyckeln får aldrig bytas:** då går ingen sparad hemlighet att läsa, och alla som har
tvåstegsinloggning får logga in med en reservkod och slå på det igen.

I koden: `src/core/totp.ts` (räkningen), `src/core/two-step.ts`, `src/app/login/code`, `src/app/two-step`.
Tabeller: `TwoStepSecret`, `TwoStepCode`, `TrustedDevice`, `LoginStep`, och fälten `Account.twoStepAt` och
`Company.requireTwoStep`. Tester: `src/core/__tests__/totp.test.ts` (standardens egna exempel),
`two-step.db.test.ts` och `e2e/two-step.spec.ts`.

## Reglerna för skript

Varje sida skickas med regler för vad webbläsaren får hämta och köra (på engelska Content Security Policy).
De är ett extra skydd: skulle någon lyckas få in skadlig kod i en text som visas på sidan, kör webbläsaren
den inte.

- **Skript:** bara de som bär sidvisningens slumpade nyckel. Next sätter nyckeln på appens egna skript.
  Skript som är inskrivna i sidans text, till exempel i en bild som inte går att ladda, körs inte.
- **Bilder, typsnitt och stilmallar:** bara appens egna. Stil direkt på ett element är tillåten, eftersom
  kundens färger sätts så (docs/utseende.md).
- **Anrop:** bara till appen själv, och till Vercels fillagring för uppladdning av filer (docs/dokument.md).
- **Formulär** skickas bara till appen, och sidan kan inte bäddas in på andra webbplatser.
- Bilder och filer som hämtas genom appen har egna, hårdare regler och går inte genom `src/proxy.ts`.

**Behöver appen något nytt utifrån** (ett skript, en bild eller ett anrop till en annan tjänst) ska det
läggas till i `src/core/csp.ts`. Annars stoppar webbläsaren det, utan att något syns på skärmen.

Vercels egen kommentarsruta på förhandsversioner stoppas av reglerna. Det är meningen.

Tester: `src/core/__tests__/csp.test.ts` och `e2e/csp.spec.ts`, som går igenom sidorna i demon, ser att
inget som appen behöver stoppas och att ett insmugglat skript inte körs. Uppladdningen till den riktiga
fillagringen går inte att prova i testerna: den provas för hand (docs/drift.md).

## Paketen

Appen använder få paket. `npm audit` ska visa **0 kända sårbarheter**.

- **16 december 2026:** kontrollen visade 9 varningar (8 höga, 1 måttlig). Alla gällde paket som andra paket
  drar in, och alla handlade om att överbelasta, inte om att läsa uppgifter. De är rättade genom att de
  lagade versionerna tvingas i `package.json` under `overrides`:
  - `zod` inuti Vercels fillagring (appens egen version var redan lagad),
  - `effect` och `deepmerge-ts` inuti Prismas verktyg (används när appen byggs, inte när den körs),
  - `semver` inuti bildverktyget `sharp`.
- **Varje måndag** kör GitHub samma kontroll (`.github/workflows/audit.yml`). Blir den röd kommer ett
  e-postmeddelande från GitHub, och då rättas det först.
- När Prisma och Vercels fillagring själva har bytt till lagade versioner tas raderna i `overrides` bort.
  Prisma 7 är ett större byte och görs för sig (fråga användaren först).

## Det som saknas

I den ordning det bör göras.

1. **Prova att läsa tillbaka databasen.** Neon sparar historik, men återläsningen är aldrig övad. Skriv ner
   stegen här när det är gjort.
2. **Egna kopior av databasen för förhandsversioner** (Neons förhandsgrenar), innan riktiga kunder börjar
   (docs/drift.md).
3. **Papper till kunderna:** personuppgiftsbiträdesavtal, en lista över underleverantörer (Vercel, Neon och
   Resend när e-posten är igång) och en rutin för vad som görs om något händer (anmälan till IMY inom 72
   timmar enligt artikel 33 i dataskyddsförordningen).
4. **En oberoende granskning** (penetrationstest) innan appen säljs brett.
5. **Larm** när något går fel på den riktiga sidan. I dag syns fel bara i Vercels loggar.
6. **Tvåstegsinloggning på ägarsidan.** Den öppnas med en lång nyckel som bara finns i Vercel, men har inget
   andra steg.

## Om något händer

Tills en riktig rutin finns: stäng av det som läcker (i Vercel kan projektet pausas), byt de nycklar som kan
ha kommit ut (`OWNER_KEY`, `CRON_SECRET`, `RESEND_API_KEY`, fillagringens nyckel och databasens lösenord),
och läs ändringsloggen för att se vad som har ändrats och av vem.
