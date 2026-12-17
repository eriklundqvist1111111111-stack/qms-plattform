# Revision och tillsyn

Modulen **Revision och tillsyn** (`compliance`) är steg 9 i planen. Den lägger **kravlistor** ovanpå
modulerna: en lag eller standard som en lista med krav, där varje krav visar underlaget som redan finns i
appen och läget för det. Idén kommer från förskoleappens Tillsynsklar, och att varje krav visar sitt
underlag från AeroClean.

Steget byggdes i fem delar: kravlistorna med listan för arbetsmiljöarbetet (9a), ISO 9001 som lista med
val av listor (9b), läslänken till revisorn (9c), revisionsmappen (9d) och ledningens genomgång (9e).

**Läslänken** hör till grunden och står i docs/grunden.md: en tidsbegränsad inloggning som läsare, till
en revisor eller inspektör. Sidan med kravlistorna har en knapp dit för den ansvariga.

## Så fungerar det

Sidan `/compliance` visar företagets kravlistor, med hur många krav som är i ordning. En lista
(`/compliance/<lista>`) visar kraven i grupper. Varje krav har:

- **Var det står** (till exempel *7 §*) och **vad som krävs**, skrivet med egna ord.
- **Läget**, alltid med ord: *I ordning*, *Se över*, *Brist*, *Gäller inte* eller *Inte bedömt*.
- **Underlag i appen:** det modulerna kan visa för kravet, med läge, en mening och en länk dit.
- **Egen bedömning,** om företaget har gjort en.

| Läge | När |
| --- | --- |
| **I ordning** | Allt underlag är i ordning, eller företaget har bedömt det så. |
| **Se över** | Något underlag behöver ses över (något är försenat), eller en egen bedömning är äldre än ett år. |
| **Brist** | Något underlag saknas, eller företaget har bedömt det så. |
| **Gäller inte** | Företaget har bedömt att kravet inte gäller dem. Räknas inte i summan. |
| **Inte bedömt** | Appen har inget underlag (modulen är av, eller kravet går inte att se i appen), och ingen egen bedömning är gjord. |

Ett krav med flera underlag får det sämsta läget av dem.

## Underlaget från modulerna

En modul säger i `module.ts` vilket underlag den kan visa (`evidence`), och kroken `evidence` svarar med
läget just nu, en mening och var i appen det finns (docs/moduler.md). Kravlistorna pekar på underlaget med
dess nyckel. Modulerna känner inte till kravlistorna, och kravlistorna importerar inga moduler.

**Underlag från en avstängd modul syns inte.** Kravet är då *Inte bedömt* i stället för en brist: företaget
kan ha det på annat sätt, och bedömer det självt.

| Underlag | Modul | Vad det visar |
| --- | --- | --- |
| `workenv.policy`, `workenv.tasks`, `workenv.rep`, `workenv.review` | Arbetsmiljö | Policyn är fastställd, uppgifter är fördelade, skyddsombudet står, och den årliga uppföljningen är gjord det senaste året. |
| `risks.assessment` | Risker | Riskbedömningen är gjord och inte äldre än ett år. Påbörjad eller för gammal: se över. |
| `checks.done` | Kontroller | Det finns kontroller, och ingen är försenad. |
| `reports.handling` | Avvikelser | Ärenden rapporteras och tas om hand. Nya som ingen har tagit: se över. Allvarligt som inte är anmält till Arbetsmiljöverket: brist. |
| `reports.complaints` | Avvikelser | Kundreklamationer det senaste året är omhändertagna. Inga inlagda, eller nya som ingen har tagit: se över. |
| `competence.records`, `competence.intro` | Kompetens | Kurser och intyg gäller, och personalen har en klar introduktion. |
| `documents.register` | Dokument | Det finns dokument, och inga granskningar är försenade. |
| `year.activities` | Året | Det som återkommer är inlagt, och inget är försenat. |
| `fire.responsibility`, `fire.rules`, `fire.practice` | Brandskydd | Ansvaret, reglerna, och övning eller utbildning de senaste tre åren. |
| `suppliers.reviewed` | Leverantörer | De viktiga leverantörerna är bedömda det senaste året. |
| `equipment.checked` | Utrustning | Kalibrering, service och besiktning är i ordning, och inget är spärrat. |
| `allergens.list` | Allergener | Det finns en allergenlista, och den är kontrollerad och stämmer med menyn. Ingen rätt: brist. Inte kontrollerad, ändrad eller äldre än tre månader: se över. |
| `excursions.routine` | Utflykter | Det finns utflyktsmål med riskerna genomgångna. Inga mål: brist. En utflykt som inte är avslutad sedan en tidigare dag: se över. |
| `abuse.plan`, `abuse.handling` | Kränkande behandling | Årets plan är fastställd, och det som har rapporterats tas om hand i tid. Ett försenat ärende: brist. Inget rapporterat det senaste året: se över. |
| `crisis.plan` | Krisplan | Krisplanen är fastställd. Inte fastställd: brist. Skulle ha gåtts igenom (mer än ett år): se över. Ingen kravlista pekar på det än. |
| `deliveries.checked` | Leveranser | Minst en leverans är kontrollerad de senaste trettio dagarna. Annars: se över. |
| `logs.kept` | Loggar | Det som ska mätas är mätt i tid och inom gränserna. Inte mätt i tid: se över. Utanför gränsen: brist. |
| `changes.handled` | Ändringshantering | Ändringar bedöms och följs upp. Inga inlagda, en uppföljning som skulle ha gjorts, eller ett förslag som har väntat mer än trettio dagar: se över. |
| `compliance.plan` | (grunden) | Handlingsplanen: öppna åtgärder, och om någon är försenad. Grunden har inga krokar, så modulen svarar för den. |
| `compliance.review` | Revision | Ledningens genomgång är gjord det senaste året. Äldre: se över. Aldrig gjord: brist. |

Allt underlag finns från början, även det som ingen lista frågar efter än.

## Egen bedömning

Det appen inte kan se bedömer företaget självt, och den som har något på annat sätt (policyn i en pärm)
kan säga det. Bara den ansvariga gör bedömningar.

- Läget: *I ordning*, *Se över*, *Brist* eller *Gäller inte*, och en mening om **var underlaget finns
  eller varför**. Meningen krävs för allt utom *I ordning*.
- **Den egna bedömningen gäller före appens underlag.** Det är företaget som svarar för den, med namn och
  datum. Säger appens underlag något annat står det under bedömningen.
- **Den gäller i ett år.** Sedan visas kravet som *Se över* tills bedömningen görs om. *Gäller inte*
  behöver inte göras om. Ett år är appens val.
- En bedömning är en rad per krav. Görs den om ändras raden, och den förra står i ändringsloggen. Den
  går att ta bort, och då gäller appens underlag igen.

## Till handlingsplanen

Ett krav som är *Brist* eller *Se över* har knappen *Lägg i handlingsplanen*. Den som trycker blir
ansvarig, med 30 dagar på sig, och åtgärden säger vilken lista och var kravet står. Ett krav kan ha en
öppen åtgärd i taget.

Kravlistorna lägger inget i handlingsplanen av sig själva, och larmar inte på översikten eller i menyn.
Guiden och modulerna säger redan vad som ska göras; kravlistan är till för att se läget inför en revision
eller ett besök.

## Utskriften

`/compliance/<lista>/print` är listan som ett dokument: företaget och dagen, källan, summan, och krav för
krav med läge, underlag och egna bedömningar. Det är det en revisor eller inspektör får.

## Välj kravlistor

En lista är antingen **med från början** (en lag som gäller alla, som arbetsmiljöarbetet) eller **ett
val** (en standard som företaget arbetar mot, som ISO 9001). Den ansvariga väljer listorna under *Välj
kravlistor* på sidan `/compliance`. Valet finns bara när det finns mer än en lista.

- En lista som inte är vald **finns inte**: inget kort, och sidan finns inte.
- Väljs en lista bort **ligger bedömningarna kvar**, och kommer tillbaka om listan väljs igen.
- Även en lista som är med från början går att välja bort.
- Valet står i ändringsloggen.

## Listan Systematiskt arbetsmiljöarbete

Modulens första lista (`sam`), som gäller alla med anställda. Tolv krav ur **AFS 2023:1**, Systematiskt
arbetsmiljöarbete – grundläggande skyldigheter för dig med arbetsgivaransvar. Kontrollerad mot
föreskriften på av.se i december 2026. Kraven är skrivna med egna ord; föreskriftens text gäller.

| Var | Krav | Underlag |
| --- | --- | --- |
| 6 § | Arbetstagarna och skyddsombudet får vara med i arbetsmiljöarbetet. | Arbetsmiljö (skyddsombudet) |
| 7 § | Det finns en arbetsmiljöpolicy. Skriftlig vid tio eller fler. | Arbetsmiljö (policyn) |
| 8 § | Rutiner för arbetsmiljöarbetet: när, hur, vem och vilka som är med. Skriftliga vid tio eller fler. | Året, Dokument |
| 9 § | Uppgifterna är fördelade på personer med befogenheter, resurser och kunskaper. Skriftlig vid tio eller fler. | Arbetsmiljö (uppgiftsfördelningen) |
| 10 § | Alla har kunskaper om arbetet och riskerna, och nya får en introduktion. | Kompetens |
| 10 § | Skriftliga instruktioner för arbeten med allvarliga risker. | Dokument |
| 11 § | Arbetsmiljön undersöks regelbundet. | Kontroller |
| 11 § | Riskerna bedöms skriftligt, med vilka som är allvarliga, också inför ändringar. | Risker |
| 12 § | Ohälsa, olyckor och allvarliga tillbud utreds. | Avvikelser |
| 13 § | Åtgärder görs direkt eller står i en skriftlig handlingsplan med när och vem, och kontrolleras. | Handlingsplanen |
| 14 § | Arbetsmiljöarbetet följs upp varje år. Skriftlig vid tio eller fler. | Arbetsmiljö (årlig uppföljning) |
| 15 § | Företagshälsovård eller annan sakkunnig hjälp anlitas när kunskapen inte räcker. | Inget: bedöms av företaget |

Inte med: 5 § (arbetsmiljöarbetet som en del av den dagliga verksamheten) och 16 § (information till
företagshälsovården), som inte går att visa med ett underlag, och bilaga 1.

Underlaget visar att något finns i appen, inte att det är bra nog. Att det finns kontroller betyder inte
att just skyddsronden görs. Därför heter läget *I ordning* och inte *Uppfyllt*, och företaget kan alltid
göra en egen bedömning.

## Listan ISO 9001:2026

Modulens andra lista (`iso9001`), som företaget väljer. 31 krav i sju grupper, en per avsnitt 4–10 i
**SS-EN ISO 9001:2026**, Ledningssystem för kvalitet – Krav (utgåva 5, fastställd 16 september 2026, som
ersätter 2015 års utgåva).

**Det här är kontrollerat mot källan, i december 2026:**

- **Avsnittens nummer och svenska rubriker** kommer från standardens innehållsförteckning i SIS
  förhandsvisning av SS-EN ISO 9001:2026 (sis.se), och de engelska från SIS förhandsvisning av den
  engelska utgåvan.
- **Vad som är nytt mot 2015** kommer från standardens förord (i samma förhandsvisning) och från
  ackrediteringsorganens dokument om övergången (Global ACI, *Transition Requirements for ISO 9001:2026*):
  risker och möjligheter står var för sig (6.1.1–6.1.3), kvalitetskultur och etiskt beteende har kommit
  in i ledarskapet (5.1) och medvetenheten (7.3), planeringen av ändringar är skärpt (6.3),
  internrevisionen har fått ett eget avsnitt om revisionsprogrammet (9.2.2), och ständig förbättring
  är 10.1 (avsnitt 10.3 finns inte längre). Klimatförändringar i 4.1 kommer från tillägget 2024.
- **Övergången:** certifikat mot 2015 års utgåva gäller längst till 30 september 2029, och nya
  certifieringar görs bara mot 2026 års utgåva från 31 mars 2028 (Global ACI och ISO/TC 176).

**Det här är inte kontrollerat:** standardens kravtext är upphovsrättsskyddad och har inte lästs. Kraven
i listan är **sammanfattningar med egna ord**, skrivna utifrån avsnittens rubriker och det som är allmänt
känt om standarden. De visar vad varje avsnitt handlar om, inte varje enskilt *ska*. Listan ersätter inte
standarden: den som ska certifieras behöver ha den (den köps hos SIS), och certifieringsorganets
bedömning gäller. Det står i listans källrad, i appen och i utskriften. **Någon som har standarden bör
läsa igenom listan** innan den används inför en certifiering.

| Avsnitt | Krav (kort) | Underlag |
| --- | --- | --- |
| 4.1–4.4 | Förutsättningar, intressenter, omfattning och processer. | Inget: bedöms av företaget |
| 5.1–5.3 | Ledningens ansvar, kvalitetspolicy, roller och befogenheter. | Inget |
| 6.1–6.3 | Risker och möjligheter, kvalitetsmål, planering av ändringar. | Inget |
| 7.1, 7.1.6, 7.3, 7.4 | Resurser, kunskap, medvetenhet och kommunikation. | Inget |
| 7.1.5 | Mätverktyg kalibreras och det syns om de är godkända. | Utrustning |
| 7.2 | Kompetensen finns och går att visa. | Kompetens (kurser och intyg) |
| 7.5 | Dokumenten finns, granskas och är i rätt version. | Dokument |
| 8.1, 8.2, 8.3, 8.5, 8.6 | Styrning av arbetet, kundens krav, utveckling, produktion och frisläppning. | Inget |
| 8.2.1 | Ett bestämt sätt att ta emot och svara på kundens synpunkter och reklamationer. | Avvikelser (kundreklamationer) |
| 8.4 | Leverantörer väljs, bedöms och följs upp. | Leverantörer, Leveranser |
| 8.7 | Det som inte uppfyller kraven tas om hand. | Avvikelser |
| 9.1, 9.1.2, 9.2 | Mätning och analys, kundnöjdhet och internrevision. | Inget |
| 9.3 | Ledningen går igenom ledningssystemet med planerade mellanrum. | Revision (ledningens genomgång) |
| 10.1 | Förbättringar genomförs. | Handlingsplanen |
| 10.2 | Fel rättas, orsaken utreds och åtgärden kontrolleras. | Avvikelser, Handlingsplanen |

De flesta krav i standarden går inte att se i appen: de bedömer företaget självt, med var underlaget
finns. **Underlag pekas bara ut där modulen verkligen handlar om kravet.** Riskbedömningen under Risker
gäller arbetsmiljön och är inte underlag för standardens risker och möjligheter (6.1), och att det finns
dokument i registret är inte underlag för att just kvalitetspolicyn finns (5.2).

Krav som inte går att tillämpa (ofta 8.3, konstruktion och utveckling) bedöms som *Gäller inte*, med en
mening om varför. Det motsvarar standardens krav på att motivera det som inte tillämpas (4.3).

## Revisionsmappen

**Allt för en period som en mapp att ladda ner** (`/compliance/folder`), till en revisor eller för att
spara undan. Den ansvariga väljer första och sista dagen (det senaste året om inget annat väljs, högst
fem år, och inte i framtiden) och får en zip-fil. Bara den ansvariga kan ladda ner mappen: den innehåller
namn på personal och hela ändringsloggen.

I mappen finns:

| Fil | Innehåll |
|---|---|
| `Kravlistor/<lista>.html` | Varje vald kravlista som en egen sida: krav för krav med läge, underlag och egna bedömningar. Den går att öppna och skriva ut utan appen. |
| En Excel-fil för varje del | Det modulerna lämnar, se tabellen nedan. Bara påslagna moduler kommer med. |
| `Ledningens genomgång.xlsx` | Genomgångarna under perioden: en rad för varje punkt i protokollet, med siffrorna från appen den dagen, anteckningen och besluten, och en rad för slutsatsen. |
| `Handlingsplan.xlsx` | Åtgärderna som är öppna, och de som lades in eller blev klara under perioden, med var de kom från. |
| `Ändringslogg.xlsx` | Vem som ändrade vad och när under perioden, äldst först. En lång logg delas i flera filer med 5 000 rader i varje (`Ändringslogg 1.xlsx`, `Ändringslogg 2.xlsx` och så vidare), så att inget saknas. |
| `Läs mig.txt` | Företaget, perioden, vem som skapade mappen och när, vilka filer som finns med antal rader, och hur många filer loggen är delad i. |

**Registren visar läget i dag, händelserna gäller perioden.** Ett register (dokument, leverantörer,
utrustning) har inget datum att välja på: det är listan som den är när mappen skapas. Det som har hänt
(ett ärende, en kontroll, en bedömning) kommer med om det hände under perioden.

| Modul | Filer | Vad som kommer med |
|---|---|---|
| Avvikelser | Avvikelser | Ärenden som kom in eller stängdes under perioden, med orsak, åtgärd, kontroll och vad de gäller |
| Kontroller | Kontroller | Kontroller och ronder som gjordes under perioden, med antal brister |
| Loggar | Loggar, Mätvärden under perioden | Mätpunkterna som de är i dag, och alla mätvärden under perioden |
| Leveranser | Leveranser under perioden | Varje mottagen leverans med mätvärden, svar, vad som gjordes och vad en anmärkning blev |
| Risker | Risker, Riskgenomgångar | Riskbedömningen som den är i dag, och genomgångarna under perioden |
| Arbetsmiljö | Arbetsmiljö | Policyn, skyddsombudet, uppgiftsfördelningarna och de årliga uppföljningarna |
| Brandskydd | Brandskydd | Ansvaret, utrustningen, återsamlingsplatsen, reglerna och utbildningen som de är i dag, och övningarna under perioden |
| Utflykter | Utflykter, Utflyktsmål | Utflykterna under perioden med antal barn och vuxna, inräknade barn och förklaringen, och målen som de är i dag |
| Kränkande behandling | Kränkande behandling, Plan mot kränkande behandling | Ärendena under perioden som datum och lägen, utan någon text om vad som har hänt, och planen som den är i dag |
| Krisplan | Krisplan, Krisplanens telefonlista | Rutinerna med stegen som de är i dag, och telefonlistan |
| Kompetens | Kompetens, Introduktion | Vem som har vilken kurs eller vilket intyg och läget, och introduktionen per person |
| Leverantörer | Leverantörer, Leverantörernas intyg och avtal, Leverantörsbedömningar | Registret i dag, och bedömningarna under perioden |
| Utrustning | Utrustning, Utrustning, gjort under perioden | Registret i dag med läge, och det som gjordes under perioden |
| Dokument | Dokument | Registret i dag, med var filen finns |
| Året | Året, Året, gjort under perioden | Aktiviteterna i dag, och det som gjordes under perioden |

**Filerna stannar hos kunden.** Dokumenten och protokollen som företaget har hos sig själv finns inte i
mappen: registret säger var de finns. Barns namn eller annat som inte får finnas i appen finns därför
inte heller i mappen.

Så är den byggd: varje modul lämnar sina filer genom kroken `exports` (docs/moduler.md), som rubriker
och rader. Modulen Revision frågar de påslagna modulerna (`exportsFor`), lägger till kravlistorna
(`src/modules/compliance/folder.ts`), handlingsplanen och ändringsloggen (`auditPages` i
`src/core/audit-store.ts`), och packar allt till en zip-fil (`src/core/zip.ts`).

**Ändringsloggen hämtas en bit i taget** (5 000 rader) och blir en fil för varje bit, så att en lång logg
inte läses in på en gång. En kort logg är en fil utan nummer. Textfilen säger hur många filer loggen är
delad i. Som en spärr tas högst 20 filer (100 000 rader) med i en mapp: finns det fler står det i
textfilen, med rådet att välja en kortare period. Inget sparas på servern:
mappen görs när den hämtas. En ny modul kommer med i mappen genom att lämna `exports`.

## Ledningens genomgång

**En gång om året går ledningen igenom hur verksamheten fungerar** (`/compliance/review`). Appen fyller
dagordningen med siffrorna från delarna som är på, den ansvariga skriver vad ni kom fram till, och
besluten blir åtgärder i handlingsplanen. Protokollet sparas som det blev och går att skriva ut.

Så går det till:

1. Den ansvariga väljer *Gör en genomgång*. Varje punkt på dagordningen visar **siffror från appen**: samma
   underlag som kravlistorna visar, hämtat just då. Punkten *Sedan förra genomgången* visar också förra
   gångens beslut och vilka som inte är klara, och *Revisioner och krav* visar läget i kravlistorna.
2. Under varje punkt finns en anteckning (*Vad kom ni fram till?*) och **beslut, ett per rad**. Högst åtta
   beslut under en punkt.
3. Dagen (i dag om inget annat väljs, högst ett år tillbaka), vilka som var med och en slutsats ska fyllas i.
4. När protokollet sparas blir **varje beslut en åtgärd i handlingsplanen**, med den som skrev protokollet
   som ansvarig och 30 dagar på sig. Ansvarig och datum ändras i handlingsplanen.

**Protokollet ändras aldrig.** Det sparar rubrikerna som de löd, siffrorna från appen den dagen,
anteckningarna och besluten. Blir något fel görs en ny genomgång.

**Nästa genomgång är ett år efter den senaste.** ISO 9001 säger *med planerade mellanrum* och inte hur
ofta; ett år är appens val, som för riskbedömningen och den årliga uppföljningen.

| Var | Vad som visas |
| --- | --- |
| Sidan Revision | När genomgången gjordes och när nästa ska göras. |
| Sidan Ledningens genomgång | Besluten från förra gången med läget i handlingsplanen (klart, pågår, försenat), protokollen och dagordningen. |
| Gör det här först | En försenad genomgång, för dem som läser protokollet. Den första tjatar appen inte om. |
| Året | Nästa genomgång, under rubriken Revision, när den första är gjord. |
| Påminnelser | Nästa genomgång är med i veckans sammanfattning. |
| Kravlistorna | Underlaget `compliance.review`, som kravet 9.3 i ISO-listan pekar på. |
| Kom igång-guiden | Frågan om ledningens genomgång besvaras av appen när den är gjord det senaste året (`compliance.reviewed`). |
| Revisionsmappen | Filen *Ledningens genomgång*. |
| Ändringsloggen | *Gjorde ledningens genomgång*, med dagen. |

**Vem som ser vad.** Protokollet kan innehålla saker om personal och resurser. Därför läses det av den
ansvariga och läsaren (en revisor med läslänk), som ändringsloggen. Personalen och skyddsombudet ser på
sidan Revision att genomgången är gjord och när nästa ska göras, men inte protokollet. Bara den ansvariga
gör en genomgång.

### Dagordningen

Dagordningen är modulens innehåll (`review` i `src/modules/compliance/defaults.ts`), och ett branschpaket
kan ha en egen (`content.compliance.review`). Punkterna följer det som ISO 9001:2026 räknar upp som underlag
till ledningens genomgång (avsnitt 9.3.2), skrivet med egna ord. Arbetsmiljön och brandskyddet är med som
en egen punkt, så att ett litet företag kan ha en genomgång för allt.

| Punkt | Underlag enligt 9.3.2 | Siffror från appen |
| --- | --- | --- |
| Sedan förra genomgången | a) åtgärder från tidigare genomgångar | Förra gångens beslut, Handlingsplanen |
| Förändringar som påverkar oss | b) ändringar i yttre och inre frågor | – |
| Nya krav och förväntningar | c) ändrade behov och förväntningar hos dem som berörs (nytt 2026) | – |
| Kunderna | d) kundnöjdhet och återkoppling | Avvikelser (kundreklamationer) |
| Målen | d) hur kvalitetsmålen har nåtts | – |
| Avvikelser och åtgärder | d) avvikelser och korrigerande åtgärder | Avvikelser |
| Kontroller och mätningar | d) resultat av övervakning och mätning, hur processerna fungerar och om det som levereras är rätt | Kontroller, Loggar, Utrustning |
| Revisioner och krav | d) revisionsresultat | Läget i kravlistorna |
| Leverantörerna | d) hur de externa leverantörerna fungerar | Leverantörer, Leveranser |
| Resurser och kompetens | f) om resurserna räcker | Kompetens |
| Riskerna | g) om åtgärderna mot risker har hjälpt (egen punkt sedan 2026) | Risker |
| Möjligheterna | h) om åtgärderna för möjligheter har gett resultat (egen punkt sedan 2026) | – |
| Arbetsmiljö och brandskydd | (inte ISO 9001) | Arbetsmiljö, Brandskydd |
| Dokument och arbetssätt | (stöd för 7.5 och det som återkommer) | Dokument, Året |
| Förbättringar | e) möjligheter till förbättring | – |

Besluten och slutsatsen är genomgångens resultat (avsnitt 9.3.3: beslut om förbättringar, om ändringar i
ledningssystemet och om resurser).

**Källor.** Standardens text är inte läst: den köps hos SIS. Vad avsnitt 9.3.2 räknar upp, och vad som är
nytt i 2026 års utgåva (punkt c, och att risker och möjligheter är två punkter), är kontrollerat mot två
genomgångar av standarden: NormGrid, *ISO 9001:2026 Internal Audit and Management Review*
(normgrid.com/iso/9001/2026/clauses/9-2-9-3, läst december 2026), och Advisera, *ISO 9001:2015 vs. ISO
9001:2026 – Main differences*. Den som ska certifieras läser dagordningen mot sin egen standard.
Siffrorna under Riskerna kommer från riskbedömningen av arbetsmiljön: de är ett stöd för samtalet, inte
standardens risker och möjligheter.

Så är den byggd: reglerna i `src/modules/compliance/review.ts`, sparandet i `write.ts`
(`saveManagementReview`), läsningen i `store.ts`, och sidorna i
`src/app/(app)/(compliance)/compliance/review/`. Dagordningen och siffrorna hämtas alltid på servern när
protokollet sparas: från webbläsaren kommer bara dagen, vilka som var med, anteckningarna och besluten.
Protokollet ligger i tabellen `ManagementReview`, som hör till enheten och står i ändringsloggen.

## Innehållet

Listorna och dagordningen i ledningens genomgång är modulens eget innehåll (`src/modules/compliance/defaults.ts`). Ett branschpaket kan lägga
till egna listor (`content.compliance`), till exempel det kommunen frågar efter i en förskola. En lista i
paketet med samma nyckel ersätter modulens. Nycklarna på listor och krav byts aldrig när de är i bruk:
bedömningarna sparas med dem. Ett test kontrollerar att varje krav bara pekar på underlag som finns.

## Demon

Demon visar läget från det som är gjort i de andra modulerna, och har tre egna bedömningar i listan för
arbetsmiljöarbetet: företagshälsovården och medverkan (i ordning), och de skriftliga instruktionerna (se
över). Demoföretaget arbetar mot ISO 9001 och har valt den listan, med sex egna bedömningar: tre i ordning,
en att se över, en brist (internrevisionen) och en som inte gäller (konstruktion och utveckling).

Demon har också en ledningens genomgång som gjordes för knappt ett år sedan, med anteckningar under sex
punkter och två beslut. Besluten är bara text, utan åtgärder i handlingsplanen: testerna räknar dess rader.

## Tester

`src/modules/compliance/__tests__/rules.test.ts` (listornas form, underlagets nycklar, läget, den egna
bedömningen, ändringsloggens meningar), `src/core/__tests__/compliance.db.test.ts` (underlaget från
modulerna mot databasen, avstängda moduler, egna bedömningar, åtgärden och spärren) och
`e2e/compliance.spec.ts` (hela vägen i ett eget företag, utskriften, modulerna av och på, demon och rollerna).

Ledningens genomgång: `src/modules/compliance/__tests__/review.test.ts` (dagordningen, nästa genomgång,
det som skickas in, besluten rad för rad, protokollet), `compliance.db.test.ts` (besluten blir åtgärder,
läget följer handlingsplanen, underlaget, guiden, påminnelserna, revisionsmappen, spärren) och
`e2e/review.spec.ts` (hela vägen i ett eget företag, Året, ändringsloggen, modulen av och på, demon och
rollerna).

Revisionsmappen: `src/modules/compliance/__tests__/folder.test.ts` (perioden, kravlistan som sida utan
kod i texten, textfilen, loggen i en eller flera filer), `src/core/__tests__/zip.test.ts` (filnamn och zip),
`compliance.db.test.ts` (varje modul lämnar sina filer, lika många celler som rubriker, perioden,
avstängda moduler, och loggen bit för bit utan att en rad saknas eller kommer två gånger) och
`e2e/folder.spec.ts` (mappen laddas ner och packas upp, fel period, en del som slås på, modulen avstängd,
och att bara den ansvariga kommer åt den).
