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
| Larm | Fel som händer för en användare sparas och visas på ägarsidan, utan kunduppgifter. Se nedan. | `src/core/alarms.ts` |
| Barn | I en förskola sparas inga uppgifter om barn, och en spärr varnar för namn i fritext. | docs/forskola.md |
| E-post | Innehåller aldrig fritext från en rapport. | docs/paminnelser.md |
| Demon | Påhittade uppgifter, bara via personlig länk, och den skickar aldrig riktig e-post. | docs/demo.md |
| Var uppgifterna finns | Databasen (Neon) och filerna (Vercel Blob) ligger i Frankfurt. | docs/drift.md |
| Hemligheter | Nycklar ligger bara i Vercels inställningar, aldrig i koden. | docs/drift.md |

### Uppladdade filer och spärren mellan företag

- **Bilder** (ärenden, kontroller, logotypen): sorten läses ur filens första byte, inte ur namnet eller det
  webbläsaren påstår. Bara PNG, JPEG och WebP, aldrig SVG. Högst 1,5 MB per bild (logotypen 300 kB) och tre
  bilder per ärende. När en bild visas läses sorten en gång till, och svaret får inte köra något.
- **Excel-filer** kontrolleras innan de packas upp (docs/excel.md).
- **Dokumentens filer** ligger i fillagringen, och sorten och storleken kontrolleras på servern (docs/dokument.md).
  Sedan december 2026 läses också filens början: en fil som heter `.pdf` men innehåller något annat tas inte
  emot och tas bort ur lagringen (`contentMatches` i `src/core/file-rules.ts`). Filerna hämtas alltid genom
  appen, som en nedladdning, efter att appen har sett att filen hör till den inloggades enhet. De körs aldrig.
- **Protokoll i utrustningsregistret** (docs/utrustning.md) följer samma regler som dokumentens filer.
- **Platsen i lagringen kommer från webbläsaren när en fil kopplas.** Inget tas emot eller tas bort som inte
  ligger under enhetens egen mapp för just den versionen (`ownUploadPath`), och en fil som redan är sparad
  tas aldrig bort som om den hade blivit över (`removeStray`).
- **Ett företag kommer inte åt ett annats sidor** ens med rätt adress: `e2e/polish.spec.ts` lägger upp två
  företag och prövar adresserna till det ena företagets dokument, ärende, utrustning och ändring från det
  andra. Databastesterna prövar samma sak för varje tabell (`units.db.test.ts` och modulernas egna).
- **Varje tabell prövas av sig själv** (`isolation.db.test.ts`): testet lägger upp ett främmande företag och
  försöker läsa, räkna, ändra och ta bort demoföretagets rader med deras id, i varje tabell som hör till en
  enhet. Inget får komma tillbaka, och raderna ska ligga kvar. En ny tabell kommer med utan att testet ändras.

### Genomgången av kund-isoleringen (18 december 2026)

Alla 38 filer med åtgärder och alla 27 adresser som svarar med data är lästa, och varje id som kommer från
adressen eller ett formulär är följt fram till där det används.

- **Ingen väg hittades där ett företag kan läsa eller ändra ett annat företags uppgifter.** Ett id används
  antingen bara för att leta genom spärren (då hittas inget hos en annan enhet), eller så slås raden upp genom
  spärren innan dess id sparas på något annat (ansvarig, plats, leverantör, område, typ, läsare).
- Inget som går utan inloggning tar emot vilken enhet eller vilket företag det gäller: det kommer från platsens
  kod eller från länkens nyckel.
- De ställen som läser förbi spärren (`unscoped`) kan bara läsa, och går antingen på en nyckel som bara finns
  som hash, på den inloggades eget konto eller företag, eller ligger bakom ägarsidan.
- **Rättat:** platsen till en uppladdad fil kontrollerades inte innan en fil som inte gick att koppla togs bort
  (se ovan).
- **Kvar att bestämma** (gäller inom ett och samma företag, inte mellan företag): en ansvarig på en enhet kan
  lägga till en person som redan finns på en annan enhet i företaget, skapa en lösenordslänk åt hen och
  återställa hens tvåstegsinloggning. Kontot är gemensamt för enheterna, så den ansvariga kan då logga in som
  personen och komma åt den andra enheten. Det spelar bara roll för kunder med flera enheter och olika
  ansvariga. Det hör ihop med inloggningen och tas där.

### Gränser för det som skickar e-post eller rör konton

| Vad | Gräns |
|---|---|
| Inloggning och koden i tvåstegsinloggningen | 5 försök per 15 minuter och e-postadress |
| Ägarsidans nyckel och underskrift med lösenord | Egna gränser för antal försök |
| Glömt lösenord | Ett mejl per konto och 15 minuter, och högst 30 i timmen för hela appen. Nås taket går ett larm. |
| Anmälan till demon | Tak per timme och en dold ruta som stoppar robotar |
| Rapporter och annat via QR-kod | 20 per 10 minuter och enhet |
| Felrapporter från webbläsaren | Tak per dag, och bara från appens egen adress |

Det går inte att registrera sig själv: ett företag läggs upp av ägaren, och personer bjuds in av en ansvarig.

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

### Ägarsidan

Ägarsidan (`/owner`) har ingen användare: den öppnas med nyckeln i `OWNER_KEY`. Den kan få samma andra steg,
under *Andra steg på ägarsidan*. Då krävs både nyckeln och en kod från appen, och en webbläsare som bara har
nyckeln ser ingenting av sidan. Det slås på och stängs av på samma sätt som för en användare, med tio
reservkoder. Fel kod räknas som en felaktig nyckel (5 fel på 15 minuter låser).

**Har ägaren varken mobilen eller en reservkod** tas raden bort i databasen, i Neons *SQL Editor*:
`DELETE FROM "OwnerTwoStep";` Då räcker nyckeln igen. Den som kommer åt databasen kommer redan åt allt, så
det öppnar ingen ny väg in.

I koden: `src/core/owner-two-step.ts` och `src/core/owner.ts` (`ownerStage`). Tabeller: `OwnerTwoStep`,
`OwnerCode`, `OwnerPass`. Tester: `owner-two-step.db.test.ts` och `e2e/owner-two-step.spec.ts`.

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
fillagringen går inte att prova i testerna: den provades för hand 16 december 2026, och gick igenom.

## Paketen

Appen använder få paket. `npm audit` ska visa **0 kända sårbarheter**.

- **16 december 2026:** kontrollen visade 9 varningar (8 höga, 1 måttlig). Alla gällde paket som andra paket
  drar in, och alla handlade om att överbelasta, inte om att läsa uppgifter. De är rättade genom att de
  lagade versionerna tvingas i `package.json` under `overrides`:
  - `zod` inuti Vercels fillagring (appens egen version var redan lagad),
  - `effect` och `deepmerge-ts` inuti Prismas verktyg (används när appen byggs, inte när den körs),
  - `semver` inuti bildverktyget `sharp`.
- **18 december 2026:** en ny varning (måttlig) i `vite`, som bara används när testerna körs. Rättad med
  `npm audit fix`. Kontrollen visar 0 igen.
- **Dependabot** (`.github/dependabot.yml`) föreslår uppdateringar varje måndag: små uppdateringar i en
  samlad PR, aldrig stora versionsbyten (de görs för sig, efter att användaren har tillfrågats). Varningarna
  (*Dependabot alerts* och *security updates*) slås på av användaren i GitHub under *Settings → Advanced
  Security*: det går inte att göra härifrån.
- **Varje måndag** kör GitHub samma kontroll (`.github/workflows/audit.yml`). Blir den röd kommer ett
  e-postmeddelande från GitHub, och då rättas det först.
- När Prisma och Vercels fillagring själva har bytt till lagade versioner tas raderna i `overrides` bort.
  Prisma 7 är ett större byte och görs för sig (fråga användaren först).

## Det som saknas

I den ordning det bör göras.

1. **Säkerhetskopiorna:** se till att historiken räcker, och prova att läsa tillbaka. Stegen står under
   *Säkerhetskopior och återläsning* nedan. Görs av användaren i Neon, tillsammans med Claude.
2. **Egna kopior av databasen för förhandsversioner,** innan riktiga kunder börjar. Stegen står under
   *Förhandsversionerna* nedan.
3. **Papper till kunderna:** personuppgiftsbiträdesavtal, en lista över underleverantörer (Vercel, Neon och
   Resend när e-posten är igång) och en rutin för vad som görs om något händer (anmälan till IMY inom 72
   timmar enligt artikel 33 i dataskyddsförordningen).
4. **En oberoende granskning** (penetrationstest) innan appen säljs brett.

## Larm

Fel som händer för någon som använder appen sparas, så att den som driver tjänsten ser dem utan att någon
behöver höra av sig. De visas på ägarsidan (`/owner`), under **Larm**.

- **Vad som fångas:** fel på en sida, när något sparas, i en adress under `/api`, i morgonkörningen, och fel
  som händer i webbläsaren.
- **Vad användaren ser:** en vänlig sida, *Något gick fel*, med knappen *Försök igen*, i stället för en tom
  eller obegriplig sida.
- **Samma fel räknas upp** i stället för att sparas en gång till. Listan visar var det hände (som mönster,
  till exempel `/documents/[id]`), vad felet säger, hur många gånger, första och senaste gången.
- **Åtgärdat:** raden tas ur listan. Händer felet igen kommer den tillbaka. Åtgärdade fel sparas i 90 dagar.
- **Morgonkörningen:** ägarsidan visar när den senast gick bra, och varnar om den inte har gått på 26 timmar
  eller gick fel.
- **Mejl:** med `ALERT_EMAIL` i Vercel och e-posten igång skickas ett mejl när ett nytt fel dyker upp, högst
  10 om dygnet. Mejlet säger bara var och hur ofta. Vad felet säger står bara på ägarsidan.
- **Prova larmet:** knappen *Gör ett provfel* på ägarsidan kastar ett fel på riktigt.

**Inga kunduppgifter i larmen.** E-postadresser, id:n och långa nummer tas bort ur felets text innan den
sparas, platsen sparas utan kundens id, och det sparas inte vem som råkade ut för felet. Texten kortas till
500 tecken. Larmen hör inte till något företag och syns bara för ägaren.

Adressen som tar emot fel från webbläsare (`/api/errors`) är öppen, eftersom fel också händer på sidor utan
inloggning. Den tar bara emot från appens egna sidor, och högst 30 olika fel om dygnet.

I koden: `src/instrumentation.ts` (ramverket anropar den vid fel), `src/core/alarms.ts`,
`src/core/alarm-rules.ts`, `src/components/app/error-screen.tsx` och felsidorna `error.tsx`. Tabeller:
`ErrorEvent` och `JobRun`. Tester: `src/core/__tests__/alarm-rules.test.ts`, `alarms.db.test.ts` och
`e2e/alarms.spec.ts`.

## Säkerhetskopior och återläsning

Databasen ligger hos Neon. Neon sparar varje ändring en tid bakåt (*history window*), och databasen går att
läsa tillbaka till vilket ögonblick som helst inom den tiden. Det finns inga andra kopior i dag.

**Hur långt bakåt det går beror på vad man betalar** (Neons dokumentation, *History window*, läst 16
december 2026):

| Neons plan | Från början | Som mest |
| --- | --- | --- |
| Free | 6 timmar | 6 timmar |
| Launch | 1 dag | 7 dagar |
| Scale | 1 dag | 30 dagar |

Med gratisplanen går alltså ett misstag som upptäcks nästa morgon inte att rätta. **Innan riktiga kunder
börjar ska historiken vara minst 7 dagar,** som Neon själva rekommenderar för drift. Det kräver planen
Launch eller större. Inställningen finns i Neon under *Settings → Postgres → History window*.

Filerna i fillagringen (Vercel Blob) har ingen historik: en fil som tas bort i appen är borta.

### Prova att läsa tillbaka (görs en gång nu, och sedan en gång om året)

Provet rör aldrig den riktiga databasen: det görs på en kopia.

1. Öppna databasen i Neon (från Vercel: projektet → *Storage* → databasen → *Open in Neon*).
2. Se efter vilken plan det är och hur lång historiken är (*Settings → Postgres → History window*).
   Skriv upp det här nedanför.
3. Gör en **gren från en tidigare tidpunkt**, till exempel för en timme sedan (*Branches → Create branch*,
   och välj en tidpunkt i stället för "nu"). Kalla den `aterlasning-prov`.
4. Öppna grenen i Neons *SQL Editor* och kör:

   ```sql
   SELECT (SELECT count(*) FROM "Company") AS foretag,
          (SELECT count(*) FROM "User") AS anvandare,
          (SELECT max("at") FROM "AuditLog") AS senaste_andring;
   ```

   Antalen ska stämma med den riktiga sidan, och den senaste ändringen ska vara från före tidpunkten som
   valdes.
5. Ta bort grenen `aterlasning-prov`.

Skulle det hända på riktigt görs samma sak, men i stället för steg 5 läses huvudgrenen tillbaka till
tidpunkten (*Restore* på huvudgrenen i Neon). Allt som har ändrats efter tidpunkten försvinner då, för alla
företag, så det är ett beslut för den som driver tjänsten. Gäller det ett enda företags misstag är det
bättre att hämta uppgifterna ur en gren och lägga tillbaka dem för hand.

**Senaste provet:** inte gjort än. (Skriv datum, plan, historikens längd och hur det gick.)

### Filerna

Filerna ligger inte i databasen och kommer därför inte med i dess säkerhetskopior. De har ett eget register
med kontrollsummor, tas inte bort ur lagret när de raderas i appen, och kan kontrolleras från ägarsidan
(docs/fillagring.md). Kopior av filerna till ett andra lager är förberedda men inte uppsatta än.

### Papperskorgen

Utöver säkerhetskopiorna finns papperskorgen (docs/papperskorg.md): ett ärende, ett dokument eller en åtgärd
som tas bort av misstag ligger kvar i 30 dagar och återställs av kunden själv, utan att databasen behöver
läsas tillbaka.

## Förhandsversionerna

Varje PR får en förhandsversion hos Vercel. **I dag delar förhandsversionerna databas med den riktiga
sidan,** så en PR med en ny migrering ändrar den riktiga databasen redan innan den är mergad. Det har
fungerat medan där bara finns påhittade uppgifter, men ska ändras innan riktiga kunder börjar.

Lösningen är Neons egna grenar för förhandsversioner: varje git-gren får en egen kopia av databasen. Det slås
på i Vercel, i kopplingen mellan projektet och databasen (*Storage* → databasen → projektets koppling →
*Create database branch for deployment* → **Preview**). Att tänka på:

- Kopian innehåller allt som finns i den riktiga databasen, även kundernas uppgifter. Förhandsversionerna
  ska därför fortsätta kräva inloggning hos Vercel.
- Varje gren räknas mot planens gräns för antal grenar, och gamla grenar får tas bort i Neon ibland.
- Efteråt: gör en PR och se att förhandsversionen bygger och att Neon har fått en gren `preview/…`.

## Om något händer

Tills en riktig rutin finns: stäng av det som läcker (i Vercel kan projektet pausas), byt de nycklar som kan
ha kommit ut (`OWNER_KEY`, `CRON_SECRET`, `RESEND_API_KEY`, fillagringens nyckel och databasens lösenord),
och läs ändringsloggen för att se vad som har ändrats och av vem.
