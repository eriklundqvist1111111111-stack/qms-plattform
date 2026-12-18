# Dokument och rutiner

Modulen `documents` (steg 2 i planen). Hämtad från qms-appen och byggd om för modulerna, enheterna,
språken och utseendet här. Koden: `src/modules/documents` och `src/app/(app)/(documents)/documents`.

## Vad den gör

Ett **register** över företagets styrande dokument: policyer, rutiner, instruktioner, blanketter. Appen
håller reda på vilken version som gäller, vem som äger dokumentet och när det ska granskas nästa gång.
**Själva filen ligger kvar hos kunden** (i deras mappar, SharePoint eller pärm). I registret står var
den finns. Se beslutet i docs/beslut.md.

## Registret (`/documents`)

- En rad per dokument med den gällande versionen. **Det som brådskar står först:** försenade, sedan
  de som ska granskas snart, sedan resten efter datum.
- Läget står alltid med ett ord: **Försenad**, **Inom 9 dagar**, **Planerad** eller **Ersatt**.
- Sök på ID, titel eller plats. Filtrera på område, typ och läge. *Visa även ersatta versioner* tar
  fram historiken i samma lista.
- Sökfältet i menyn söker i registret från vilken sida som helst.
- På mobilen står område och ägare under titeln, så att datum och läge alltid syns.

## Ett dokument (`/documents/<id>`)

| Uppgift | Regel |
| --- | --- |
| ID-nummer | Unikt i enheten. Sparas med stora bokstäver (`RUT-012`). |
| Titel | Krävs. |
| Område och typ | Väljs ur företagets egna listor. |
| Ägare | En av användarna, eller ingen. Ägaren är den som ska se till att granskningen blir gjord. |
| Var filen finns | Fri text, t.ex. *Kvalitet / Rutiner* eller en länk. |

En **version** har nummer, datum då den signerades och hur länge den gäller (6 månader, 1, 2, 3, 4
eller 5 år). **Granskas senast** räknas ut: signerad + giltighetstiden.

- **Registrera en ny version:** numret måste vara högre än det förra (`2` < `10`, `1.2` < `1.10`).
  Appen föreslår nästa nummer. Den förra versionen blir **Ersatt** från den nya versionens datum och
  finns kvar i historiken. Den tas aldrig bort.
- **Rätta den gällande versionen:** för skrivfel. Ändringen syns i ändringsloggen.
- **Ta bort dokumentet:** bara den ansvariga, och ID-numret skrivs in för att bekräfta. Det som togs
  bort står kvar i ändringsloggen.

## Områden och typer (`/documents/settings`)

Bara den ansvariga. Företaget har sina egna **områden** (t.ex. Kvalitet, Arbetsmiljö) och **typer**
(Policy, Rutin, Instruktion, Blankett, Manual). När modulen slås på första gången läggs förslagen från
företagets branschpaket in (docs/moduler.md), på företagets språk, så att det går att börja direkt.
Har paketet inga förslag används modulens egna. De går att byta namn på, och det som inte används
går att ta bort.

Hur långt i förväg ett dokument visas som *Snart* styrs av enhetens **varningstid**, som står under
*Inställningar* och gäller hela appen (docs/grunden.md).

## På översikten och i menyn

- **Gör det här först:** försenade granskningar står överst, märkta *Brådskar*. Ett dokument visas med
  sitt namn, flera samlas på en rad som leder till listan med de försenade.
- **Kommande granskningar:** de fem närmaste, med ägare, datum och läge.
- **Siffran vid *Dokument* i menyn:** antalet försenade. Är inget försenat visas ingen siffra.

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare |
| --- | --- | --- | --- |
| Se registret och historiken | ja | ja | ja |
| Lägga in och ändra dokument, registrera och rätta versioner | ja | ja | nej |
| Utökad: skriva ett utkast och lämna det till granskning | ja | ja | nej |
| Utökad: godkänna eller skicka tillbaka en version (aldrig sin egen) | ja | nej | nej |
| Utökad: välja vem som ska läsa, ta bort en godkänd version som väntar | ja | nej | nej |
| Utökad: externa dokument, dra in och ta tillbaka, spartid och rensning | ja | nej | nej |
| Ta bort dokument, sköta områden och typer | ja | nej | nej |
| Kvittera att man har läst, skriva in någon utan inloggning | ja | ja | nej |
| Bestämma att ett dokument ska kvitteras, ta bort en inskriven kvittens | ja | nej | nej |

## Ändringsloggen

De fyra tabellerna (`Document`, `DocumentVersion`, `DocumentArea`, `DocumentType`) loggas av databasen
som allt annat (docs/andringslogg.md). Loggen visar meningar och namn i stället för id:
*Lade in dokumentet RUT-012 Kalibrering av mätverktyg*, *Registrerade version 4 av RUT-012*,
*Version 3 av RUT-012 ersattes*, med område, typ och ägare utskrivna.

## Demon

Sex påhittade dokument i *Lindqvist Mekaniska*: två försenade (RUT-012 med en tidigare version, och
RUT-004), ett som ska granskas om 9 dagar (INS-031) och tre planerade. Datumen räknas från dagen då
demon återställs, så att lägena alltid ser likadana ut.

## Excel

Den ansvariga kan läsa in en lista över dokument från Excel, och alla kan ta ut registret till Excel.
Länkarna står vid listan. Se docs/excel.md.

## Filer (ett val per företag)

Från början säger registret bara **var filen finns** hos företaget. Den ansvariga kan slå på
**uppladdning av filer** under *Dokument → Områden och typer* (`/documents/settings`). Då kan filen också
ligga i appen.

- **En fil per version.** Filen hör till versionen, så att det alltid går att se vilken fil som gällde.
  En ny version får en ny fil, och de äldre versionernas filer ligger kvar i historiken.
- **Vilka filer:** PDF, Word, Excel, PowerPoint, OpenDocument-text, textfiler och bilder (PNG, JPEG).
  Högst 25 MB. Inget som går att köra, och inga webbsidor.
- **Vem får vad:** den som får arbeta i Dokument laddar upp och tar bort. Alla som ser Dokument laddar ner
  (också en läsare med en läslänk). Bara den ansvariga slår på och av.
- **Gäller hela företaget,** alla enheter (`Company.fileUpload`).
- **Stängs uppladdningen av** ligger filerna kvar och går att ladda ner, men inga nya kan laddas upp.
- **Tas ett dokument eller en fil bort** visas filen inte längre i appen. Den märks som raderad i registret
  över filer och ligger kvar i lagret tills den rensas där (docs/fillagring.md). I appen går den inte att få
  tillbaka.
- **Demon** kan inte ladda upp: den delas av alla besökare.
- Revisionsmappen innehåller inte filerna, bara registret. De hämtas från dokumentens sidor.

### Var filerna ligger

I **Vercel Blob**, i ett privat filförråd i Frankfurt (`qms-dokument`, region `fra1`), samma ort som
databasen. Aldrig i databasen: där står bara vad filen heter och var den ligger (`DocumentFile`).

- **Filen hämtas alltid genom appen** (`/documents/file/<id>`), som kontrollerar att personen är inloggad,
  ser Dokument och hör till enheten. Adressen i lagringen lämnas aldrig ut, och står inte i ändringsloggen.
- **Filen laddas alltid ner** som en bilaga, och öppnas aldrig som en sida i appens namn.
- **Uppladdningen går direkt från webbläsaren till lagringen,** inte genom appen: Vercel släpper inte
  igenom mer än cirka 4 MB åt gången den vägen. Appen ger ett tillstånd (`/api/documents/upload`) som bara
  gäller en plats under den egna enhetens och versionens början, en tillåten sorts fil och högst 25 MB.
  När filen är uppe kontrollerar servern att den finns där, och kopplar den till versionen.
- Platsen har en slumpad del som inte går att gissa.
- **Lokalt och i testerna** finns inte lagringen. Då ligger filerna i en mapp (`FILE_STORE_DIR`), och
  laddas upp genom `/api/documents/upload-local`, som inte finns i drift.
- I koden: `src/core/files.ts` (lagringen), `src/core/file-rules.ts` (reglerna), `src/modules/documents/files.ts`
  och `src/app/(app)/(documents)/documents/file-parts.tsx`. Tester: `src/core/__tests__/file-rules.test.ts`,
  `document-files.db.test.ts` och `e2e/files.spec.ts`.

## Kvittens på att personalen har läst

Den ansvariga kan bestämma att ett dokument ska kvitteras, med knappen **Personalen ska kvittera dokumentet**
på dokumentets sida. Det är avstängt från början, och gäller ett dokument i taget.

- **Var och en kvitterar själv.** Alla som är inloggade och arbetar i appen (ansvarig, personal,
  skyddsombud) får en knapp på dokumentets sida: *Jag har läst och förstått version 3*. Läsare, till
  exempel en revisor, ska inte kvittera och räknas inte.
- **Det står bland det som ska göras.** Dokumentet ligger på personens översikt (*Läs och kvittera:
  POL-002 Arbetsmiljöpolicy*) tills det är kvitterat. Flera dokument samlas på en rad.
- **En ny version kvitteras på nytt.** Kvittensen gäller versionen, inte dokumentet. De gamla
  kvittenserna ligger kvar på den gamla versionen.
- **Den som saknar inloggning skrivs in.** Under *Lägg till någon utan inloggning* skriver den ansvariga
  eller personalen in ett namn, till exempel efter en genomgång på ett möte. Raden märks *inskriven*, och
  samma namn tas emot en gång per version. Bara den ansvariga kan ta bort en inskriven rad. Det man har
  kvitterat själv går inte att ta bort.
- **Sidan visar läget:** *2 av 3 har kvitterat*, vilka som har gjort det och när, och vilka som återstår.
- **Den som bara får se dokumenten** (behörighet per roll, docs/grunden.md) kan ändå kvittera: att
  kvittera är inte att ändra i registret.
- **Revisionsmappen** får filen *Kvittenser* (dag, dokument och version, titel, namn och hur) när något har
  kvitterats under perioden.
- **Ändringsloggen:** *Kim Kollega kvitterade POL-002 v2*, *Skrev in att Sara Sommarvikarie har läst POL-002
  v2* och *Tog bort kvittensen för …*.
- **Slutar dokumentet kräva kvittens** försvinner det från allas översikt. Det som redan är kvitterat
  ligger kvar.

Ingen e-post skickas och det finns ingen QR-kod för kvittens i den här versionen. I demon ska
arbetsmiljöpolicyn kvitteras: två har gjort det, en är inskriven och en återstår.

I koden: tabellen `DocumentAck` (en rad per person och version) och fältet `Document.mustRead`,
`src/modules/documents/acks.ts`, och knapparna i `file-parts.tsx`. Tester:
`src/core/__tests__/document-acks.db.test.ts` och `e2e/acks.spec.ts`.

## Nivån Utökad: fyra ögon

Dokumenten har två nivåer (docs/moduler.md, *Nivåer*). **Enkel** är allt ovan. **Utökad** väljs under
*Inställningar → Moduler* och är tänkt för små, granskade företag, till exempel nystartade företag som behöver
ordning från början och senare byter till ett större system. Appen påstår inte att den uppfyller
läkemedelsreglerna om elektroniska underskrifter (21 CFR Part 11).

Med Utökad får ingen ändra den gällande versionen ensam:

1. **Utkast.** *Ny version (utkast)* på dokumentets sida: versionsnummer, hur länge den gäller, **varför
   ändringen görs** (krävs) och vad som är ändrat. Den gällande versionen står kvar och gäller. Högst ett
   utkast per dokument åt gången.
2. **På granskning.** Den som skrev lämnar utkastet till granskning, och skriver under med sitt lösenord.
   Efter det går utkastet inte att ändra.
3. **Godkänd.** En **annan ansvarig** än den som skrev godkänner, med sitt lösenord. Versionen blir då
   gällande **samma dag**, eller dagen som står i utkastet om den är senare (se *Gäller från ett datum*),
   och den förra blir ersatt.
   Granskaren kan i stället skicka tillbaka utkastet med en rad om vad som behöver ändras.

- **Vem får godkänna:** vilken ansvarig som helst, utom den som skrev versionen. Det kontrolleras på servern,
  inte bara på sidan. Finns det bara en ansvarig säger sidan att en till behöver bjudas in.
- **Lösenordet är underskriften.** Det kontrolleras mot inloggningen (`src/core/sign.ts`). Fel lösenord räknas
  som ett misslyckat inloggningsförsök, med samma spärr. I demon finns inga lösenord som någon kan: där räcker
  det att skriva något, och sidan säger det. Underskrifterna sparas en rad per person
  (`DocumentSignature`: vem, som vad och när) och visas på den gällande versionen: *Skriven av …*, *Godkänd av …*.
- **Ingen fil krävs.** Vissa kunder vill inte ladda upp sina dokument. Den som skriver under intygar att hen
  har läst dokumentet där det finns. Har företaget slagit på uppladdning läggs filen på utkastet, innan det
  lämnas till granskning. Filen på en version som granskas eller är godkänd går inte att byta eller ta bort.
- **Ett nytt dokument** börjar också som ett utkast (version 1, orsak *Nytt dokument*). Det syns under
  *Väntar på godkännande* i registret, och kommer in i registret, i påminnelserna och bland kvittenserna
  först när det är godkänt.
- **Det går inte att registrera eller rätta en version direkt** med Utökad. Excel-inläsningen är kvar som
  förut: den är till för att lägga in dokument som redan är godkända när företaget börjar använda appen.
- **På översikten:** den som ska granska får *Godkänn RUT-001 version 2*, och den som fick tillbaka sitt
  utkast får *RUT-001 version 2 skickades tillbaka*.
- **Ändringsloggen** har en mening per steg: *Skrev ett utkast till version 2 av RUT-001*, *Lämnade … till
  granskning*, *Skickade tillbaka …*, *Godkände …*, och underskrifterna.
- **Revisionsmappens fil med registret** har fyra kolumner till: orsak till ändringen, vad som är
  ändrat, skriven av och godkänd av. De är tomma med Enkel.
- **Byter företaget tillbaka till Enkel** ligger allt kvar. Ett utkast som väntar visas fortfarande och går
  att ta bort, men inte att lämna in eller godkänna.

Allt som frågar efter *den gällande versionen* (registret, kvittenserna, påminnelserna, gemensamma underlag)
går genom `CURRENT`/`isCurrent` i `src/modules/documents/rules.ts`: godkänd och inte ersatt. Ett utkast
räknas aldrig som gällande.

I koden: fälten `DocumentVersion.stage` (`draft`, `review`, `approved`), `reason`, `changes`, `submittedAt`
och `returnNote`, tabellen `DocumentSignature`, `src/modules/documents/approval.ts`, och formulären i
`approval-parts.tsx`. Tester: `src/core/__tests__/document-approval.db.test.ts`,
`src/modules/documents/__tests__/rules.test.ts` och `e2e/documents-extended.spec.ts`.

### Gäller från ett datum, och läst före det

- **Gäller från.** Den som skriver utkastet väljer dagen versionen ska börja gälla. Dagens datum är förvalt,
  och betyder *så snart den är godkänd*. Granskaren ser dagen innan hen skriver under. Godkänns versionen
  efter den dagen gäller den från dagen den godkänns: aldrig bakåt i tiden.
- **Godkänd, gäller senare.** Är dagen längre fram väntar den godkända versionen på den (`stage` är
  `scheduled`). Den förra versionen gäller till dess, i registret, påminnelserna och revisionsmappen. När
  dagen kommer börjar den nya gälla och den förra blir ersatt samma dag. Det görs av morgonens körning
  (krokens `due`), och när någon öppnar dokumenten ifall körningen inte har gått (`start-due.ts`). I
  ändringsloggen står det som gjort av systemet: *Version 2 av RUT-001 började gälla*.
- **Läst före giltighet.** Ska dokumentet kvitteras är det den nya versionen som läses och kvitteras, från
  dagen den är godkänd. Var och en får *Läs och kvittera* på översikten med dagen den börjar gälla, och den
  ansvariga ser vilka som inte har kvitterat. **Versionen börjar gälla på dagen även om någon inte har läst**
  (användarens val): en sjukskriven ska inte kunna stoppa ett dokument. Den som kvitterade före dagen behöver
  inte göra det igen. Påminnelsen är översikten, inte ett eget mejl.
- **En ansvarig kan ta bort en godkänd version som väntar,** till exempel om datumet blev fel. Det står i
  ändringsloggen. Så länge en version väntar går det inte att börja på ett nytt utkast.

### Vem ska läsa

Från början ska alla som arbetar på enheten kvittera ett dokument som ska kvitteras. Med Utökad kan den
ansvariga välja **Bara de här personerna** och bocka i dem, under *Vem ska läsa?* i delen Kvittens. Då räknas
och påminns bara de, och bara de får knappen för att kvittera. Valet gäller dokumentet, inte versionen.
Det sparas en rad per person (`DocumentReader`); inga rader betyder alla. Byter företaget tillbaka till Enkel
gäller valet fortfarande, men går inte att ändra.

Tester för de här delarna finns i samma filer som ovan.

### Externa dokument

En standard, en lag eller leverantörens manual skrivs inte av företaget. Med Utökad kan en ansvarig bocka i
**Externt dokument** när dokumentet läggs in, och skriva vem som ger ut det (*Utgivare*). Ett externt dokument
går inte genom fyra ögon (användarens val): ingen i företaget godkänner en standard. En ansvarig lägger in
det med sin version direkt, och registrerar en ny utgåva direkt. Personal får inte lägga in eller ändra
externa dokument. Granskningsdagen är påminnelsen om att kontrollera om det har kommit en ny utgåva. Finns
uppladdning läggs filen på versionen, som i Enkel. Bara en ansvarig ändrar om ett dokument är externt.

### Dra in ett dokument

Ett dokument som inte längre används **dras in** av en ansvarig, med en orsak och lösenordet som underskrift
(användarens val: en ansvarig räcker, utan fyra ögon). Det går inte medan en ny version väntar.

- Det indragna dokumentet försvinner ur registret, påminnelserna, det som ska kvitteras och gemensamma underlag.
- Det finns kvar under *Visa även ersatta versioner*, med läget **Indraget**, och sidan visar vem som drog in
  det, när och varför. Det går bara att läsa: inga nya versioner, filer eller ändringar.
- En ansvarig kan **ta tillbaka** det. Det går också med Enkel, så att inget blir liggande.

### Hur länge gamla versioner sparas

Under *Områden och typer* (dokumentens inställningar) väljer den ansvariga hur länge ersatta versioner och
indragna dokument sparas: tills vidare (förvalt), 3, 5 eller 10 år, räknat från dagen de ersattes eller drogs
in. Historiken visar *Sparas till* på varje ersatt version.

**Inget tas bort av sig självt** (användarens val). Inställningssidan listar det som har passerat sin tid,
och en ansvarig rensar det med en knapp och en fråga. Då tas versionerna, de indragna dokumenten och deras
filer bort för gott. Ändringsloggen finns kvar. Den gällande versionen av ett dokument som används rensas
aldrig. Ett indraget dokuments versioner följer dokumentet, inte sin egen dag.

### Okontrollerad kopia

Med Utökad står det överst på en utskrift av ett dokuments sida och av registret: **Okontrollerad kopia**,
med dagen den skrevs ut och att den gällande versionen finns i systemet. Raden syns bara på papper
(`print-only` i `globals.css`). En uppladdad fil som laddas ner och skrivs ut märks inte: appen ändrar inte i
kundens filer.

I koden: fälten `Document.external`, `issuer`, `withdrawnAt`, `withdrawReason` och `withdrawnByName`,
tabellen `DocumentSettings` (`keepYears`), och `src/modules/documents/lifecycle.ts`. Tester i samma filer
som ovan.

## Inte med än

En egen ändringshistorik på dokumentets sida.

## Tester

`src/modules/documents/__tests__/rules.test.ts` (lägen, versionsnummer, indata),
`src/core/__tests__/units.db.test.ts` (spärren och demon) och `e2e/documents.spec.ts` (registret, nytt
dokument, ny version, ändra, ta bort, områden och typer, och rollerna). Varningstiden testas i
`e2e/settings.spec.ts`. `e2e/modules.spec.ts` stänger av
modulen och ser att den inte syns någonstans.
