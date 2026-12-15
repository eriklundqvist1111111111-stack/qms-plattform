# Paketet Kök

Branschpaketet **Kök** (`kitchen`) är steg 10b i planen: för restauranger, kaféer, bagerier och storkök.
Det är bara innehåll (`src/packs/kitchen/`), hämtat från kök-appen: ingen kod i en modul vet att det
finns ett kök. Ägaren väljer paketet när ett företag läggs upp.

## Vad paketet innehåller

| Del | Innehåll |
| --- | --- |
| Moduler från början | Avvikelser, Kontroller, Loggar, Allergener (docs/allergener.md), Risker, Arbetsmiljö, Brandskydd, Kompetens, Leverantörer, Revision, Dokument och Året. Utrustning slås på för sig. |
| Kom igång-guiden | 32 egna frågor i fyra områden (Ansvar och registrering, Egenkontrollen, Arbetsmiljön, Brandskyddet), och de gemensamma om dokument och appen. |
| Loggar | Sorterna Kyl, Frys och Varmhållning med gränser som är regler, och egna val för vad man gjorde med maten. |
| Kontroller | Sju förslag på checklistor: Öppna köket, Stänga köket och Städning varje dag, Städning varje vecka och varje månad, Kontroll av brandskyddet och Skyddsrond i köket. |
| Risker | 43 frågor i sex områden: brännskador, knivar och maskiner; kemikalier, disk och händer; lyft; arbetstider, stress och samarbete; gäster, hot och kontanter; lokalerna. |
| Revision | Kravlistan *Egenkontroll för livsmedel* med 17 krav, med från början. |
| Kompetens | Livsmedelshygien (för alla), brandskydd, HLR, allergener och ansvarsfull alkoholservering, och tre egna punkter i introduktionen. |
| Dokument och Året | Området Egenkontroll, typen Intyg, och förslag som rengöring av imkanalen och besök av saneringsfirman. |

Brandskyddet, arbetsmiljön och leverantörerna använder modulernas eget innehåll.

## Temperaturerna

| Sort | Gräns i appen | Företaget får välja |
| --- | --- | --- |
| Kyl | högst +8 °C | en lägre gräns, till exempel +4 °C för fisk |
| Frys | högst −18 °C | en lägre gräns |
| Varmhållning | minst 60 °C | en högre gräns |

Sorterna är **regler** i appen (`strict`, docs/loggar.md): gränsen kan göras strängare men inte mildare,
och den kan inte tas bort. Den som behöver en annan gräns väljer sorten *Temperatur* eller *Egen*.

**Källa:** Livsmedelsverkets vägledning *Temperatur* i Kontrollwiki
(kontrollwiki.livsmedelsverket.se, artikel 349, läst december 2026). Där står att risken för tillväxt
ökar väsentligt över +8 °C i kylen, att frysta varor förvaras vid den temperatur som står på
förpackningen, *ofta −18 °C*, och att 60 °C är ett lämpligt riktvärde för varmhållning. Vägledningen är
**inte bindande**: det bindande kravet är att maten inte förvaras vid en temperatur som kan ge en
hälsofara (förordning (EG) nr 852/2004, bilaga II, kapitel IX, punkt 5). Förvaringsanvisningen på en
förpackning kan kräva en lägre temperatur än +8 °C, och då gäller den.

Samma vägledning ger riktvärdena för **nedkylning** (från 60 °C till 8 °C inom sex timmar) och
**återuppvärmning** (70 °C eller varmare). De står i kravlistans hjälptexter, men loggas inte i appen än.

## Checklistorna

Förslagen kommer från kök-appen och är **inga regler**: egenkontrollen ska ha rutiner för rengöring, men
vilka punkter bestämmer företaget. Allt går att ändra när checklistan läggs upp.

Öppna, stänga och den dagliga städningen görs **varje dag**. Det är ett nytt val i modulen Kontroller
(docs/kontroller.md): en kontroll som görs varje dag blir aldrig försenad, står inte i Året och påminner
inte via e-post. Appen vet inte vilka dagar ett kök har stängt.

## Kravlistan Egenkontroll för livsmedel

17 krav i fem grupper, skrivna med egna ord. Var kraven står är kontrollerat mot förordningens text på
EUR-Lex (konsoliderad version 24 mars 2021, läst december 2026).

| Krav | Var det står | Underlag i appen |
| --- | --- | --- |
| Registrering hos kommunen | Art. 6 | – |
| Faroanalys (HACCP), nedskrivna rutiner, och att fel rättas till | Art. 5 | Dokument; Avvikelser och Handlingsplanen |
| Livsmedelssäkerhetskultur | Bil. II kap. XIa | – |
| Rena och hela lokaler, redskap och utrustning | Bil. II kap. I och V | Kontroller |
| Avfall | Bil. II kap. VI | – |
| Dricksvatten | Bil. II kap. VII | – |
| Personlig hygien, och att den som är sjuk inte hanterar mat | Bil. II kap. VIII | – |
| Mottagning, förvaring, skadedjur, temperatur, nedkylning och upptining, allergener | Bil. II kap. IX p. 1–7 och 9 | Loggar (temperaturen), Allergener (allergenlistan) |
| Utbildning i livsmedelshygien | Bil. II kap. XII | Kompetens |
| Spårbarhet | Förordning (EG) nr 178/2002, art. 18 | – |

Det appen inte kan se bedömer företaget självt, som i de andra kravlistorna (docs/revision.md).
Informationen om allergener står i förordning (EU) nr 1169/2011: bilaga II och artikel 44 är kontrollerade
mot förordningens text (docs/allergener.md). Spårbarheten står i förordning (EG) nr 178/2002, artikel 18:
den artikeln är inte läst mot källan, bara hänvisad till. Listan ersätter inte förordningarna, och
kommunens inspektör kan fråga efter mer.

## Guidens frågor

Frågorna kommer från kök-appen, med nycklar som börjar med `kok-`. Tio av dem besvarar appen själv när
den ser att det är gjort (docs/guiden.md): uppgiftsfördelningen, skyddsombudet, ansvaret för
brandskyddet, att temperaturerna mäts (det finns en mätpunkt), att allergenlistan är kontrollerad,
riskbedömningen, policyn, introduktionen, den årliga uppföljningen och brandövningen.

Källor till frågorna (från kök-appens genomgång, december 2026):

- **Registrering:** en livsmedelsanläggning anmäls till kommunen (förordning (EG) nr 852/2004, art. 6).
- **Egenkontrollen och faroanalysen:** samma förordning, art. 5 och bilaga II.
- **Skyddsombud:** arbetsmiljölagen 6 kap. 2 §: där minst fem arbetar regelbundet.
- **Arbetsmiljöpolicy:** AFS 2023:1, 7 §: skriftlig när det finns tio eller fler arbetstagare.
- **Imkanalen:** hur ofta den ska rengöras bestämmer kommunen (MSBFS 2014:6). Appen skriver därför *så
  ofta som kommunen har bestämt* och inte en egen siffra.
- **HLR varje år** (kompetensen): Svenska HLR-rådets rekommendation, som i modulens eget innehåll.
- **Gäster utan namn:** vid texten när något rapporteras står *Skriv inga namn eller telefonnummer till
  gäster* (paketets regler om personuppgifter, docs/moduler.md).
- **Krisplanen** (docs/krisplan.md): sju rutiner från kök-appen, som förslag. Het olja släcks med lock
  eller brandfilt, aldrig vatten. Vid misstänkt matförgiftning sparas maten och kommunens
  livsmedelskontroll kontaktas. Inga namn på gäster i rutinerna eller telefonlistan. Stegen är inte
  kontrollerade mot en källa var för sig: de är förslag som köket går igenom.
- **Leveranser** (docs/leveranser.md): kylvaror högst 8 °C (Livsmedelsverkets riktvärde, som för kylen), och
  frysvaror högst −15 °C vid leveransen. Frysvaror ska hålla −18 °C, men en kortvarig höjning till högst
  −15 °C godtas vid transport (LIVSFS 2006:12, 5 §). Frågorna om förpackning och datum kommer från
  kök-appen.

## Inte med än

- **Alkohol.** Kök-appen har ett område i guiden för den som har serveringstillstånd. Det kräver att ett
  område kan gälla eller inte gälla ett företag, och guiden kan inte det än.
- **Nedkylning** som egen logg.
- **Ett demokafé.** Demon är fortfarande verkstaden i paketet Allmänt företag.

## Tester

`src/packs/__tests__/packs.test.ts` (paketets delar, nycklarna, underlaget och gränserna),
`src/core/__tests__/kitchen.db.test.ts` (ett kök läggs upp, reglerna för gränserna, underlaget från
loggarna och en kontroll som görs varje dag) och `e2e/kitchen.spec.ts` (hela vägen i webbläsaren).
