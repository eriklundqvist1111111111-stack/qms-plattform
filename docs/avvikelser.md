# Avvikelser och rapporter

Modulen `reports` (steg 3 i planen). Hämtad från förskoleappen (QR-sidan, bilderna) och avvikelse-appen
(stegen, engångslänken), och byggd om för platserna, modulerna, språken och utseendet här. Koden:
`src/modules/reports`, `src/app/(app)/(reports)/reports`, `src/app/r/[code]`, `src/app/fix/[token]` och
`src/app/api/report`.

## Rapportera

**Via QR-kod** (`/r/<kod>`, docs/platser.md), utan inloggning:

- En mening om vad som har hänt (minst tre tecken). Det är det enda som krävs.
- Upp till tre bilder. På mobilen öppnas kameran. Bilden förminskas i mobilen (längsta sidan 1200
  punkter, JPEG) innan den skickas, så att det går fort även med dålig täckning.
- Bilderna sparas i fillagringen, inte i databasen, och visas alltid genom appen (docs/fillagring.md).
- Namn, om man vill. Det finns kvar i mobilen till nästa gång.
- Efteråt visas ärendets nummer.

**I appen** (`/reports/new`), för den som är inloggad och får skriva: samma sak, med plats att välja.

**Kundreklamation** (`/reports/new?kind=complaint`), i appen: med **kund** (krävs) och **ordernummer**.
Den går sedan i samma steg som en avvikelse, och står i listan med kundens namn.

**Leverantör.** När modulen Leverantörer är på har formuläret i appen fältet *Leverantör*, och ärendet
räknas då på leverantören (docs/leverantorer.md). Fältet går att ändra på ärendets sida under *Vad gäller
ärendet?*, till exempel för en rapport som kom in via en QR-kod: QR-sidan har inte fältet, den ska gå
fort. Är Leverantörer avstängd finns fältet inte alls. Bara leverantörer som används går att välja, och
namnet kommer från registret, inte från webbläsaren. Namnet sparas på ärendet som det var när det valdes.

**Utrustning** fungerar likadant när modulen Utrustning är på (docs/utrustning.md). Ett ärende gäller en
sak. Är bara en av modulerna på heter fältet som den (*Leverantör* eller *Utrustning*). Är båda på är det
ett fält, *Gäller*, med leverantörerna och utrustningen i var sin grupp.

### Sorter

Ett paket kan ha egna **sorter** av rapporter (`content.reports`, `src/modules/reports/content.ts`).
Förskolan har tre: *Ett barn har skadat sig*, *Jag eller en kollega har skadat sig* och *Något är trasigt
eller farligt* (docs/forskola.md). Paket utan sorter har formuläret som det alltid har varit.

- Den som rapporterar väljer sort först, via QR-koden och i appen. *Något annat* ger en vanlig avvikelse.
  Via QR-koden måste något väljas.
- En sort kan vara **utan bilder** (ett barns olycka). Då visas inte bildväljaren, och servern tar inte emot
  några bilder.
- En sort kan vara **utan Arbetsmiljöverket**: ett barns olycka anmäls inte dit, så frågan ställs inte.
- **Att göra:** varje sort har en kort lista över det som ska göras efteråt, på ärendets sida. Punkterna
  bockas av allt eftersom, av alla som kan skriva. **Ärendet går inte att stänga förrän allt är avbockat.**
- En sort kan **skrivas ut** med rader som fylls i med penna (barnets namn), för det som aldrig skrivs i
  appen.
- Sortens nyckel sparas på ärendet (`Report.kind`), och det avbockade i `Report.todoDone`. Nyckeln är unik
  bland alla paket, så ärendet behåller sin sort i listan, ändringsloggen och revisionsmappen även om
  paketet byts. Servern tar bara emot en sort som finns i företagets paket.
- Kundreklamationen är inte en sort ur ett paket: den finns för alla, i appen.

Tester: `src/modules/reports/__tests__/sorts.test.ts`, `src/core/__tests__/report-sorts.db.test.ts` och
`e2e/report-sorts.spec.ts`.

### Utan täckning

Går rapporten via QR-kod inte att skicka sparas den **i mobilen** och skickas av sig själv när nätet
är tillbaka (byggklossen `src/core/offline-queue.ts`, hämtad från förskoleappen och delad med loggarna).

- Den som rapporterar får veta att rapporten är sparad, och formuläret visar hur många som väntar.
- Kön skickas när sidan öppnas, när nätet kommer tillbaka och var 30:e sekund.
- Rapporten räknas som inte skickad när den inte kom fram, vad mobilen än säger om nätet.
- Den ligger i webbläsarens databas (IndexedDB), som rymmer bilder.
- Mobilen sätter ett id på varje rapport, så att en omsändning aldrig blir två ärenden.
- Det servern säger nej till (t.ex. en avstängd plats) tas bort ur kön.

**Personuppgifter.** Paketet kan ha en rad som står vid texten (i en förskola: inga namn eller bilder på
barn), och en spärr som varnar när något ser ut som ett förnamn och byter det mot *barn A*
(docs/forskola.md). Det gäller rapporten via QR-koden och rapporten i appen.

**Från andra moduler.** En brist vid en kontroll (docs/kontroller.md) och en leverans med anmärkning
(docs/leveranser.md) blir ärenden här, genom kroken `receiveIssue` (docs/moduler.md). Ärendet från en
leverans gäller leverantören, när den finns i registret.

## Ärendet går i steg

| Läge | Vad som händer | Vad som krävs |
| --- | --- | --- |
| **Ny** | Ingen har tagit hand om det. Syns på översikten och som siffra i menyn. | |
| **Pågår** | Någon ansvarar. | En ansvarig |
| **Väntar på kontroll** | Det är åtgärdat. | Varför det hände (grundorsaken) och vad som gjordes |
| **Klar** | Någon har kontrollerat att åtgärden fungerade. | Grundorsaken, om den saknas. Kontrollen får vara en rad, eller tom |

**Få fält när något rapporteras; grundorsak och kontroll krävs först när ärendet stängs.** Ett klart
ärende går att öppna igen, och det som skrevs står kvar.

Varje steg tas bara från rätt läge. Har någon annan hunnit före ändras inget, och den som tryckte får
veta det.

**Ärendets nummer** är löpande per enhet och återanvänds aldrig, inte ens om ärendet tas bort.

## Länk till den som åtgärdar

För den som ska åtgärda men inte har någon inloggning, t.ex. en hantverkare. På ett ärende som är nytt
eller pågår skapas en **engångslänk** (`/fix/<nyckel>`). Den visas en gång, och skickas av den som
skapade den.

- Sidan visar ärendets text, plats och bilder, och inget annat.
- Personen skriver **vad som gjordes** och **sitt namn**. Varför det hände är frivilligt.
- Ärendet går till *Väntar på kontroll*, och länken är förbrukad. Saknas grundorsaken krävs den när
  ärendet stängs.
- Länken gäller i **14 dagar**, bara medan ärendet är öppet, och en ny länk gör den gamla ogiltig. Den
  går också att ta bort.
- Bara en hash av nyckeln sparas. Ändringsloggen visar att en länk skapades och vem som åtgärdade
  (*Rör-Olle (via länk)*), aldrig nyckeln.

## En annan person ska stänga

Under *Inställningar* på avvikelsesidan (`/reports/settings`, bara den ansvariga) kan företaget kräva
att **en annan person än den som åtgärdade** kontrollerar och stänger ärendet. Det är ett vanligt krav
inför en certifiering, men svårt i ett litet företag, så det är avstängt från början. Den som åtgärdade
ser då en rad om att någon annan ska stänga. Åtgärdade någon via en länk får vem som helst som får
skriva stänga.

## Åtgärder i handlingsplanen

Från ärendet läggs åtgärder i den vanliga handlingsplanen, med ansvarig och datum. De står där med
*Avvikelser och rapporter* som källa och *Från ärende 12*, och på ärendet syns om de är klara. Tas
ärendet bort följer dess åtgärder med.

## Arbetsmiljöverket

Visas på en avvikelse (inte en kundreklamation), och bara när modulen **Arbetsmiljö** är på.

- **Var det en allvarlig olycka eller ett allvarligt tillbud?** Ja eller Nej. Tills frågan är besvarad
  står den kvar på ärendet.
- **Ja:** ärendet ska anmälas till Arbetsmiljöverket utan dröjsmål, helst samma dag. Sidan länkar till
  anmalarbetsskada.se, och ärendet står överst på översikten, märkt *Brådskar*, tills det är anmält.
- **Anmäld:** dagen (inte i framtiden) och Arbetsmiljöverkets ärendenummer sparas på ärendet.
- **Nej:** det står att ärendet inte behöver anmälas.
- Bedömningen går att göra om. Då tas anmälan bort.
- Allt står i ändringsloggen.

Det är arbetsgivaren som bedömer om händelsen är allvarlig. Är man osäker är det bättre att anmäla
(av.se, *Anmäl svåra personskador, dödsfall och allvarliga tillbud*, kontrollerat december 2026).
Appen gör inte anmälan, den håller bara reda på att den är gjord.

## Nivån Utökad

Avvikelserna har två nivåer (docs/moduler.md, *Nivåer*). **Enkel** är allt ovan. **Utökad** väljs under
*Inställningar → Moduler* och lägger till det som står här. **Att rapportera är lika enkelt i båda nivåerna:**
skillnaden ligger i hur ärendet handläggs. Upplägget följer hur AeroClean arbetar (bara idéerna, ingen kod).

### Klassning

Ett nytt ärende ska **klassas** innan något annat görs med det. Den som tar emot ärendet väljer:

| Typ av händelse | Betyder |
| --- | --- |
| Avvikelse | Något blev fel, ingen fara för människor |
| Kundklagomål | En kund har klagat. Förvalet för en kundreklamation |
| Riskobservation | En risk upptäcktes innan något hände |
| Tillbud | Det kunde ha blivit en skada |
| Allvarligt tillbud | Det kunde ha blivit en allvarlig skada |
| Olycka | Någon skadades |
| Allvarlig olycka | Allvarlig skada |

| Allvarlighet | Ärendet ska vara klart inom |
| --- | --- |
| Låg | 30 dagar |
| Medel | 14 dagar |
| Hög | 7 dagar |
| Kritisk | 1 dag |

- På ett **nytt** ärende väljs också den ansvariga, och ärendet går till *Pågår*. *Ta hand om* finns inte med
  Utökad: klassningen ersätter det steget.
- **Klart senast** räknas från dagen ärendet klassades första gången. Ändras allvarligheten räknas dagen om
  från samma dag.
- Ett ärende vars dag har gått är **Försenat**: det syns i listan, på ärendet, och överst på översikten.
- Klassningen går att **ändra** så länge ärendet är öppet.
- **Allvarligt tillbud och allvarlig olycka** besvarar frågan om Arbetsmiljöverket med Ja, om den inte redan
  är besvarad (se *Arbetsmiljöverket*).
- Ett ärende som åtgärdades via en länk innan det hann klassas ska klassas innan det kan stängas.

Dagarna per allvarlighet är fasta i den här versionen (`SEVERITY_DAYS` i `rules.ts`).

### Utredning

När ärendet är klassat och pågår heter nästa steg **Utred och åtgärda**, i stället för *Lämna till kontroll*.

- **Varför?** frågas en gång i taget, upp till fem gånger. Det första svaret krävs. **Det sista svaret är
  grundorsaken,** och sparas också som ärendets grundorsak.
- **Vad var det för sorts orsak?** krävs: kunskap eller utbildning, rutin eller instruktion, utrustning eller
  material, organisation, bemanning eller tid, lokaler eller arbetsmiljö, leverantör eller annat utifrån,
  eller annat. Sorten gör att det går att se mönster över tid.
- **Vad gjordes?** krävs, som i Enkel.
- Utredningen visas sedan på ärendet under *Utredningen*, med svaren i ordning.
- Ett ärende som åtgärdades via en länk innan det hann utredas får rutan *Utred ärendet*, och kan inte
  stängas förrän det är utrett.
- I en förskola gäller spärren mot barns namn också svaren på Varför?.

### Uppföljning

Ärendet lämnas till **uppföljning**, och läget heter då *Väntar på uppföljning*. Dagen för uppföljningen
sätts till **14 dagar** efter åtgärden. Antalet dagar ställs in under *Avvikelser → Inställningar* (1–180).

- På dagen står ärendet på översikten: *Följ upp ärende 12*.
- **Fungerade åtgärden?** *Ja* stänger ärendet, med samma krav som annars (till exempel att en annan person
  stänger, om företaget har valt det). *Nej* kräver en rad om vad som inte blev bra, och skickar ärendet
  **tillbaka till utredning**. Utredningen görs om från det som redan står där.
- Ärendet visar hur många gånger uppföljningen har visat att åtgärden inte fungerade, och vad som stod
  senast.
- Uppföljningen går att göra före dagen. Sidan säger när den är planerad.

Flödet är alltså det flygkunderna vill se: rapport, utredning, åtgärd och uppföljning.

### Koppling till riskerna

När modulen **Risker** är på har ärendet rutan *Riskregistret*. Där kopplas ärendet till en risk: någon av
de risker som är funna i riskbedömningen (svaret Nej på en fråga), eller en egen risk (docs/risker.md).

- Efter kopplingen frågar rutan **Behöver risken bedömas om?**, med en länk till riskbedömningen.
- Kopplingen går att byta och ta bort. Riskens namn sparas på ärendet som det var när det valdes.
- Risksidan har listan *Kopplat till riskerna*: ärendena, vilken risk de gäller och om de är öppna.
- **Risker krävs inte.** Är modulen av finns ingen ruta, bara en rad om att den går att slå på. Allt annat i
  Utökad fungerar som vanligt. En koppling som redan finns ligger kvar och visas igen när modulen slås på.

Avvikelserna känner inte till riskerna: kopplingen går genom kroken `references` (docs/moduler.md), så en
annan modul kan erbjuda något att hänvisa till på samma sätt. Det sparas i `Report.refKind`, `refId` och
`refName`.

### Liknande och återkommande ärenden

Ett klassat ärende visar **Liknande ärenden** från det senaste året. Två ärenden liknar varandra om de

- gäller samma sak (till exempel samma leverantör eller utrustning), eller
- är kopplade till samma risk, eller
- är samma typ av händelse och dessutom på samma plats eller med samma sorts orsak.

Ett ärende är **Återkommande** när det finns minst tre liknande, det här medräknat, inom 90 dagar. Då står det
på ärendet, med uppmaningen att se över om grundorsaken verkligen är åtgärdad. Avfärdade ärenden räknas inte.

### Avfärda

Den ansvariga kan **avfärda** ett öppet ärende som inte var en avvikelse, till exempel en rapport som
skickades av misstag. En orsak krävs. Ärendet stängs utan åtgärd och visas som *Avfärdat*, med orsaken.
Öppnas det igen är det inte längre avfärdat. I nivån Enkel finns i stället *Ta bort ärendet*.

### Byta nivå

Inget tas bort när nivån byts. Går företaget tillbaka till Enkel står klassningen kvar på ärendena där den
finns, men nya ärenden behöver inte klassas. Ärenden från tiden med Enkel är oklassade, och klassas när de
öppnas med Utökad.

### Mer

Revisionsmappen och exporten av allt har kolumnerna *Typ av händelse*, *Allvarlighet*, *Klart senast*,
*Avfärdat*, *Orsak till avfärdandet*, *Sortens orsak*, *Varför?*, *Följs upp*, *Uppföljningar som inte gick
bra* och *Hänvisar till*. Ändringsloggen skriver *Klassade ärende 12*, *Utredde ärende 12*, *Följde upp ärende 12: åtgärden
fungerade inte* och *Avfärdade ärende 12*, med orden i stället för koderna.

I koden: `Report.eventType`, `severity`, `dueDate`, `classifiedAt`, `dismissedAt`, `dismissReason`, `whys`,
`causeCategory`, `followUpAt`, `followUpNote` och `followUpTries`, och `ReportSettings.followUpDays`;
`classifyReport`, `investigateReport`, `followUpReport` och `dismissReport` i modulens åtgärder; reglerna sist
i `src/modules/reports/rules.ts`.
Tester: `src/modules/reports/__tests__/extended.test.ts` och `e2e/reports-extended.spec.ts`.

Inte med än: incidentrapporten med PDF, trender över tid, och att Återkommande syns i listan och på
översikten (i dag syns det på ärendet).

## På översikten och i menyn

- **Gör det här först:** nya ärenden att ta hand om. De räknas inte som brådskande, så något försenat
  går före (docs/grunden.md).
- **Öppna avvikelser:** de fem som väntar mest, de nya först.
- **Siffran vid *Avvikelser* i menyn:** antalet nya.

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare | Utan inloggning |
| --- | --- | --- | --- | --- |
| Rapportera via QR-kod | ja | ja | ja | ja |
| Åtgärda via en engångslänk | ja | ja | ja | ja, med länken |
| Se ärenden och bilder | ja | ja | ja | nej |
| Rapportera i appen, ta stegen, lägga åtgärder, skapa länk | ja | ja | nej | nej |
| Ta bort ett ärende, sköta platserna och inställningarna | ja | nej | nej | nej |

## Skydd

- **Enheten kommer från platsens kod**, aldrig från det mobilen skickar.
- **Högst 20 rapporter via QR på tio minuter per enhet.** Sedan får den som skickar be vänta en stund.
- **Ett dolt fält** sorterar bort robotar: de får ett vanligt svar, men inget sparas.
- **Samma rapport två gånger blir ett ärende.** Mobilen sätter ett id på rapporten, och servern känner
  igen det.
- **Bilder:** högst tre, högst 1,5 MB var, och bara PNG, JPEG och WebP. Vad filen är läses ur dess första
  byte. De visas bara för inloggade på enheten.
- **Ändringsloggen** visar varje steg i ord, och en rapport via QR står i den som rapporterades namn
  (*Kim (via QR-kod)*). Bilderna loggas inte.

## Personuppgifter

Namnet på den som rapporterar är frivilligt. Texten och bilderna kan innehålla vad som helst, så
branschpaketet ska senare kunna påminna om vad som inte får skrivas (t.ex. barns namn i förskolan).

## Demon

Tre platser (Verkstaden, Lagret, Kontoret) och sex ärenden: två nya, två som pågår (det ena en
kundreklamation), ett som väntar på kontroll och ett klart. Ärendet om plåten med fel mått gäller en av
demons leverantörer, och det om bandsågens skydd gäller bandsågen i utrustningsregistret.

## Inte med än

- Allvarlighet eller risk på ärendet (kommer med riskerna i steg 7).
- E-post när något kommer in, och att länken till den som åtgärdar skickas av appen (steg 5).
- Kundreklamation via QR-kod eller en länk till kunden. I dag läggs den in av någon som är inloggad.
- Bilder från den som åtgärdar via länk.
- Att rapportera i appen utan täckning: kön finns bara på QR-sidan.

## Tester

`src/modules/reports/__tests__/rules.test.ts` (stegen, indata, ändringsloggens meningar),
`src/core/__tests__/reports.db.test.ts` (löpnummer, dubbletter, bilder, engångslänken, spärren och
gränsen) och `e2e/reports.spec.ts` (hela vägen från QR-koden till ett stängt ärende, utan täckning,
kundreklamation, länken, inställningen, rollerna och platserna).
