# Brandskydd

Modulen **Brandskydd** (`fire`) är det systematiska brandskyddsarbetet på papper: vem som ansvarar för
vad, var utrustningen finns, reglerna, utbildningen och utrymningsövningarna. Hämtad från förskoleappen.

Själva kontrollen av släckare, varnare och utrymningsvägar görs med en checklista i modulen Kontroller
(docs/kontroller.md). Paketet Allmänt företag har ett förslag, *Kontroll av brandskyddet*.

## Så har vi det

Sidan `/fire` har fem delar. Varje del sparas för sig, och sidan visar hur många som är ifyllda.

| Del | Vad som fylls i |
| --- | --- |
| Vem ansvarar för brandskyddet? | Vi själva, hyresvärden eller delat. Vem som sköter vad (krävs när ansvaret är delat), hyresvärden med kontakt, och vem som håller i brandskyddet hos er. |
| Utrustningen | Var släckare, brandvarnare eller larm och brandfilt finns. |
| Återsamlingsplatsen | Där alla samlas och räknas in. |
| Regler för det som kan orsaka brand | Ett förslag på sex regler (heta arbeten, laddning av batterier, brännbart material, brandfarliga vätskor, rökning och levande ljus, sist ut), som företaget ändrar. |
| Brandskyddsutbildningen | Senaste datum, och vem som höll den. Appen säger till efter tre år. |

Bara den ansvariga ändrar delarna. Alla ser dem.

## Utrymningsövningar

Sidan `/fire/drills`. Varje övning sparas som en egen rad som aldrig ändras:

- **När** (inte i framtiden) och **hur många** som var med. Båda krävs.
- Tid tills alla var ute, och hur övningen gick till (till exempel *Oanmäld, under lunchen*).
- **Sex punkter att bocka av** när de fungerade: larmet nådde alla, lokalerna kontrollerades, dörrarna
  stängdes, utrymningsvägarna gick att använda, besökare och inhyrda kom med ut, och alla räknades in.
  Det som inte är bockat visas som *Fungerade inte*.
- Vad som gick bra och vad som ska bli bättre.
- **En åtgärd** till handlingsplanen, om man skriver en. Den som registrerar övningen blir ansvarig,
  med 30 dagar på sig.
- **Nästa övning:** ett valt datum, annars ett år efter den här.

Alla som kan skriva får registrera en övning.

## På översikten, i menyn, i Året och i guiden

| Var | Vad |
| --- | --- |
| Gör det här först | *Dags för utrymningsövning* och *Dags för brandskyddsutbildning* när datumet har passerat, märkta *Brådskar*. |
| Menyn | En siffra vid *Brandskydd* när något är försenat. |
| Året | *Utrymningsövning* och *Brandskyddsutbildning*, med nästa datum. |
| Påminnelser | Samma två datum, i veckans sammanfattning. |
| Kom igång-guiden | Tre frågor besvaras av appen: vem som ansvarar (`fire.responsibility`), reglerna (`fire.rules`), och att personalen har övat eller utbildats de senaste tre åren (`fire.practice`). Frågorna om utrustningen och utrymningsvägarna leder hit, men besvaras inte av appen: att det står var släckarna finns betyder inte att de finns. |
| Kontroller | När modulen Kontroller är på visar sidan en länk dit. |

## Utskriften

`/fire/print` är det systematiska brandskyddsarbetet som dokument: de fem delarna och de fem senaste
övningarna. Det är det räddningstjänsten frågar efter vid en tillsyn.

## Innehållet

Förslaget på regler och övningens punkter är **modulens eget innehåll**
(`src/modules/fire/defaults.ts`). Ett branschpaket kan byta ut det (`content.fire`): en förskola räknar
barnen, ett kök har fritösen. Nycklarna byts aldrig när de är i bruk.

## Så är det byggt

| Del | Var |
| --- | --- |
| Reglerna | `src/modules/fire/rules.ts` |
| Spara | `src/modules/fire/write.ts` |
| Läsa | `src/modules/fire/store.ts` |
| Innehållet | `src/modules/fire/defaults.ts`, formen i `content.ts` |
| Krokarna | `src/modules/fire/hooks.tsx` |
| Sidorna | `src/app/(app)/(fire)/fire/` |

Tabellerna är `FireInfo` (en rad per enhet) och `FireDrill` (en rad per övning). Båda hör till enheten
och loggas i ändringsloggen.

## Källorna

Kontrollerad mot källan i december 2026:

- **Lagen om skydd mot olyckor 2 kap. 2 §** (riksdagen.se): ägare eller nyttjanderättshavare ska i
  skälig omfattning hålla utrustning för släckning av brand och för livräddning, och i övrigt vidta de
  åtgärder som behövs för att förebygga brand och hindra eller begränsa skador av brand.

Lagen säger inte hur brandskyddet ska dokumenteras eller hur ofta något ska göras. Det här är appens
egna val, hämtade från förskoleappen och kök-appen, och inte kontrollerade mot någon föreskrift:

- delarna i *Så har vi det* (de följer det som brukar kallas systematiskt brandskyddsarbete);
- **tre år** mellan brandskyddsutbildningarna;
- **ett år** till nästa utrymningsövning, om inget annat väljs;
- förslaget på regler, och punkterna vid en övning.

Räddningstjänsten i kommunen kan ha egna råd om hur ofta en verksamhet ska öva och utbilda. De går före
appens förval.

## Inte med än

- En egen kontroll i modulen: den görs i Kontroller.
- Ritningar och utrymningsplaner som filer (uppladdning av filer är avstängd tills vidare).
- Tillstånd för heta arbeten och brandfarlig vara, med datum som går ut (register med datum, steg 8).
- Egna demoföretag och innehåll för kök och förskola (steg 10 och 11).

## Tester

`src/modules/fire/__tests__/rules.test.ts` (innehållet, delarna, övningen och ändringsloggens meningar),
`src/core/__tests__/fire.db.test.ts` (allt mot databasen, guiden, påminnelserna och spärren) och
`e2e/fire.spec.ts` (hela flödet i ett eget företag, rollerna och att modulen går att stänga av).
