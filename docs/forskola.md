# Paketet Förskola

Steg 11b i planen: innehållet för små fristående förskolor, där en eller två personer sköter systemet.
Hämtat från förskoleappen. Paketet är bara innehåll (`src/packs/preschool/`): frågor, checklistor, rutiner
och en kravlista. Det enda nya i koden är spärren mot barns namn, som ligger i grunden och slås på av
paketet.

## Inga uppgifter om barn

- **Barns namn, personnummer och vårdnadshavare sparas aldrig i appen.** Barn skrivs som *barn A* och
  *barn B*. Raden *Skriv inga namn på barn och ta inga bilder på barn. Skriv barn A och barn B.* står vid
  texten när något rapporteras, både via QR-koden och i appen.
- **Spärren mot namn** varnar när något i texten ser ut som ett förnamn, och kan byta namnen med ett tryck.
  Hur den fungerar står under *Spärren mot namn* nedan.
- **Krisplanens telefonlista** har inga nummer till vårdnadshavare: de står på närvarolistan, på papper.

## Moduler från början

Avvikelser, Kränkande behandling (docs/krankande-behandling.md), Utflykter (docs/utflykter.md), Kontroller,
Risker, Arbetsmiljö, Brandskydd, Krisplan, Kompetens, Revision, Dokument och Året.
Loggar, Leveranser, Allergener, Leverantörer och Utrustning går att slå på, men behövs sällan.

## Innehållet

| Del | Innehåll |
| --- | --- |
| Guiden | 32 egna frågor i sex områden (ansvar, arbetsmiljön, risker, brandskydd och utrymning, olyckor och tillbud, barnens trygghet), och de fyra om att komma igång med appen. Nycklarna börjar med `forskola-`. |
| Riskbedömningen | 49 frågor i fem områden: första hjälpen, smitta och kemikalier · arbetet och samarbetet · lokalerna · gården · lyft och arbetsställningar. |
| Kontroller | Två förslag: *Brandskyddskontroll* (varje månad, 13 punkter) och *Gårdskontroll* (varje vecka, 14 punkter). |
| Krisplan | Fem rutiner: ett barn saknas · det brinner · en allvarlig olycka eller akut sjukdom · hot eller våld · dödsfall eller svår sjukdom (docs/krisplan.md). |
| Brandskydd | Förslag på regler för levande ljus, och en utrymningsövning där barnen räknas in med närvarolistan. |
| Kompetens | Brandskydd, första hjälpen och HLR, första hjälpen för barn, lyftteknik och arbetet mot kränkande behandling. Introduktionen har sju punkter för förskolan (räkna in barnen, hämtning, allergier, levande ljus, inga namn i appen, kränkningar, tystnadsplikten). |
| Revision | Kravlistan *Inför tillsyn*: 20 krav i fem delar, med underlag från modulerna. |
| Dokument och Året | Områden, typer och förslag på det som återkommer (utrymningsövning med barnen, besiktning av lekredskapen, planen mot kränkande behandling, OVK). |

Appen besvarar själv de frågor i guiden som den kan se: uppgiftsfördelningen, skyddsombudet, brandansvaret,
policyn, den årliga uppföljningen, introduktionen, riskbedömningen, reglerna för levande ljus, och
krisplanen (som också besvarar frågan om rutinen för ett barn som saknas).

## Källorna

Kontrollerade i december 2026:

- **Plan mot kränkande behandling varje år:** skollagen (2010:800) 6 kap. 8 § (riksdagen.se): huvudmannen
  ska se till att det varje år upprättas en plan, och att förra årets åtgärder redovisas i nästa års plan.
- **Kränkningar:** skollagen 6 kap. 10 och 10 a §§, som de lyder från den 1 augusti 2026. Personalen ska
  uppmärksamma och motverka kränkande behandling och se till att den tas om hand. Rektorn ska få veta när
  det är allvarligt eller upprepat, och alltid när någon i personalen är inblandad. Rektorn anmäler då till
  huvudmannen, som utreder skyndsamt (10 a §). **Det här har ändrats sedan förskoleappen byggdes:** där
  anmäls varje händelse till rektorn *samma dag*. Frågorna i paketet är skrivna efter de nya reglerna.
  Mer om dem: docs/krankande-behandling.md.
- **Ventilationskontroll (OVK) vart tredje år** för skolor, vårdlokaler med mera (Boverket, PBL
  kunskapsbanken).
- **Arbetsmiljön:** paragraferna i AFS 2023:1 är desamma som i kravlistan för arbetsmiljön
  (docs/revision.md), och krisplanen stöder sig på AFS 2023:2, 4 kap. (docs/krisplan.md).
- **Brandskyddet:** lagen om skydd mot olyckor 2 kap. 2 § (docs/brandskydd.md).

Inte kontrollerat mot en källa, och därför skrivet utan siffror eller som rekommendation:

- **Besiktning av lekredskapen varje år** står i paketet som en rekommendation i standarden för
  lekredskap, inte som en lag. Standarden är inte läst.
- **Radon:** kravlistan frågar bara om halten är mätt. Förskoleappen hade ett intervall och ett
  gränsvärde. De är inte med här förrän de är kontrollerade.
- **Hur ofta första hjälpen ska repeteras:** frågan säger *regelbundet*.
- Checklistornas punkter och krisplanens steg är förslag från förskoleappen, som förskolan går igenom.

## Spärren mot namn

En byggkloss i grunden (`src/core/name-guard.ts`, `src/components/name-guard.tsx`), hämtad från
förskoleappen. Ett paket slår på den med `privacy` (docs/moduler.md).

- **En lista med vanliga förnamn** bland barn i Sverige, drygt 250 stycken. Kontrollen görs i mobilen
  eller datorn. Ingen AI, inget skickas iväg, och den fungerar utan täckning.
- **Namn som också är vanliga ord** (saga, klara, liv, axel, max) räknas bara med stor bokstav mitt i en
  mening. *Läste en saga* ger ingen varning, men *lekte med Saga* gör det.
- **Ägandeform och bindestreck:** *Kalles* och *Lisa-Marie* räknas.
- **Knappen *Byt till barn A*** byter ut namnen. Samma namn får samma bokstav, *Kalles* blir *barn A:s*,
  och bokstäver som redan används i texten hoppas över. På engelska skrivs *child A*.
- **Det är en varning, inte ett stopp.** En vuxens namn får stå, till exempel en kollega. Via QR-koden
  frågar appen en gång när ett namn står kvar, och skickar andra gången.
- **Den som rapporterar** får stå med sitt eget namn utan varning.
- Varningen visas när personen har slutat skriva en kort stund.

Var den finns i dag: rapporten via QR-koden (`/r/<kod>`) och rapporten i appen. Paketet Kök har bara raden
vid fältet (*Skriv inga namn eller telefonnummer till gäster*), utan spärr.

## Inte med än

- **Listan för vikarier och nya**: resten av steg 11c. Guiden frågar redan om den.
- **Barnolycka som egen sort av rapport**, med vad som ska göras efteråt (vårdnadshavarna, försäkringen,
  utskrift att låsa in). I dag rapporteras allt som en avvikelse.
- **Spärren mot namn på fler ställen:** åtgärder i handlingsplanen, riskernas anteckningar och
  kontrollernas brister. Åtgärderna står i påminnelserna via e-post, så de är viktigast.
- **Lokalen** (OVK, radon, brandlarmets service) som egna kontroller med datum. I dag läggs de i Året.
- **Ett eget demoföretag** för förskolan.

## Tester

`src/core/__tests__/name-guard.test.ts` (spärren), `src/packs/__tests__/packs.test.ts` (paketets
innehåll, och att en rutin med samma nyckel har samma rubrik i alla paket),
`src/core/__tests__/preschool.db.test.ts` (en förskola läggs upp, och kravlistan får underlag från
krisplanen) och `e2e/preschool.spec.ts` (hela vägen, med spärren via QR-koden och i appen).
