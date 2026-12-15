# Loggar

Modulen **Loggar** (`logs`) är steg 10a i planen: det som mäts regelbundet mot en gräns, till exempel
temperaturen i ett kylrum eller trycket i en kompressor. Idén kommer från kök-appens temperaturlogg, men
är byggd för vilka mätvärden som helst: sorterna och gränserna är innehåll, så paketet Kök (docs/kok.md)
har kyl, frys och varmhållning med livsmedelsreglernas gränser.

Modulen är inte med från början i paketet Allmänt företag. Den slås på under *Inställningar → Moduler*.

## Så fungerar det

- **Mätpunkter** läggs in av den ansvariga under *Loggar*: vad som mäts, sorten, enheten, gränsen (lägsta,
  högsta eller båda), hur ofta det mäts och platsen. En mätpunkt utan gräns går också bra: då loggas
  värdet bara.
- **Mätvärden** loggas av alla som kan skriva. *Logga mätvärden* visar alla mätpunkter i ett formulär, med
  det som är dags att mäta först. Det som hoppas över sparas inte.
- **Via platsens QR-kod** (`/m/<kod>`, docs/platser.md) loggas platsens mätpunkter utan inloggning: alla i
  ett formulär, så att en runda i köket är en skanning. Den som loggar skriver sitt namn, och mobilen
  minns det. Sidan visar gränsen och det senaste värdet, men inga namn på personer.
- **Utanför gränsen** syns direkt när värdet skrivs. Då måste man välja vad man gjorde (till exempel
  *Mäter igen snart*), och kan skriva en anteckning.
- **Värdet sparas med gränsen det mättes mot.** Ändras gränsen senare behåller de gamla värdena sitt läge.
- **Utskriften** (*Utskrift* på sidan Loggar) visar varje mätpunkt med gränsen och alla värden de senaste
  trettio dagarna, till exempel till en inspektör. Längre perioder finns i revisionsmappen.

## Utan täckning

Bakom platsens QR-kod fungerar loggarna också när mobilen saknar nät, till exempel i ett kylrum:

- Går värdena inte att skicka **sparas de i mobilen**, och sidan säger det. De skickas av sig själva när
  nätet är tillbaka, när sidan öppnas igen och var 30:e sekund. Formuläret visar hur många som väntar.
- Värdet räknas från **när det mättes**, inte från när det kom fram, om det är högst tre dygn gammalt
  och mobilens klocka inte ligger i framtiden. Annars gäller tiden då det kom fram.
- **Samma omgång sparas bara en gång,** även om mobilen skickar den två gånger (den får ett eget id).
- Det som måste fyllas i kontrolleras **i mobilen innan värdena sparas**: namnet, att värdet är ett tal,
  och vad man gjorde när värdet är utanför gränsen. Annars skulle felet upptäckas först när nätet är
  tillbaka, och då är ingen kvar som kan rätta det. Servern kontrollerar allt en gång till.
- Ett värde som kommer in i efterhand **styr inte åtgärden** om det redan finns ett nyare värde: gårdagens
  för varma kyl öppnar ingen åtgärd när kylen är mätt och kall i dag.
- Det servern nekar när kön skickas (till exempel om platsen har stängts av under tiden) tas bort ur kön.

Kön är byggklossen `src/core/offline-queue.ts`, som rapportsidan också använder (docs/avvikelser.md).
Värdena skickas till `/api/log`. **I appen** (inloggad) finns ingen kö: saknas nätet säger sidan att det
inte gick att skicka, och det man skrev står kvar.

## Hur ofta

| Val | Dags att mäta när |
| --- | --- |
| Två gånger om dagen | det inte finns något värde i den här halvan av dagen (före eller efter klockan 14) |
| Varje dag | det inte finns något värde i dag |
| Varje vecka | det har gått sju dagar sedan senast |
| Varje månad | det har gått en månad sedan senast |
| Vid behov | aldrig |

Dagen och klockan räknas i svensk tid. Appen vet inte vilka dagar ett företag har stängt: en stängd dag
står mätpunkten som *Dags att mäta*, men det brådskar inte och ger ingen åtgärd.

## Utanför gränsen

Ett värde utanför gränsen ger **en åtgärd som brådskar** i handlingsplanen, *Kontrollera <namn>*, med
värdet, gränsen och vad som gjordes. En mätpunkt har högst en öppen sådan åtgärd. **När nästa värde är
inom gränsen bockas åtgärden av** av sig själv, med värdet som kommentar.

| Var | Vad som visas |
| --- | --- |
| Gör det här först | Mätpunkten som är utanför gränsen, märkt *Brådskar*, så länge åtgärden är öppen. Åtgärden visas då inte en gång till. Det som är dags att mäta står också där, utan att brådska. |
| Menyn | En siffra vid *Loggar*: antalet mätpunkter utanför gränsen. |
| Handlingsplanen | Åtgärden *Kontrollera <namn>*. |
| Kravlistorna | Underlaget `logs.kept`: mätt i tid och inom gränserna (i ordning), inte mätt i tid (se över) eller utanför gränsen (brist). |
| Ledningens genomgång | Samma underlag, under *Kontroller och mätningar*. |
| Kom igång-guiden | Uppgiften `logs.any`: det finns en mätpunkt. |
| Revisionsmappen | *Loggar* (mätpunkterna som de är i dag) och *Mätvärden under perioden* (alla värden). |

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare | Via QR-koden |
| --- | --- | --- | --- | --- |
| Se mätpunkterna och loggen | ja | ja | ja | bara gränsen och det senaste värdet |
| Logga ett värde | ja | ja | nej | ja, på platsens mätpunkter |
| Lägga till och ändra mätpunkter | ja | nej | nej | nej |
| Ta bort ett värde som lagts in fel | ja | nej | nej | nej |

## Ändringsloggen

Mätpunkterna loggas som allt annat: *Lade till mätpunkten*, *Ändrade mätpunkten*, *används inte längre*.

**Mätvärdena är själva en logg, och skrivs inte en gång till i ändringsloggen.** Ett värde går inte att
ändra i appen. Tas ett värde bort står det i ändringsloggen, med värdet (*Tog bort ett mätvärde från
Kylrum 1*). Databasens trigger på tabellen gäller bara ändring och borttagning (docs/andringslogg.md).
Ett kök med fem kylar som mäts två gånger om dagen skulle annars ge tiotusentals rader om året i
ändringsloggen, och dränka allt annat där.

## Innehållet

Sorterna och valen för vad som gjordes är modulens innehåll (`src/modules/logs/defaults.ts`), och ett
branschpaket kan byta ut det (`content.logs`).

- **En sort** fyller i enheten, gränsen och hur ofta när en mätpunkt läggs in. Modulens egna sorter
  (temperatur, luftfuktighet, tryck) har inga gränser: dem sätter företaget.
- **En sort kan vara en regel** (`strict`), till exempel en gräns ur livsmedelsreglerna: företaget får
  välja en strängare gräns, men aldrig en mildare eller ingen. Det kontrolleras på servern.
- **Vad man gjorde** när värdet var utanför gränsen är en lista för alla sorter, och en sort kan ha en
  egen (i ett kök: flyttade maten, slängde maten).

Modulens eget innehåll har inga gränser ur lagar eller föreskrifter, så det finns ingen källa att
kontrollera här. Paketet Kök har kyl, frys och varmhållning med Livsmedelsverkets riktvärden som regler
(docs/kok.md).

## Skydd på sidan utan inloggning

- Enheten kommer från platsens kod, och mätpunkterna måste höra till platsen. Gränserna och valen för vad
  som gjordes hämtas på servern, aldrig från mobilen: därifrån kommer bara värdet, valets nummer,
  anteckningen och namnet.
- Högst 60 mätvärden via QR-koden per enhet på tio minuter.
- Ett dolt fält som stoppar robotar, som på rapportsidan.
- Är modulen avstängd, platsen avstängd eller koden okänd finns sidan inte.

## Så är den byggd

| Del | Fil |
| --- | --- |
| Reglerna: värdet, gränserna, hur ofta, läget, det som skickas in | `src/modules/logs/rules.ts` |
| Spara mätpunkter och mätvärden, åtgärden utanför gränsen | `src/modules/logs/write.ts` |
| Läsa mätpunkterna med senaste värde och läge | `src/modules/logs/store.ts` |
| Formuläret för mätvärden (appen och QR-sidan) | `src/modules/logs/log-form.tsx` |
| Kön i mobilen, och dit värdena skickas | `src/modules/logs/offline-queue.ts`, `src/app/api/log/route.ts` |
| Utskriften | `src/app/(app)/(logs)/logs/print/page.tsx` |
| Krokarna: översikten, menyn, platserna, underlaget, revisionsmappen, ändringsloggen | `src/modules/logs/hooks.tsx` |
| Sidorna i appen | `src/app/(app)/(logs)/logs/` |
| Sidan bakom QR-koden | `src/app/m/[code]/` |

Två tabeller, `LogPoint` och `LogReading`, som hör till enheten.

Talen (hur ett värde skrivs och läses, `src/core/numbers.ts`) och det som läses ur mobilens kö (tiden och
mobilens id, `src/core/offline-input.ts`) ligger i grunden: leveranserna (docs/leveranser.md) använder
samma. Fälten för värden och gränser öppnar mobilens vanliga tangentbord: sifferknapparna på en iPhone har
inget minustecken, och en frys har minusgrader.

## Demon

Tre mätpunkter i *Lindqvist Mekaniska*: temperaturen och luftfuktigheten i lagret (loggas via QR-koden i
Lagret) och tryckluften. Alla är mätta i tid och inom gränserna, så att demons översikt är som förut. I
loggen för luftfuktigheten finns ett värde utanför gränsen som rättades till. Inga åtgärder läggs in.

## Tester

`src/modules/logs/__tests__/rules.test.ts` (värdet, gränserna, hur ofta, det som skickas in, tiden från
mobilen, innehållet), `src/core/__tests__/logs.db.test.ts` (mätpunkterna, åtgärden utanför gränsen,
översikten, ändringsloggen, QR-kodens begränsning till platsen, skyddet, samma omgång två gånger, värden
som kommer in i efterhand, revisionsmappen, spärren och demon) och `e2e/logs.spec.ts` (hela vägen i ett
eget företag, i appen och via QR-koden, utan täckning, utskriften, modulen av och på, demon och rollerna).
