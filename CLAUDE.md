# QMS-plattformen – arbetssätt för Claude

(Arbetsnamn.) Ett kvalitetssystem för små företag med 5–50 anställda, byggt i moduler. Samma app ska
passa företaget som bara vill ha ordning på sina dokument och företaget som vill ha hela paketet inför
en certifiering. Den samlar det bästa ur förskoleappen, kök-appen, qms-appen och avvikelse-appen i en
kodbas, i stället för en kopia per bransch.
Planen: docs/plan.md. Byggklossar, moduler och branschpaket: docs/moduler.md. Beslut: docs/beslut.md.
Grunden (enheter, roller, läslänkar, spärren, språk, demon): docs/grunden.md.
Ändringsloggen: docs/andringslogg.md.
Utseendet och kundens färger: docs/utseende.md. Köra och testa: docs/drift.md.
Säkerheten: docs/sakerhet.md. Kunderna (prov, pausad, avslutad, glömt lösenord, villkor, integritet och
hjälp): docs/kunder.md.
Nivåerna Enkel och Utökad: docs/moduler.md (*Nivåer*), och ordningen de byggs i: docs/plan.md.
Dokument och rutiner: docs/dokument.md. Året: docs/aret.md. Demon, anmälan och ägarsidan: docs/demo.md.
Excel in och ut: docs/excel.md. Platser och QR-koder: docs/platser.md. Avvikelser: docs/avvikelser.md.
Kontroller och ronder: docs/kontroller.md. Loggar (mätvärden med gränser): docs/loggar.md.
Paketet Kök (innehållet och källorna): docs/kok.md. Allergener (rätterna, gästernas QR-kod): docs/allergener.md.
Leveranser (mottagningskontrollen, anmärkningen som blir en avvikelse om leverantören): docs/leveranser.md.
Krisplan (rutiner, telefonlista, kopian i mobilen utan täckning): docs/krisplan.md.
Paketet Förskola (innehållet, källorna, spärren mot barns namn): docs/forskola.md.
Kränkande behandling (rapporten, stegen, årets plan, vem som ser vad): docs/krankande-behandling.md.
Utflykter (utflyktsmål, kontrollen före avfärd, räkningen vid hemkomst, QR-vägen): docs/utflykter.md.
Påminnelser med e-post: docs/paminnelser.md.
Kom igång-guiden och paketens frågor: docs/guiden.md. Risker och riskbedömningens frågor: docs/risker.md.
Arbetsmiljö (policy, uppgiftsfördelning, skyddsombud, årlig uppföljning): docs/arbetsmiljo.md.
Brandskydd (ansvar, regler, utbildning, utrymningsövningar): docs/brandskydd.md.
Kompetens (personal, kurser och intyg som går ut, introduktionen) och byggklossen Register med datum:
docs/kompetens.md. Leverantörer (register, intyg, bedömning, avvikelser per leverantör): docs/leverantorer.md.
Utrustning och kalibrering (det som görs regelbundet, spärren, QR-sidan): docs/utrustning.md.
Revision och tillsyn (kravlistor, underlag från modulerna, egen bedömning, revisionsmappen, ledningens
genomgång): docs/revision.md.
Ändringshantering (förslag, bedömning med fasta frågor, godkännande av en annan ansvarig): docs/andringar.md.
Papperskorgen (ärenden, dokument och åtgärder ligger kvar i 30 dagar): docs/papperskorg.md.
Fillagringen (lagret bakom en söm, registret med kontrollsummor, mjuk radering): docs/fillagring.md.
Skissen: https://claude.ai/artifact/DnQYbG7QbQvXhBonvGHgom

## Kärnprinciper

- **En app, många storlekar.** Bransch och storlek är inställningar. En ny bransch är ett nytt
  branschpaket med innehåll, aldrig en ny app eller en kopia av koden.
- **Appen säger vad som ska göras.** Översikten visar högst tre saker att göra först. Allt som saknas
  eller är försenat hamnar i handlingsplanen.
- **En handlingsplan.** Alla moduler lägger sina åtgärder i samma lista, med varifrån de kom.
- **Avstängt syns inte i arbetet.** En modul som inte är påslagen finns inte i menyn, på översikten eller som
  lås. Det som redan är sparat ligger kvar och kommer tillbaka om modulen slås på igen. **Ett undantag:** under
  Inställningar → Moduler ser den ansvariga allt, också det som inte ingår i avtalet, märkt *Ingår inte*
  (docs/kunder.md, *Avtalet*).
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
- Håll beroendena få: samma paket som förskoleappen, inget komponentbibliotek. Excel läses och skrivs
  bara genom `src/core/excel.ts` (docs/excel.md).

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
- **Alla ändringar går genom ändringsloggen** (docs/andringslogg.md): skriv med
  `asUser(user, async (db) => ...)` (eller `audited(actor, ...)` i skript) och `db`, aldrig med `prisma`
  direkt (databasen stoppar det). Loggen får aldrig kunna ändras eller tas bort. Ny tabell med
  företagets data får triggern `audit` och läggs i `AUDITED_MODELS`.
- **Ärenden, dokument och åtgärder tas inte bort direkt** (docs/papperskorg.md): de läggs i papperskorgen
  (`deletedAt`), och spärren döljer dem av sig själv. Läs aldrig förbi den med `withTrash` utanför papperskorgen.
- **Ägaren bestämmer vad som ingår i en kunds avtal** (`src/core/plan.ts`, docs/kunder.md): kunden slår av och
  på bland de modulerna. Fråga `availableModules` efter vad kunden kan slå på, aldrig registret direkt. En ny
  modul ingår av sig själv bara hos kunder där allt ingår.
- **Rollen kontrolleras på servern** i varje åtgärd: `requireUser({ write: true })` för allt som ändrar
  något, `requireUser({ admin: true })` för användare, moduler och inställningar (docs/grunden.md).
- **En modul ligger i sin egen mapp** (`src/modules/<modul>`) och beskriver sig själv i `module.ts`:
  nyckel, namn, menyval och vad den kopplar till. Den läggs i `src/modules/registry.ts`, och dess sidor
  i `src/app/(app)/(<modul>)/<modul>/`. Grunden (`src/core`) får inte importera från en modul. En modul
  får aldrig kräva något annat än grunden för att fungera. Det modulen visar på översikten, i menyn, i
  ändringsloggen och i demon går genom krokarna (`hooks.tsx`, docs/moduler.md), aldrig genom att grunden
  känner till modulen.
- **Filer ligger kvar hos kunden, om inte kunden har slagit på uppladdning** (docs/dokument.md): ett val per
  kund, avstängt från början. Uppladdade filer ligger i fillagringen (`src/core/files.ts`), aldrig i
  databasen, hämtas alltid genom appen, och platsen i lagringen lämnas aldrig ut eller loggas.
- **En sparad fil tas aldrig bort ur lagret av en modul** (docs/fillagring.md): den skrivs in i registret när
  den sparas (`registerFile`) och märks som raderad när den tas bort (`releaseFiles`). Lagret nås bara genom
  `src/core/files.ts`, aldrig direkt genom en leverantörs bibliotek.
- **Sidor för inloggade börjar med `requireUser`** (eller `requireModule`), inte `getSessionUser`: det är där
  kravet på tvåstegsinloggning gäller (docs/sakerhet.md). Bara `/two-step` är undantagen. `TWO_STEP_KEY` byts aldrig.
- **Hemliga fält heter något som slutar på `hash`, eller `secret`** (avtryck av lösenord, nycklar, koder): de
  väljs bort på namnet ur exporten av allt (`src/core/export-rows.ts`, docs/kunder.md). En ny tabell med
  enhetens data kommer med i exporten av sig själv.
- **Fel fångas av larmen** (`src/core/alarms.ts`, docs/sakerhet.md): svälj inte ett oväntat fel med en tom
  `catch`. Låt det kastas, eller spara det med `recordThrown`. Inget som pekar ut en kund sparas i larmen.
- **Inget hämtas utifrån utan att stå i reglerna för skript** (`src/core/csp.ts`, docs/sakerhet.md): ett nytt
  skript, en bild eller ett anrop till en annan tjänst läggs till där, annars stoppar webbläsaren det tyst.
  Inga inbäddade skript (`<script>`, `onclick="…"`) i sidorna.
- **Sidor utan inloggning får enheten från platsens kod** (`placeByCode`, docs/platser.md), aldrig från
  det mobilen skickar, och kontrollerar själva att modulen är på (`isModuleOn`). QR-kodens adress
  (`/p/<kod>`) och koden byts aldrig.
- **Moduler kopplas ihop genom krokar, aldrig genom att importera varandra** (docs/moduler.md): en
  brist lämnas till den modul som tar emot (`issueReceiver`), och Året frågar efter det andra moduler
  har med datum (`scheduled`).
- **Det som görs utan inloggning tar aldrig emot vad som ska kontrolleras eller sparas från mobilen:**
  punkterna i en checklista kommer från databasen, mobilen skickar bara svaret per nummer.
- **Varje sida och åtgärd i en modul börjar med `requireModule("<modul>")`** (ett test kontrollerar
  det). Där sitter också behörigheten per roll (docs/grunden.md): använd användaren som `requireModule` ger
  tillbaka, och fråga modulerna från grunden med `hooksFor`, så följer en ny modul reglerna av sig själv. En koppling mellan två moduler (t.ex. fältet Leverantör på en avvikelse) visas bara när båda är
  på.
- **Branschens innehåll ligger i paketet** (`src/packs/<paket>`): frågor, checklistor, mallar och ord.
  Ingen kod i en modul får fråga vilken bransch det är: modulen läser bara sin egen del
  (`packOf(user.pack).content.<modul>`) och fungerar även när paketet inte har någon. Grunden importerar
  aldrig från `src/packs`. Nycklarna på frågor och förslag byts aldrig (docs/guiden.md).
- **Ny text i appen läggs på både svenska och engelska:** grundens i `src/core/i18n/sv.ts` och `en.ts`,
  modulens i dess egen `messages.ts`. Ingen text skrivs direkt i en sida.
- **Inga onödiga personuppgifter.** Paketet säger vad som gäller i branschen (t.ex. barn utan namn i
  förskolan, gäster utan namn i köket). E-post innehåller aldrig rapporternas fritext.
- **Ändra aldrig en migrering som är pushad.** Gör en ny migrering i stället.
- Kör aldrig `prettier` eller `prisma format`. Koden är formaterad för hand.
- UI byggs med Tailwind, utan komponentbibliotek. Knappar minst 48 px höga. Läget visas alltid med
  text, inte bara med färg.
- **Utseendet:** designsystemet Skyld app workshop (docs/utseende.md): glasmeny, rubrikfält med toning
  (`Hero`) överst på varje sida, och mjuka former i bakgrunden. **Färger är roller, inte färger:** skriv
  `bg-brand`, `text-brand-deep`, `bg-brand-soft`, `bg-fade` och `text-brand-text` för det som ska ha
  kundens färg, och statusfärgerna för det som betyder ett läge. Skriv aldrig en färgkod i en sida eller
  komponent (ett test stoppar det). Varje företag kan ha eget utseende; statusfärgerna är desamma för alla.
- **I en förskola sparas inga uppgifter om barn:** inga namn, personnummer eller vårdnadshavare, och inga
  bilder på barn. Barn skrivs som barn A och barn B. Ett nytt fritextfält där något om barn kan skrivas
  får spärren mot namn (`NameGuard`, docs/forskola.md).
- Demoföretagen är påhittade, ett per paket med eget innehåll, och återställs vid varje bygge. De
  skickar aldrig e-post. Det finns tre: verkstaden (Allmänt företag), köket och förskolan (docs/demo.md).
  Testerna räknar på verkstaden: ändra den försiktigt, och lägg nya exempel för ett paket i dess egen fil.
- **E-post innehåller aldrig fritext från en rapport,** bara titlar, nummer, plats och datum
  (docs/paminnelser.md). Varje mejl har en nyckel i `EmailLog`, så att det aldrig skickas två gånger.
- **Demon är inte öppen för alla** (docs/demo.md). Den öppnas bara med en personlig länk som ägaren har
  skapat. Lägg aldrig tillbaka en öppen väg in i demon, inte heller för tester. (Därför går det inte att
  skapa läslänkar i demon.)
- **Nycklar till länkar sparas bara som hash och loggas aldrig.** En ny tabell med en nyckel läggs till i
  databasens funktion `qms_audit` (bland tabellerna vars `tokenHash` tas bort), i en ny migrering. Ett
  databastest kontrollerar att nyckeln inte står i loggen.
- Kontrollera regler, gränsvärden och intervall mot källan (Arbetsmiljöverket, Livsmedelsverket,
  räddningstjänsten, standarden) innan de skrivs in i ett paket. Skriv källan i docs/.
- Varje ändring dokumenteras i `docs/` och varje beslut i `docs/beslut.md`.
- Commit-meddelanden och PR-beskrivningar på svenska. Varje steg i planen blir en egen PR.
  **Efter en större ändring (t.ex. ett steg eller en del av ett steg i planen) görs en PR direkt, utan att
  fråga.** Säg till användaren att den finns, och vänta på att hen säger att den är mergad (bestämt
  december 2026). Användaren mergar själv.

## Före varje push

1. `npm run typecheck` och `npm test`.
2. `npm run test:db` mot en lokal databas (spärren mellan enheter och ändringsloggen).
3. Webbläsartesterna, dator och mobil: `bash scripts/e2e-local.sh` (bygger först; `NOBUILD=1` om appen
   redan är byggd, `SPEC='e2e/plan.spec.ts'` för vissa tester). Allt ska vara grönt. En ny modul får ett
   test som stänger av den och ser att den inte syns.
4. Ändras databasen: ny migrering med `npx prisma migrate dev --name <namn>`, och kontrollera att
   `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url <tom databas>`
   svarar "No difference detected".
5. Ny modell eller nytt fält: uppdatera demoföretagen, och det modulen lämnar till revisionsmappen
   (`exports` i modulens `hooks.tsx`, docs/revision.md).

## Lärdomar

- GitHub kör databastesterna på samma databas som webbläsartesterna, efter dem. Ett webbläsartest som
  lämnar något försenat eller en åtgärd som brådskar (t.ex. en mätpunkt utanför gränsen) kommer med i
  `reminders.db.test` och fäller den. Testet städar sist: bocka av eller logga ett värde inom gränsen.
  Prova som GitHub: `bash scripts/e2e-local.sh` och sedan `npm run test:db` mot `qms_e2e`.

- Webbläsartesterna körs i bokstavsordning mot samma demo, som bara återställs mellan dator och mobil.
  Ett test som ändrar något (språket, en användare, en modul) ställer tillbaka det.
- Använd `exact: true` och `level: 1` i Playwright när samma text finns på flera ställen. Fält i
  hopfällda formulär hittas också av `getByLabel`: peka ut raden eller fältets id.
- Formulär som sparar via servern ska ha `aria-busy`, så att testerna kan vänta på dem.
- Åtgärder kopplas till sin källa med `source` och `sourceKey`, så att inget hamnar två gånger.
- Det som körs i skript (demon, `onEnable`) får inte importera `server-only` eller sidor: lägg det i
  modulens `setup.ts`.
- Ett id i en sida får inte krocka med ett fält i ett formulär på samma sida (`act-next` var både en
  rubrik och ett fält): rubrikernas id slutar på `-title`.
- En modul som lägger åtgärder i handlingsplanen tar också bort dem när det de hör till tas bort: de
  går inte att ta bort från handlingsplanen.
- Löpnummer som syns för användaren (ärendets nummer) får aldrig återanvändas: använd ett räkneverk,
  inte "högsta numret plus ett". Ett test som skapar och tar bort det senaste hittade det.
- Ett fält med `required` stoppas av webbläsaren innan servern svarar: testa då att fältet får fokus,
  inte efter serverns feltext.
- Ett test får inte anta att inget är försenat hos testföretaget, eller vilken veckodag det är:
  testerna körs i bokstavsordning, och ett tidigare test kan ha lagt in något med datum.
- Demons exempel i en ny modul ska inte vara försenade: annars ändras de tre sakerna överst på
  översikten, och andra modulers tester faller.
- Exemplen i demon ska inte ändra handlingsplanens antal: testerna räknar med åtta åtgärder.
- Tabeller på mobilen: göm kolumner med `hidden md:table-cell` och visa samma uppgift under titeln, så
  att läget alltid syns utan att dra i sidled.
- Ett test som behöver ändra handlingsplanen eller guiden lägger upp ett eget företag på ägarsidan
  (e2e/guide.spec.ts), i stället för att ändra i demon.
- Spara inte om en rad som inte har ändrats: varje sparning ger en rad i ändringsloggen.
- Skriptet som lägger upp testföretaget (scripts/e2e-local.sh) använder paketet Bara dokumenten: ett
  nytt företag börjar aldrig helt utan moduler.
- Webbläsartesterna räknar dagar från när demon lades in (*Inom 4 dagar*). Körs de över midnatt svensk
  tid faller ett par av dem utan att något är fel: kör om.
- En ny rubrik eller ett nytt fält på en sida kan krocka med `getByLabel` i äldre tester (*Företag* på
  ägarsidan): kör hela sviten när en sida som andra tester använder får nya delar.
- Det som läggs in i demon körs vid varje bygge mot databasen hos Neon, där varje anrop tar tid: lägg in
  många rader med ett anrop (`createMany`), och kontrollera alltid att Vercels bygge går igenom efter en
  ändring i demon. Lokalt märks det inte.
- `getByLabel("Roll")` hittar också kryssrutor vars text innehåller ordet (*kontroller*): peka ut fältets
  id i formulär med många kryssrutor.
- Ett mönster som `/\/reports\/[a-z0-9]+$/` stämmer också på `/reports/new`: vänta på sidans rubrik innan
  adressen till det nya sparas i ett test.
- En modul som fyller i något i demon kan ändra vad guiden visar där (frågor som appen besvarar själv):
  kör guidens tester när demon får nytt innehåll.
- `page.getByRole("alert")` hittar också Next.js egen ruta som läser upp sidans titel: peka ut `main`
  eller formuläret först.
- `<details open={...}>` som styrs från servern fälls ihop när värdet ändras efter en sparning, men inte
  annars. Ett formulär som ska stå kvar öppet håller reda på det själv (`Fold` i
  `src/components/app/fold.tsx`).
- Databasen sorterar inte å, ä och ö som på svenska (*Städ* hamnar före *Stål*): listor med namn sorteras
  med `byName` (`src/core/sort.ts`).
- Ett formulär som fälls ut (`Fold`) är hopfällt igen efter att sidan har laddats om: ett test som går
  till en annan sida och tillbaka fäller ut det på nytt.
- Ett databastest som lämnar något försenat efter sig (en åtgärd med gammalt datum) stör påminnelsernas
  test, som går igenom alla företag: gör klart eller ta bort det i slutet av testet.
- Meningar med antal skrivs så att de stämmer för ett och för flera (*Försenade: 1.*, inte *1 är
  försenade*).
- Den som listar användare att välja bland (ansvarig, ägare) tar bara de aktiva (`active: true`). En
  läslänks användare är avstängd och kommer därför aldrig med.
- Sifferknapparna i mobilen (`inputMode="decimal"`) har inget minustecken på en iPhone: fält som kan få
  minusgrader öppnar det vanliga tangentbordet (`inputMode="text"`), och värdet läses med `parseValue`.
- En `<fieldset>` med kortets ram får sin `<legend>` mitt på kanten: lägg kortet (`card`) utanför fältgruppen.
- En modul som är med från början i ett paket ändrar det som äldre tester räknar hos nya företag och i
  demon: antalet moduler, guidens frågor (demon svarar Ja på allt i de tre första områdena) och filerna i
  revisionsmappen. Räkna med att rätta siffrorna i `modules`, `guide` och `folder`.
- En rutin eller punkt vars rubrik skiljer sig mellan paket ska ha olika nycklar: ändringsloggen slår upp
  rubriken på nyckeln utan att veta vilket paket företaget har.
- En regel kan ha ändrats sedan den gamla appen byggdes (skollagen om kränkande behandling ändrades den
  1 augusti 2026): läs källan på nytt, och lita inte på det som står i källappens dokumentation.
- Det som är känsligt (ärenden om barn) döljs också i ändringsloggen (`hidden` i modulens `audit`) och i
  revisionsmappen: annars läcker texten ut den vägen, till fler än dem som får se sidan.
- En sida utan inloggning visar aldrig var en barngrupp är just nu (utflykter som pågår): det som ska gå att
  fortsätta på utan inloggning knyts till mobilen med en nyckel som bara finns där, och bara hashen sparas.
- Ett fält som bara finns i formuläret ibland (förklaringen när antalet inte stämmer) måste få saknas i
  schemat (`.default("")`): annars går det vanliga fallet inte att spara, och bara webbläsartestet ser det.
- En ruta som sparas direkt (Att göra på ett ärende) ska byta läge i webbläsaren genast, och rättas efter
  servern efteråt: annars känns den seg, och Playwrights `check()` ser ingen ändring.
- Det som bara ska kommas ihåg till nästa gång (vilken enhet personen senast valde) läggs i en kaka, inte i en
  loggad tabell: annars blir varje klick en rad i ändringsloggen.
- Det som gäller hela företaget (en modul som slås på) ska göras på alla enheter, inte bara den man står på.
- Vercel släpper inte igenom mer än cirka 4 MB i en förfrågan: större filer laddas upp direkt från
  webbläsaren till fillagringen, med ett tillstånd från servern, och servern kontrollerar efteråt att filen
  finns. Det som bara finns i drift (fillagringen) får en ersättare för testerna, bakom samma funktioner.
- En tidpunkt (`now`, `createdAt`) visas som dag med `dayKey` (svensk tid), inte `toIso` (UTC): annars står
  gårdagens datum den första timmen efter midnatt. `toIso` är för dagar som är sparade utan klockslag
  (`fromIso`). Samma sak i testerna: räkna dagar i svensk tid, inte med `toISOString()`.
- Det en serverkomponent hämtar från en fil med `"use client"` är en hänvisning, inte värdet: en konstant som
  servern behöver (ett kaknamn) ligger i en egen fil utan `"use client"`.
- På mobilen är menyn hopfälld bakom en knapp. Webbläsartesterna kör med den utfälld (kakan `qms_menu` i
  `playwright.config.ts`); ett test som ska pröva knappen sätter kakan till något annat.
- Databastesterna delar databas och körs en fil i taget. Ett riktigt företag kan inte tas bort, så
  testerna skapar demoföretag för det som ska städas efteråt.

## Inte i appen

Scheman, lön och bokföring, kopplingar till andra system (Slack, Teams, affärssystem), en egen
ordbehandlare, AI som skriver långa dokument och AeroCleans driftdelar (flyg, tvätt, rekrytering).
