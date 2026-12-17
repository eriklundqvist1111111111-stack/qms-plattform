# Planen i steg

Förslag december 2026. Varje steg blir något som går att visa och använda, och en egen PR.
Skissen: https://claude.ai/artifact/DnQYbG7QbQvXhBonvGHgom

## Bakgrund

Det finns redan fem appar som löser samma sorts problem: AeroClean, förskoleappen, kök-appen, qms-appen
och avvikelse-appen. Kök-appen och qms-appen är kopior av förskoleappen som har anpassats. Det gick
fort att komma igång, men varje förbättring måste nu göras på flera ställen, och en ny bransch betyder
en ny app att sköta.

Den här appen samlar det bästa i en kodbas. Det som skiljer kunderna åt är vilka **moduler** som är
påslagna och vilket **branschpaket** de valde, inte vilken app de har.

## Målet

Ett kvalitetssystem som ett litet företag faktiskt använder varje vecka utan att någon tjatar, och där
det som en revisor eller inspektör frågar efter uppstår av sig själv.

Det som ska göra appen bättre än de som finns:

1. **Den säger vad som ska göras.** Inget tomt arkiv: högst tre saker att göra först.
2. **Den växer med företaget.** Från två moduler till alla, utan att byta system.
3. **Rapport på 20 sekunder** via QR-kod, utan inloggning och utan täckning.
4. **Revisionsklar utan extra arbete.** Varje krav visar sitt underlag, och loggen går inte att ändra.
5. **Färdigt innehåll per bransch.** Ingen börjar med tomma mappar.

## Tre företag som appen ska passa

| Företag | Påslaget | Vad de ser |
| --- | --- | --- |
| Labbet med 12 anställda som i dag har en Excel-fil | Dokument och rutiner, Året | Fyra menyval. Vilka dokument som ska ses över, och när internrevisionen är. På engelska. |
| Kaféet med 8 anställda | Paketet Kök: loggar, rapporter, kontroller, risker, arbetsmiljö, brandskydd, kompetens, leverantörer, allergener, tillsyn | Det kommunens inspektör frågar efter, och temperaturer via QR-kod. |
| Verkstaden med 25 anställda inför ISO 9001 | Dokument, avvikelser, kontroller, risker, arbetsmiljö, brandskydd, kompetens, leverantörer, utrustning, revision | Kundreklamationer, kalibrering och krav för krav med underlag. |

Störst: ett företag med flera enheter har allt ovan plus en översikt över alla enheter.

## Tre lager

1. **Grunden** är alltid på: inloggning och roller, företag och enheter, översikten, handlingsplanen,
   påminnelser, QR-ingången, ändringsloggen och export.
2. **Byggklossarna** är de få delar som allt byggs av: åtgärd, rapport, kontroll, logg, dokument,
   register med datum, frågelista och årshjul.
3. **Moduler och branschpaket.** En modul är byggklossar med ett syfte. Ett branschpaket väljer moduler
   och fyller dem med färdiga frågor, checklistor, mallar och ord.

Mer om klossarna, modulerna och paketen: docs/moduler.md.

## Byggordning

### Steg 1 – Grunden (klart december 2026)

Hur det fungerar: docs/grunden.md och docs/andringslogg.md. Köra och testa: docs/drift.md.

Hämtat från förskoleappen (inloggning, spärren, handlingsplanen, översikten, demon och testerna) och
qms-appen (ändringsloggen).

- **Inloggning** med e-post och lösenord, inbjudan med länk, spärr efter fem fel.
- **Företag och enheter.** Ett litet företag har en enhet och märker inget av det.
- **Roller:** Ansvarig, Personal, Skyddsombud och Läsare (ser allt men ändrar inget).
- **Spärren** som håller isär varje enhets data, med tester.
- **Ändringsloggen** (`/log`) som databasen skriver själv och som inte går att ändra, på alla tabeller
  från början, med knappen *Kontrollera loggen*.
- **Modulerna:** sidan *Moduler* under inställningarna, där den ansvariga slår på och av. Menyn visar
  bara det som är på, och en avstängd moduls sidor finns inte. (Exempelmodulen som visade hur det
  fungerar togs bort när den första riktiga modulen kom i steg 2.)
- **Översikten** (`/overview`, *Gör det här först*, högst tre saker, och *Snart*) och **handlingsplanen**
  (`/plan`: öppna, mina, försenade, klara).
- **Inställningar** (`/settings`): företagets och enhetens namn, språket, användarna och det egna kontot.
- **Svenska och engelska**, valt per företag.
- Utseendet enligt designsystemet **Skyld app workshop**: glasmeny, rubrikfält med toning och mjuka
  former i bakgrunden. **Kundens eget utseende** med samma layout (docs/utseende.md): den ansvariga
  väljer ett färdigt förslag eller egna färger och typsnitt, och appen ser till att texten går att läsa.
- Demoföretaget *Lindqvist Mekaniska* med en person per roll.
- Tester på dator och mobil, och kontrollen på GitHub.

Inte med än: fler enheter i samma företag och att byta enhet (steg 12), e-post (steg 5), kundens
logotyp (steg 2), och att modulerna lägger egna saker överst på översikten (kommer med den
första riktiga modulen).

Kunden märker: det går att logga in, lägga till åtgärder och bjuda in en kollega.

### Steg 2 – Dokument och rutiner, och Året

Hämtas från qms-appen. Steget byggs i delar, en PR per del.

**2a – Dokumentregistret (klart december 2026).** Hur det fungerar: docs/dokument.md.

- **Registret:** ID, titel, område, typ, ägare, var filen finns, version, signerat datum och datum för
  granskning. En ny version gör den förra ersatt men tar aldrig bort den.
- **Översikten** visar försenade granskningar överst och de fem närmaste under *Kommande granskningar*.
  Menyn visar hur många som brådskar, och sökfältet i menyn söker bland dokumenten.
- **Företagets egna områden och typer.**
- **Modulernas krokar** i grunden: en modul kan lägga saker överst på översikten, visa en egen del där,
  en siffra i menyn, egna meningar i ändringsloggen och egna exempel i demon (docs/moduler.md).

**2b – Året (klart december 2026).** Hur det fungerar: docs/aret.md.

- **Återkommande aktiviteter** (skyddsrond, internrevision, ledningens genomgång) med intervall, nästa
  datum, ansvarig och anteckning.
- **Markera som gjord:** nästa gång räknas från dagen då den gjordes, och historiken sparas.
- **Översikten** visar försenade aktiviteter överst och de fem närmaste under *Året*. Menyn visar hur
  många som är försenade.
- **Varningstiden** (30 dagar från början) flyttade till *Inställningar* och gäller nu åtgärderna,
  dokumenten och Året.

**2c – Excel (klart december 2026).** Hur det fungerar: docs/excel.md.

- **Läsa in** en Excel-lista med dokument. Appen visar först vad som kommer in och vilka rader som har
  fel, och inget sparas förrän den ansvariga godkänner.
- **Ta ut** dokumentregistret och Året till Excel. Det som tas ut går att läsa in igen.
- En tom **mall** med rätt rubriker.

**2d – Filer och logotyp.**

- **Uppladdning av filer som ett val per kund (klart december 2026),** avstängt från början. De flesta
  kunder med känsliga uppgifter behåller filerna själva, och då står bara platsen i registret. Kunden som
  vill laddar upp filen till versionen. Filerna ligger i Vercel Blob, privat och i Frankfurt
  (docs/dokument.md).
- **Kundens egen logotyp (klart december 2026):** laddas upp under *Utseende* och visas i menyn
  (docs/utseende.md). Kundens färger finns sedan steg 1.

Kunden märker: en Excel-fil med dokument går att lämna. **Efter det här steget kan en första kund flytta in.**

### Steg 3 – Avvikelser och rapporter

Hämtas från förskoleappen (QR-sidan, kön utan täckning, bilderna) och avvikelse-appen (stegen,
engångslänken). Steget byggs i två delar.

**3a – Rapportera och följ ärendet (klart december 2026).** Hur det fungerar: docs/avvikelser.md och
docs/platser.md.

- **En QR-kod per plats,** med skylt att skriva ut. Fota, skriv en mening och skicka, utan inloggning.
- **Ärendet går i steg:** ny, pågår, väntar på kontroll och klar. Grundorsak och kontroll krävs först när
  ärendet stängs.
- **Åtgärderna hamnar i handlingsplanen,** med ärendet som källa.
- **Översikten och menyn** visar nya ärenden.
- Gräns för hur ofta något kan skickas in via QR.

**3b – Resten (klart december 2026).**

- **Utan täckning:** rapporten sparas i mobilen och skickas när nätet är tillbaka.
- **Kundreklamation** som egen ingång, med kund och ordernummer.
- **Engångslänk** till den som åtgärdar, till exempel en hantverkare utan inloggning.
- Företaget väljer om en annan person än den som åtgärdade ska stänga ärendet.
- Ärendets nummer återanvänds aldrig.

### Steg 4 – Kontroller och ronder (klart december 2026)

Hämtat från förskoleappen och kök-appen (kontrollerna). Hur det fungerar: docs/kontroller.md.

- **Checklistor i mobilen:** OK, Brist eller Gäller inte. En brist blir en avvikelse med bild om den
  modulen är på, annars en åtgärd i handlingsplanen.
- **Kontrollerna syns i Året** och på översikten, och säger till när det är dags.
- **Via QR-koden utan inloggning,** för de kontroller som är upplagda för det.
- **Protokoll** att skriva ut, som aldrig ändras.

**Efter steg 4 finns det som Geminis förslag kallade första versionen:** dokument, avvikelser och
kontroller på en gemensam grund.

### Steg 5 – Påminnelser med e-post (klart december 2026)

Hämtat från förskoleappen. Hur det fungerar, och hur e-posten sätts upp: docs/paminnelser.md.

- **Påminnelse** tre dagar innan något ska vara klart och dagen efter att det blev försenat: åtgärder,
  granskningar, aktiviteter i Året och kontroller.
- **Veckans sammanfattning** på måndag morgon, och ett mejl när en rapport kommer in via en QR-kod
  (utan rapportens text).
- **Var och en väljer själv** vad den vill ha. Allt loggas, så att inget skickas två gånger.
- Skickas via Resend. Utan e-posttjänst skickas inget, men det som skulle ha skickats syns.

### Steg 6 – Branschpaket och Kom igång-guiden (klart december 2026)

Hämtat från förskoleappen och kök-appen (guiden). Hur det fungerar: docs/guiden.md och docs/moduler.md.

- **Paketets form:** vilka moduler som är på från början, guidens frågor, och det modulerna fylls med:
  områden och typer för dokumenten, förslag på aktiviteter i Året och färdiga checklistor till
  kontrollerna. Riskfrågor, mallar och ord kommer med modulerna som behöver dem (steg 7 och framåt).
- **Kom igång-guiden:** frågor med Ja, Nej och Vet inte. Nej och Vet inte blir åtgärder. Frågor som
  appen själv kan se svaret på besvaras av sig själva, och åtgärden bockas av.
- **Ett nytt företag väljer paket när det läggs upp,** på ägarsidan eller med skriptet.
- Första paketen: *Allmänt företag* (36 frågor) och *Bara dokumenten* (6 frågor).

### Steg 7 – Risker, arbetsmiljö och brandskydd (klart december 2026)

Hämtas från förskoleappen och kök-appen. Byggs i tre delar, en modul i taget.

**7a – Risker (klart december 2026).** Hur det fungerar: docs/risker.md.

- **Riskbedömning med paketets frågor,** och egna risker. Nivån räknas ut ur sannolikhet och konsekvens.
- **Hög risk kräver åtgärd, ansvarig och datum.** Åtgärden hamnar i handlingsplanen.
- **Genomgången** sparas en rad per gång, och appen säger till när den ska ses över igen.
- **Utskriften** är den skriftliga riskbedömningen.
- Paketet Allmänt företag har 35 frågor i sex områden.

**7b – Arbetsmiljö (klart december 2026).** Hur det fungerar: docs/arbetsmiljo.md.

- **Policyn** i fem delar med förslag på text. Den ansvariga fastställer, och den ses över varje år.
- **Uppgiftsfördelningen:** vem som har fått vilka uppgifter. Personen kvitterar i appen, eller skriver
  under på en utskrift.
- **Skyddsombudet:** eget, regionalt eller inget.
- **Den årliga uppföljningen:** tretton punkter, och en brist blir en åtgärd.
- Guiden besvarar fyra frågor själv när delarna är på plats.

**7c – Brandskydd (klart december 2026).** Hur det fungerar: docs/brandskydd.md.

- **Så har vi det:** vem som ansvarar för vad, utrustningen, återsamlingsplatsen, reglerna och
  utbildningen.
- **Utrymningsövningar** sparas en rad per gång, med vad som fungerade och vad som ska bli bättre.
- Kontrollen görs med en checklista i Kontroller.
- **Allvarliga olyckor och tillbud** markeras som anmälda till Arbetsmiljöverket på avvikelsen
  (docs/avvikelser.md).

### Steg 8 – Kompetens, leverantörer och utrustning

Delvis nytt. Alla tre byggs på samma kloss: ett register där varje sak har ett datum som går ut
(`src/core/expiry.ts`). Steget byggs i tre delar, en modul och en PR i taget.

**8a – Kompetens (klart december 2026).** Hur det fungerar: docs/kompetens.md.

- **Personalen** som en egen lista: alla behöver inte en inloggning.
- **Kompetenserna** med giltighetstid, och om alla ska ha dem. Sex förslag att börja från.
- **Kurser och intyg** registreras för flera personer på en gång. Det som har gått ut hamnar överst på
  översikten.
- **Introduktionen** för den som är ny: nio punkter att bocka av.

**8b – Leverantörer (klart december 2026).** Hur det fungerar: docs/leverantorer.md.

- **Registret** över de företaget köper av. De viktigaste märks ut.
- **Intyg och avtal** med slutdatum. Filerna ligger kvar hos företaget.
- **En bedömning en gång om året** av de viktiga: fem punkter och ett omdöme. En anmärkning kan bli en åtgärd.
- **Avvikelser per leverantör:** ett ärende kan gälla en leverantör, när båda modulerna är på.
- Modulen slås på för sig: den är inte med från början i Allmänt företag.

**8c – Utrustning och kalibrering (klart december 2026).** Hur det fungerar: docs/utrustning.md.

- **Registret** över mätverktyg, maskiner och fordon, med märkning, plats och ansvarig.
- **Det som görs regelbundet:** kalibrering, service och besiktning, med eget intervall per utrustning.
- **Spärren:** det som är märkt så spärrar utrustningen när det har gått ut, blev underkänt eller aldrig
  har gjorts. Spärren syns i appen och via platsens QR-kod, utan inloggning.
- **Avvikelser per utrustning,** på samma sätt som per leverantör.
- Modulen slås på för sig: den är inte med från början i Allmänt företag.

### Steg 9 – Revision och tillsyn

Hämtas från förskoleappen (Tillsynsklar). Idén att varje krav visar sitt underlag kommer från AeroClean.
Steget byggdes i fem delar, en PR i taget.

**9a – Kravlistor (klart december 2026).** Hur det fungerar: docs/revision.md.

- **Varje krav visar underlaget från modulerna** och läget: i ordning, se över eller brist. Alla moduler
  kan visa underlag.
- **Egen bedömning** för det appen inte kan se, med var underlaget finns. Den gäller i ett år.
- **En brist kan läggas i handlingsplanen,** och listan går att **skriva ut** till en revisor eller inspektör.
- Första listan: **Systematiskt arbetsmiljöarbete** (AFS 2023:1), som gäller alla med anställda.

**9b – ISO 9001 och val av listor (klart december 2026).**

- **ISO 9001:2026 som kravlista:** 31 krav i avsnitt 4–10, sammanfattade med egna ord. Avsnitten och
  det som är nytt mot 2015 är kontrollerat mot SIS och ackrediteringsorganens övergångsdokument.
  Standardens kravtext är inte läst: listan ersätter inte standarden.
- **Val av listor:** en standard är ett val, en lag är med från början.
- **Kundreklamationer** är ett eget underlag.

**9c – Läslänken till revisorn (klart december 2026).** Hur det fungerar: docs/grunden.md.

- **En tidsbegränsad inloggning som läsare,** utan eget konto. Den ansvariga skapar länken, som visas en
  gång, och kan återkalla den.
- **Varje gång den öppnas står det i ändringsloggen.**
- Länken hör till grunden (Inställningar), så den finns även utan modulen Revision.

**9d – Revisionsmappen (klart december 2026).** Hur det fungerar: docs/revision.md.

- **Allt för en period som en mapp att ladda ner:** kravlistorna, en Excel-fil för varje del av appen
  som är på, handlingsplanen och ändringsloggen.
- **Registren visar läget i dag, händelserna gäller perioden.**
- Bara den ansvariga kan ladda ner mappen. Filerna som företaget har hos sig själv finns inte i den.

**9e – Ledningens genomgång (klart december 2026).** Hur det fungerar: docs/revision.md.

- **Dagordningen fylls med siffrorna från appen,** samma underlag som kravlistorna visar. Punkterna
  följer ISO 9001:2026, avsnitt 9.3.2.
- **Besluten blir åtgärder i handlingsplanen,** och nästa genomgång visar vilka som blev gjorda.
- **Protokollet sparas som det blev** och går att skriva ut. Det läses av den ansvariga och läsaren.
- Genomgången är underlag för kravet 9.3 i ISO-listan, och nästa står i Året.

**Steg 9 är klart.** Hela steget:

- **Kravlistor** som ligger ovanpå modulerna: ISO 9001, arbetsmiljöföreskrifterna och det kommunen
  frågar efter. Varje krav visar underlaget från modulerna: i ordning, se över eller brist.
- **Läslänk till revisorn** som gäller en viss tid.
- **Revisionsmappen:** allt för en period som en mapp att ladda ner.
- **Ledningens genomgång:** dagordningen fylls med siffrorna från modulerna, och besluten blir åtgärder.

### Steg 10 – Loggar och paketet Kök

Hämtas från kök-appen. Steget byggs i delar, en PR i taget.

**10a – Loggar (klart december 2026).** Hur det fungerar: docs/loggar.md.

- **Mätpunkter med gränser,** för vilka mätvärden som helst. Sorterna och gränserna är innehåll.
- **Loggas i appen eller via platsens QR-kod,** utan inloggning: alla platsens mätpunkter i ett formulär.
- **Utanför gränsen blir en åtgärd som brådskar,** och den bockas av när nästa värde är inom gränsen.
- Mätvärdena är med i revisionsmappen, i kravlistornas underlag och i ledningens genomgång.

**10b – Paketet Kök (klart december 2026).** Vad det innehåller och källorna: docs/kok.md.

- **Kyl, frys och varmhållning** med Livsmedelsverkets riktvärden som regler: gränsen kan göras strängare
  men inte mildare.
- **Guidens frågor, riskbedömningen och checklistorna** för ett kök, hämtade från kök-appen.
- **Kravlistan Egenkontroll för livsmedel,** med underlag från loggarna, kontrollerna och kompetensen.
- **Kontroller kan göras varje dag,** som att öppna och stänga köket. De blir aldrig försenade.

**10c – Loggar utan täckning, och utskriften (klart december 2026).** Hur det fungerar: docs/loggar.md.

- **Utan täckning** sparas mätvärdena i mobilen och skickas när nätet är tillbaka, med tiden då de mättes.
- **Utskrift** av loggen för de senaste trettio dagarna, till exempel till en inspektör.
- Kön i mobilen är nu en byggkloss som rapporterna och loggarna delar på.

**10d – Allergener (klart december 2026).** Hur det fungerar: docs/allergener.md.

- **Rätterna med de 14 allergenerna,** och en kontroll av hela listan var tredje månad och när menyn ändras.
- **Gästerna ser listan via en QR-kod** eller på papper, och köket får ett kort att sätta upp.
- Listan är underlag i kravlistan för livsmedelskontrollen, och besvarar guidens fråga.

**10e – Leveranser (klart december 2026).** Hur det fungerar: docs/leveranser.md.

- **Mottagningskontrollen** i appen eller via platsens QR-kod, utan inloggning och utan täckning.
- **Det som inte stämmer blir en avvikelse,** som gäller leverantören när den finns i registret.
- **Leverantörens sida visar leveranserna,** och hur många som hade en anmärkning det senaste året.
- I ett kök mäts kylvaror och frysvaror. I andra företag är det en ankomstkontroll utan mätvärden.

Steg 10 är därmed klart. Krisplanens rutiner byggs i steg 11, eftersom förskolan behöver samma sak.

### Steg 11 – Paketet Förskola

Steget är delat i delar, som steg 10:

**11a – Krisplanen (klart december 2026).** Hur det fungerar: docs/krisplan.md.

- **Rutiner steg för steg och en telefonlista,** som går att öppna utan täckning och skriva ut.
- **Fastställs av den ansvariga** och gås igenom med personalen en gång om året.
- Rutinerna är innehåll: köket har sju, och Allmänt företag tre. Förskolans kommer med paketet.

**11b – Paketet Förskola (klart december 2026).** Vad det innehåller och källorna: docs/forskola.md.

- **Guidens frågor, riskbedömningen, checklistorna** för brandskyddet och gården, och krisplanens fem
  rutiner, hämtade från förskoleappen.
- **Kravlistan Inför tillsyn:** det kommunen, räddningstjänsten och Arbetsmiljöverket frågar efter.
- **Inga uppgifter om barn:** appen varnar när något i en rapport ser ut som ett barns namn, och byter
  det mot barn A med ett tryck.

**11c – Det som bara förskolan har.** Fyra olika saker, som byggs var för sig:

- **Kränkande behandling (klart december 2026):** rapporten, det som anmäls till huvudmannen och utreds
  i steg, och årets plan. Hur det fungerar: docs/krankande-behandling.md.
- **Utflykter (klart december 2026):** utflyktsmål med en kort riskbedömning, kontroll före avfärd och
  räkning av barnen vid hemkomst, i appen eller via platsens QR-kod. Hur det fungerar: docs/utflykter.md.

- **Listan för vikarier och nya (klart december 2026):** introduktionens punkter via platsens QR-kod, utan
  inloggning. En utbyggnad av Kompetens som alla paket kan slå på (docs/kompetens.md).

- **Rapportens sorter (klart december 2026):** förskolans rapporter har sorterna barnolycka, personalolycka
  och trasigt eller farligt, var och en med det som ska göras efteråt. Spärren mot namn finns också när
  ärendet åtgärdas och i handlingsplanen (docs/avvikelser.md, docs/forskola.md).

Steg 11c är därmed klart.

Hämtas från förskoleappen: kränkande behandling, utflykter, gården, spärren mot barns namn, krisplanen
och vikarierna. Krisplanen blir en modul som köket också använder (kök-appens rutiner för brand,
allergisk reaktion, matförgiftning, hot och rån, strömavbrott, vatten och återkallade varor).

### Steg 12 – Flera enheter och behörighet per roll

Hämtas från förskoleappen (flera förskolor). Behörighet per roll och modul är en idé från AeroClean.

Fyra delar, som byggs var för sig (bestämt december 2026: enheterna först, behörigheten sist):

- **12a – Flera enheter (klart december 2026):** den ansvariga lägger till en enhet och byter mellan sina
  enheter. Varje enhet har sina egna uppgifter. Hur det fungerar: docs/grunden.md.
- **12b – Alla enheter på en sida (klart december 2026):** läget på varje enhet, de som behöver hjälp
  först, och en samlad lägesrapport att skriva ut. Hur det fungerar: docs/grunden.md.
- **12c – Gemensamma underlag (klart december 2026):** checklistor, dokumentregistret och
  arbetsmiljöpolicyn kopieras från en enhet till de andra, utan att något skrivs över. Hur det fungerar:
  docs/grunden.md.
- **12d – Behörighet per roll (klart december 2026):** för varje roll och modul väljer den ansvariga Ser
  inte, Ser eller Arbetar. Hur det fungerar: docs/grunden.md.

Steg 12 är därmed klart, och med det de tolv stegen i planen.

## Nästa: två nivåer, Enkel och Utökad

Bestämt i december 2026 (docs/beslut.md). En del av appen kan ha två nivåer, som företaget väljer under
*Inställningar → Moduler*. **Enkel** är det som finns i dag och ska vara kvar som det är, för små företag som
vill komma igång. **Utökad** lägger till det som större och mer granskade kunder frågar efter, till exempel
inom flyg och hos nystartade bioteknikföretag. Samma uppgifter i båda nivåerna: en kund som byter upp
behåller allt.

Byggs i den här ordningen, ett steg per PR:

1. ~~**Avvikelser, Utökad, del 1**~~ Klart (docs/avvikelser.md, *Nivån Utökad*): nivåvalet som byggkloss, typ av händelse (riskobservation, tillbud,
   allvarligt tillbud, olycka, allvarlig olycka, avvikelse, kundklagomål), allvarlighet som styr slutdatum,
   klassning som ett eget steg, och Avfärda. QR-rapporten är lika enkel i båda nivåerna.
2. ~~**Avvikelser, Utökad, del 2**~~ Klart (docs/avvikelser.md, *Utredning* och *Uppföljning*): utredning med fem varför, orsakskategori, och uppföljning efter 14 dagar
   (*Fungerade åtgärden?* Nej skickar ärendet tillbaka till utredning).
3. ~~**Avvikelser, Utökad, del 3**~~ Klart (docs/avvikelser.md, *Koppling till riskerna*): koppling till riskerna när modulen Risker är på (krävs inte), och
   återkommande och liknande ärenden.
4. ~~**Dokument, Utökad, del 1**~~ Klart (docs/dokument.md, *Nivån Utökad: fyra ögon*): fyra ögon (en skriver, en annan ansvarig godkänner), stegen Utkast → På
   granskning → Godkänd → Gällande → Ersatt, orsak till ändringen, och underskrift med lösenord. Ingen
   uppladdad fil krävs.
5. ~~**Dokument, Utökad, del 2**~~ Klart (docs/dokument.md, *Gäller från ett datum* och *Vem ska läsa*): gäller från ett datum, läst före giltighet, och vem som ska läsa.
6. ~~**Dokument, Utökad, del 3**~~ Klart (docs/dokument.md, *Externa dokument*, *Dra in ett dokument*, *Hur länge gamla versioner sparas* och *Okontrollerad kopia*): utskrifter märkta *Okontrollerad kopia*, dra in ett dokument, hur länge gamla
   versioner sparas, och externa dokument.

Därefter, om en kundgrupp frågar efter det:

- **Risker, Utökad:** matris 5×5, ägare per risk, risk före och efter åtgärd, och hur ofta risken ses över.
- **Kompetens, Utökad:** krav per roll, överblick över vad som saknas, och att en utbildning godkänns av
  någon annan.
- **Utrustning, Utökad:** kalibrering med mätvärde och gräns, och en avvikelse av sig själv när något är
  utanför gränsen.
- **Leverantörer, Utökad:** godkännande innan en leverantör får användas, och poäng i bedömningen.

Tumregel: en utökad nivå byggs först när en riktig kundgrupp frågar efter den. Varje nivå är en del till att
testa och förklara. Brand, krisplan, utflykter, allergener, loggar, leveranser, kränkande behandling och Året
behöver inte två nivåer.

### Nya moduler att bygga

- **Internrevision.** Planera revisioner, skriv fynd, och låt varje fynd bli en avvikelse. Krävs av ISO 9001
  (avsnitt 9.2) och är vanligt inom flyg. Liknar Kontroller, men är en egen sak.
- **Ändringshantering.** Del 1 är klar (docs/andringar.md): förslag, bedömning med fasta frågor och godkännande
  av en annan ansvarig. Kvar: genomförande, uppföljning och revisionsmappen. En planerad ändring bedöms, godkänns och följs upp innan den görs (inom flyg ofta
  kallat *Management of Change*). Knyter ihop dokument, risker och utbildning.

Inte gjort än: incidentrapporten med PDF och trender för avvikelser. De väntar tills flygkundernas krav är
kända.

## Senare

- Pris och betalning i appen, och att prova en modul gratis i 30 dagar. Kundens läge (prov, aktiv, pausad,
  avslutad) sköts redan från ägarsidan: docs/kunder.md.
- Flytt av kundernas uppgifter från de gamla apparna.
- ~~Kvittens på att personalen har läst ett dokument.~~ Klart (docs/dokument.md).
- Moduler som redan finns i förskoleappen: kemikalier, lokalen, personalenkäten, arbetsplatsträffen.
- QR-sidan på fler språk.
- AI som hjälper till att renskriva en rapport (finns i avvikelse-appen).
- Kopplingar till andra system, om en kund ber om det.

## De gamla apparna

Förskoleappen, kök-appen, qms-appen och avvikelse-appen lever kvar som de är tills deras paket finns
här och kunderna har flyttat. Inget ändras i dem för den här appens skull. **Labbet behåller qms-appen
tills vidare** medan den här appen byggs (bestämt december 2026). AeroClean är Sodexos eget system och
berörs inte alls.

## Pris (förslag, inte bestämt)

- Pris per företag i storleksband (upp till 15, 16–35, 36–75 anställda), inte per användare. Alla
  anställda ingår, annars tvekar chefen att bjuda in dem som ska rapportera.
- Tre nivåer plus lösa moduler. Geminis riktpriser: 590, 1 190 och 1 890 kr i månaden för det minsta
  bandet. Som jämförelse tar SAMkollen från 795 kr i månaden för 1–9 anställda.
- Revisorns läslänk kostar inget.

## Frågor att bestämma

1. **Namnet** på appen (repot heter `qms-plattform` tills vidare).
2. ~~**Första kunden:**~~ Bestämt: labbet behåller qms-appen tills vidare. Vem som flyttar in först
   bestäms senare.
3. **Andra paketet:** Kök (finns färdigt att hämta) eller verkstaden mot ISO 9001 (nytt, men närmast
   det Gemini beskrev)? Planen ovan bygger verkstadens moduler först och hämtar Kök i steg 10.
4. ~~**Dokumenten:**~~ Bestämt: registret är grunden och filerna ligger kvar hos kunden. Uppladdning
   blir ett val per kund (steg 2d).
5. ~~**Moduler per företag eller per enhet?**~~ Bestämt i steg 12a: per företag. Alla enheter har samma
   moduler.
