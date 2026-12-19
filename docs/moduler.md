# Byggklossar, moduler och branschpaket

Appen har tre lager. **Grunden** är alltid på. **Byggklossarna** är de få delar som allt byggs av.
**Modulerna** är det kunden slår på och av, och **branschpaketen** fyller dem med innehåll.

## Grunden (alltid på)

| Del | Vad den gör |
| --- | --- |
| Inloggning och roller | E-post och lösenord. Ansvarig, Personal, Skyddsombud och Läsare. |
| Företag och enheter | Ett företag har en eller flera enheter. Varje enhets data hålls isär av spärren. |
| Översikten | *Gör det här först*: högst tre saker, det försenade först. Läget per modul. |
| Handlingsplanen | Alla åtgärder på ett ställe, med varifrån de kom. |
| Påminnelser | I översikten, och med e-post från steg 5. |
| QR-ingången | Sidor utan inloggning som fungerar utan täckning: kön i mobilen (`src/core/offline-queue.ts`) delas av rapporterna och loggarna. |
| Ändringsloggen | Databasen skriver vem, när, före och efter. Går inte att ändra. |
| Export | Allt företaget har lagt in går att ta ut. |
| Moduler | Sidan där den ansvariga slår på och av. |
| Kom igång-guiden | Frågor ur företagets paket. Nej och Vet inte blir åtgärder (docs/guiden.md). |

## Byggklossarna

| Byggkloss | Vad den är | Används av |
| --- | --- | --- |
| **Åtgärd** | Vad, ansvarig, datum, klar med kommentar, och källan | Handlingsplanen. Alla moduler skapar åtgärder. |
| **Rapport** | Något som kommer in via QR och går i steg till klart | Avvikelser, olyckor, kundreklamationer |
| **Kontroll** | Checklista i mobilen: OK, Brist, Gäller inte. En brist blir en åtgärd. | Ronder, brandskydd, egenkontroll, städning |
| **Logg** | Ett mätvärde med gräns, via QR | Temperaturer |
| **Dokument** | Version, översyn, kvittens | Rutiner, policyer, planer |
| **Register med datum** | En lista där varje sak har ett datum som går ut. Läget är Gäller, Går ut snart, Har gått ut eller tills vidare (`src/core/expiry.ts`) | Kompetens, leverantörer, utrustning, kemikalier, lokalen |
| **Frågelista** | Frågor med svar, där ett Nej blir en åtgärd eller en risk | Guiden, riskbedömningen, kravlistor, årlig uppföljning |
| **Årshjul** | Något som återkommer, med intervall och nästa datum | Året, kontrollernas schema, översyn |

## Modulerna

| Modul | Vad kunden får | Byggs av | Hämtas från | Steg |
| --- | --- | --- | --- | --- |
| Dokument och rutiner | Gällande version, granskning, historik (docs/dokument.md) | Dokument, Årshjul | qms-app | 2a, klar |
| Året | Skyddsrond, internrevision, ledningens genomgång med nästa datum och historik (docs/aret.md) | Årshjul | qms-app, forskola-app | 2b, klar |
| Avvikelser och rapporter | QR-rapport, steg till klart (docs/avvikelser.md), kundreklamation | Rapport, Åtgärd | forskola-app, avvikelse-app | 3a klar |
| Kontroller och ronder | Checklistor i mobilen, protokoll (docs/kontroller.md) | Kontroll, Åtgärd, Årshjul | forskola-app, kok-app | 4, klar |
| Risker | Riskbedömning med paketets frågor, hög risk kräver åtgärd (docs/risker.md) | Frågelista, Åtgärd | forskola-app, avvikelse-app | 7a, klar |
| Arbetsmiljö | Policy, uppgiftsfördelning med kvittens, skyddsombud och årlig uppföljning (docs/arbetsmiljo.md) | Dokument, Frågelista, Åtgärd | forskola-app | 7b, klar |
| Brandskydd | Vem som ansvarar, utrustning, regler, utbildning och utrymningsövningar (docs/brandskydd.md). Kontrollen görs i Kontroller | Dokument, Årshjul, Åtgärd | forskola-app, kok-app | 7c, klar |
| Kompetens | Personalen, kurser och intyg som går ut, och introduktionen (docs/kompetens.md) | Register med datum, Årshjul | kok-app | 8a, klar |
| Leverantörer | Register, intyg och avtal som går ut, bedömning en gång om året, och avvikelser per leverantör (docs/leverantorer.md) | Register med datum, Årshjul, Åtgärd | kok-app | 8b, klar |
| Utrustning och kalibrering | Mätverktyg, maskiner och fordon med kalibrering, service och besiktning. Spärr när det har gått ut, även via platsens QR-kod (docs/utrustning.md) | Register med datum, Årshjul, Åtgärd | ny | 8c, klar |
| Revision och tillsyn | Krav för krav med underlag, revisionsmappen och ledningens genomgång (docs/revision.md). Läslänken hör till grunden | Frågelista, Export, Åtgärd, Årshjul | forskola-app | 9, klar |
| Loggar | Mätvärden som loggas regelbundet mot en gräns, i appen eller via platsens QR-kod. Utanför gränsen blir en åtgärd som brådskar (docs/loggar.md) | Logg, Åtgärd | kok-app | 10a, klar |
| Allergener | Rätterna med de 14 allergenerna, kontroll av hela listan, och gästernas sida via QR-kod (docs/allergener.md) | Register, Årshjul | kok-app | 10d, klar |
| Leveranser | Mottagningskontrollen när en leverans kommer, i appen eller via QR-kod. En anmärkning blir en avvikelse om leverantören (docs/leveranser.md) | Kontroll, Åtgärd | kok-app | 10e, klar |
| Krisplan | Rutiner steg för steg och telefonlista, som går att öppna utan täckning och skriva ut. Fastställs en gång om året (docs/krisplan.md) | Dokument, Årshjul | forskola-app, kok-app | 11a, klar |
| Utflykter | För förskolor: utflyktsmål med risker, kontroll före avfärd och räkning av barnen vid hemkomst, också via QR-kod (docs/utflykter.md) | Checklista, Rapport | forskola-app | 11c, klar |
| Kränkande behandling | För förskolor: rapport utan barnens namn, anmälan till huvudmannen och utredning i steg, och årets plan (docs/krankande-behandling.md) | Rapport, Dokument, Åtgärd, Årshjul | forskola-app | 11c, klar |
| Flera enheter | Översikt över alla enheter, samlad lägesrapport | Översikten | forskola-app | 12 |
| Ändringshantering | En planerad ändring föreslås, bedöms med fasta frågor och godkänns av en annan ansvarig innan den görs. Det som behöver göras hamnar i handlingsplanen (docs/andringar.md) | Frågelista, Åtgärd, Årshjul | ny | klar |

Senare, när ett paket behöver dem: kemikalier, lokalen, personalenkäten, arbetsplatsträffen,
och förskolans egna (kränkande behandling, utflykter, gården).

## Hänvisningar mellan moduler

Utöver det en rad *gäller* (kroken `subjects`, t.ex. leverantören som en avvikelse gäller) kan en rad
**hänvisa** till något i en annan modul, genom kroken `references`: riskerna erbjuder sina funna risker, och
en avvikelse med nivån Utökad kan kopplas till en av dem. Modulen som erbjuder säger också vad rutan heter,
var det sköts och vilken fråga som ställs efter kopplingen (*Behöver risken bedömas om?*). Den andra modulen
visar sina kopplade rader med `linked`, som för leverantörerna. Kopplingen finns bara när båda är på.

## Nivåer: Enkel och Utökad

En modul kan ha två nivåer, som företaget väljer på modulens kort under *Inställningar → Moduler*.

- **Enkel** är förvalet och det som alltid har funnits. Den ska förbli enkel.
- Nivån Utökad går bara att välja när den **ingår i kundens avtal** (docs/kunder.md, *Avtalet*). Annars visas vad
  den ger, märkt *Ingår inte*, med en knapp för att fråga om den.
- **Utökad** lägger till mer, för den som behöver det.
- **Uppgifterna är desamma.** Ett företag som byter nivå behåller allt, åt båda håll. Det som fylldes i med
  Utökad ligger kvar och visas, också om företaget går tillbaka till Enkel.
- Nivån gäller hela företaget, och bytet står i ändringsloggen (*Nivå per modul*).

En modul får nivån genom att beskriva den: `extended` i `module.ts`, en rad om vad Utökad lägger till. I
koden frågar modulen `isExtended(user, "<nyckel>")` (`src/core/levels.ts`). Det sparas i `Company.levels`,
bara för moduler som inte är Enkel.

Regler för den som bygger en utökad nivå:

- Varje sida och åtgärd ska fungera i båda nivåerna, och med uppgifter som kom till i den andra.
- En åtgärd som bara finns i Utökad kontrollerar nivån själv, på servern.
- Enkel ändras inte för att Utökad ska bli lättare att bygga.
- Bygg en utökad nivå först när en riktig kundgrupp frågar efter den (docs/plan.md).

Har i dag två nivåer: **Avvikelser och rapporter** (docs/avvikelser.md) och **Dokument och rutiner**
(docs/dokument.md, *Nivån Utökad: fyra ögon*).

## Så beskriver en modul sig själv

En modul består av fyra delar:

- **`src/modules/<nyckel>/module.ts`** säger vad modulen är: nyckeln, namnet och en rad om vad den gör
  (på svenska och engelska), menyvalet med ikon, och kopplingarna till andra moduler. Modulens egna
  texter ligger bredvid (`messages.ts`).
- **`src/modules/registry.ts`** är listan över alla moduler, i den ordning de står i menyn.
- **`src/app/(app)/(<nyckel>)/<nyckel>/`** är modulens sidor. Adressen är nyckeln (`/<nyckel>`).
- **`src/modules/<nyckel>/hooks.tsx`** är modulens krokar in i grunden (se nedan), och de läggs i
  `src/modules/hook-registry.ts`.

Reglerna, som finns i `src/core/modules.ts` och kontrolleras av tester:

- Nyckeln byts aldrig: den sparas på företaget och på åtgärderna modulen skapar.
- Varje sida och åtgärd i modulen börjar med `requireModule("<nyckel>")`. Är modulen avstängd finns
  sidan inte.
- En modul kräver bara grunden. Den ska fungera ensam.
- En koppling syns bara när båda modulerna är på. Exempel: fältet *Leverantör* på en avvikelse finns
  bara när både Avvikelser och Leverantörer är på. Annars finns fältet inte alls.
- När en modul vill lämna över något till en annan som inte är på, blir det en vanlig åtgärd i
  handlingsplanen. Exempel: en brist i en kontroll blir en avvikelse om den modulen är på, annars en
  åtgärd.
- En avstängd modul syns inte någonstans utom på sidan *Moduler*. Det som är sparat ligger kvar.
- Grunden (`src/core`) importerar aldrig från en modul.

### Krokarna

En modul kan haka in i grunden på sju ställen (`src/modules/hooks.ts`). Allt är frivilligt, och inget
körs när modulen är avstängd.

Exemplen är från Dokument och rutiner. Året använder samma krokar utom `onEnable` och `search`.

| Krok | Vad den gör | Exempel |
| --- | --- | --- |
| `onEnable` | Lägger in det modulen behöver när den slås på, i samma ändring | Förslag på områden och typer |
| `todo` | Saker överst på översikten (*Gör det här först*). Har raden en åtgärds id som nyckel visas den åtgärden inte en gång till | Försenade granskningar, en mätpunkt utanför gränsen |
| `section` | En egen del på översikten | *Kommande granskningar* |
| `badge` | Siffran vid menyvalet | Antal försenade |
| `search` (i `module.ts`) | Sökfältet i menyn, som leder till `/<nyckel>?q=` | *Sök dokument* |
| `audit` | Meningen och fältens namn i ändringsloggen | *Registrerade version 4 av RUT-012* |
| `demo` | Modulens exempel i demoföretaget | Sex dokument |

En modul som har något att göra på en plats, utan inloggning, säger det med `place` i `module.ts`
(docs/platser.md). Platsens QR-kod leder då dit. Med kroken `placeAvailable` säger modulen om det finns
något att göra på just den platsen (kontrollerna: bara när platsen har en kontroll för QR).

De här krokarna kopplar ihop moduler utan att de känner till varandra:

| Krok | Vad den gör | Exempel |
| --- | --- | --- |
| `receiveIssue` | Tar emot en brist från en annan modul. Bristen kan säga vad den gäller i en tredje modul (`subject`) | Avvikelserna gör ett ärende av en brist vid en kontroll, och av en leverans med anmärkning (som då gäller leverantören) |
| `scheduled` | Det modulen har med datum, som Året visar | Kontrollerna |
| `placeAvailable` | Om modulen har något på en viss plats | Kontrollerna, utrustningen, loggarna, leveranserna |
| `due` | Det modulen har med datum som någon ansvarar för, till påminnelserna via e-post | Granskningar, aktiviteter, kontroller |
| `facts` | Det modulen kan se själv, som guiden frågar efter (docs/guiden.md) | Att det finns dokument, aktiviteter eller en checklista |
| `subjects` | Det modulen har som en annan moduls rader kan gälla | Leverantörerna och utrustningen, som en avvikelse kan gälla |
| `linked` | Modulens rader som gäller något i en annan modul. Med `words` byter modulen orden när raderna inte är öppna eller klara | Avvikelserna om leverantörer och utrustning, leveranserna från en leverantör (med eller utan anmärkning) |
| `evidence` | Underlaget modulen kan visa för ett krav i en kravlista: läget, en mening och var det finns (docs/revision.md) | Att policyn är fastställd, att kontrollerna görs i tid |
| `exports` | Modulens filer till revisionsmappen, som rubriker och rader: registren som de är i dag, och det som har hänt under perioden (docs/revision.md) | Avvikelserna under perioden, leverantörsregistret |
| `share` | Det modulen kan kopiera till företagets andra enheter, utan att skriva över något där (docs/grunden.md, Gemensamma underlag) | Checklistorna, dokumentregistret, policyns text |

**Det en rad gäller.** En avvikelse kan gälla något i en annan modul. Avvikelserna frågar de andra
påslagna modulerna vad som finns att välja (`subjectsFor`), och sparar modulens nyckel, radens id och
namnet på ärendet (`subjectKind`, `subjectId`, `subjectName`). Den andra modulen frågar tillbaka efter
ärendena om sina saker (`linkedTo`). Ingen av dem importerar den andra, och är någon avstängd finns
varken fältet eller listan. Namnet kommer alltid från modulen, aldrig från webbläsaren.

Det som behövs utan inloggning eller i skript (`onEnable` och `demo`) ligger i modulens `setup.ts`, som
inte får importera något som bara fungerar på servern i en sida.

Flera moduler med sökfält: det första påslagna i menyns ordning visas tills en gemensam sökning byggs.

## Så ser ett branschpaket ut

Ett paket ligger i `src/packs/<paket>/pack.ts` och är bara innehåll, ingen kod som gör något. Listan
finns i `src/packs/registry.ts`, och formen i `src/core/packs.ts`. Företagets paket sparas i
`Company.pack` och väljs när företaget läggs upp (ägarsidan, docs/demo.md).

Det här har ett paket i dag:

- **namn och en rad** om vem det är till för;
- **vilka moduler** som är på från början. Den ansvariga kan slå på och av fler efteråt;
- **guidens frågor**, med åtgärden som ett Nej ger (docs/guiden.md);
- **innehåll per modul**, där varje modul bestämmer formen på sin del (`content.ts` i modulens mapp):

| Modul | Vad paketet ger | När det används |
| --- | --- | --- |
| Dokument och rutiner | Områden och typer | Läggs in när modulen slås på första gången |
| Året | Förslag på namn | Visas i fältet när en aktivitet läggs in. Inget läggs in av sig självt |
| Kontroller och ronder | Färdiga checklistor | Väljs under *Börja från ett förslag* när en checklista läggs in, och går att ändra |
| Risker | Riskbedömningens områden och frågor, med förslag på åtgärd | Frågorna som gås igenom. Utan dem finns bara egna risker |
| Arbetsmiljö | Policyns delar, uppgifterna att fördela och uppföljningens punkter | Frivilligt: modulen har eget innehåll som gäller alla, och paketet kan byta ut det |
| Brandskydd | Förslaget på regler och punkterna vid en utrymningsövning | Frivilligt, som för Arbetsmiljö |
| Kompetens | Förslagen på kompetenser och introduktionens punkter | Frivilligt, som för Arbetsmiljö |
| Leverantörer | Förslagen på intyg och bedömningens punkter | Frivilligt, som för Arbetsmiljö |
| Utrustning | Förslagen på vad som görs regelbundet | Frivilligt, som för Arbetsmiljö |
| Loggar | Sorterna av mätpunkter med enhet och gräns, och vad man kan ha gjort när ett värde är utanför gränsen | Frivilligt, som för Arbetsmiljö. En sort kan vara en regel: då får gränsen inte göras mildare |
| Revision och tillsyn | Egna kravlistor, t.ex. det kommunen frågar efter, och en egen dagordning för ledningens genomgång | Listorna läggs till modulens egna. Dagordningen ersätter modulens |

Det här kommer med modulerna som behöver det: **mallarna** till rutiner och planer, **rapportens sorter** på QR-sidan, **orden** (vad en enhet kallas),
**reglerna om personuppgifter** i branschen och **paketets eget demoföretag** (steg 10 och 11).

Reglerna:

- All text i ett paket finns på svenska och engelska.
- Frågor, förslag och punkter har **fasta nycklar** som aldrig byts när de är i bruk.
- Ett paket importerar bara typer från modulerna. En modul läser bara sin egen del
  (`packOf(user.pack).content.<nyckel>`), och frågar aldrig vilket paket det är.
- En modul fungerar utan paket: saknas innehållet använder den sina egna förval eller visar inget.
- Ett test kontrollerar varje pakets form (`src/packs/__tests__/packs.test.ts`).
- Regler och gränsvärden i ett paket har sin källa i docs/.

Paketen i dag:

| Paket | Moduler från början | Guiden |
| --- | --- | --- |
| **Allmänt företag** (`general`, förvalet) | Avvikelser, Kontroller, Risker, Arbetsmiljö, Brandskydd, Krisplan, Kompetens, Revision, Dokument, Året | 37 frågor i sju områden, och en till var när Leverantörer och Utrustning slås på |
| **Kök** (`kitchen`, docs/kok.md) | Avvikelser, Kontroller, Loggar, Leveranser, Allergener, Risker, Arbetsmiljö, Brandskydd, Krisplan, Kompetens, Leverantörer, Revision, Dokument, Året | 41 frågor i sex områden |
| **Förskola** (`preschool`, docs/forskola.md) | Avvikelser, Kränkande behandling, Utflykter, Kontroller, Risker, Arbetsmiljö, Brandskydd, Krisplan, Kompetens, Revision, Dokument, Året | 36 frågor i sju områden |
| **Bara dokumenten** (`documents`) | Dokument | 6 frågor |

Planerade: *Verkstad och tillverkning (ISO 9001)*.

**Paketets regler om personuppgifter** (`privacy` på paketet): en rad som står vid texten när något
rapporteras, och om appen ska varna när något ser ut som ett förnamn (spärren mot namn,
docs/forskola.md). Förskolan har båda, köket har raden om gästerna, och Allmänt företag har ingen.
Sidorna hämtar reglerna med `privacyFor(pack, språk)`.

## Ett nytt önskemål: så går det till

1. **Idén beskrivs:** vad ska göras, av vem, hur ofta och vad som ska komma ut av det.
2. **Jämförelse med det som finns.** Går det att lösa med:
   - en **inställning** på en modul som finns?
   - nytt **innehåll i ett paket** (en ny checklista, nya frågor, ett nytt register)?
   - en **utbyggnad** av en byggkloss, som då kommer alla moduler till godo?
   - eller behövs en **egen modul**?
3. **Vi bollar och bestämmer.** Beslutet skrivs i docs/beslut.md.

En egen modul är rätt när den har regler som inte går att ställa in, används ofta av många och behöver
ett eget arbetssätt. Annars blir det en inställning eller innehåll.
