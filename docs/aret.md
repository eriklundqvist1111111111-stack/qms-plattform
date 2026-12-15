# Året

Modulen `year` (steg 2b i planen): det som återkommer, som skyddsronden, internrevisionen och
ledningens genomgång. Hämtad från qms-appen och byggd om för modulerna, enheterna, språken och
utseendet här. Koden: `src/modules/year` och `src/app/(app)/(year)/year`.

## Vad den gör

Företaget lägger in det som ska göras med jämna mellanrum. Appen håller reda på **när det är dags
nästa gång**, säger till när något är försenat, och sparar **historiken** över när det gjordes och av
vem, så att den går att visa vid en revision.

## Listan (`/year`)

- En rad per aktivitet, **den som ska göras först står överst**.
- Läget står alltid med ett ord: **Försenad**, **Inom 4 dagar** eller **Planerad**. Vad som räknas som
  snart styrs av enhetens varningstid (Inställningar, docs/grunden.md).
- Knapparna överst visar alla, de försenade, de som ska göras snart och de planerade, med antal.
- På mobilen står intervallet och den ansvariga under namnet, så att datum och läge alltid syns.

## En aktivitet (`/year/<id>`)

| Uppgift | Regel |
| --- | --- |
| Vad ska göras | Krävs. Fältet föreslår vanliga aktiviteter, men kunden skriver vad den vill. |
| Hur ofta | Varje månad, varannan månad, varje kvartal, varje halvår, varje år, vartannat år eller vart tredje år. |
| Nästa gång | Ett datum. |
| Ansvarig | En av användarna, eller ingen. |
| Anteckning | Fri text: vad som ska göras eller var underlaget finns. |

- **Markera som gjord:** datumet (i dag från början, aldrig i framtiden) och en rad om hur det gick.
  **Nästa gång blir dagen då den gjordes plus intervallet**, så att en försenad rond inte ger en för
  kort tid till nästa. Formuläret visar det nya datumet innan man sparar.
- **Historiken** visar varje gång: datum, vem som registrerade det och anteckningen.
- **Ändra uppgifterna:** även nästa datum går att flytta för hand.
- **Ta bort aktiviteten:** bara den ansvariga, och en ruta ska kryssas i. Historiken tas bort med den,
  men står kvar i ändringsloggen.

## På översikten och i menyn

- **Gör det här först:** försenade aktiviteter, märkta *Brådskar*. En visas med sitt namn, flera
  samlas på en rad som leder till listan med de försenade.
- **Året:** de fem närmaste, med ansvarig, datum och läge.
- **Siffran vid *Året* i menyn:** antalet försenade. Är inget försenat visas ingen siffra.

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare |
| --- | --- | --- | --- |
| Se listan och historiken | ja | ja | ja |
| Lägga in och ändra aktiviteter, markera som gjord | ja | ja | nej |
| Ta bort en aktivitet | ja | nej | nej |

## Ändringsloggen

De två tabellerna (`Activity`, `ActivityCompletion`) loggas av databasen som allt annat
(docs/andringslogg.md). Loggen visar meningar och namn i stället för id: *Lade till aktiviteten
Skyddsrond*, *Markerade Skyddsrond som gjord*, *Nästa gång för Skyddsrond flyttades*, med intervallet
i ord och den ansvarigas namn.

## Demon

Fem påhittade aktiviteter i *Lindqvist Mekaniska*: en försenad (Skyddsrond, med två gånger i
historiken), en som ska göras om 4 dagar (Kontroll av brandskyddet) och tre planerade (Uppföljning av
kvalitetsmålen, Internrevision och Medarbetarsamtal). Datumen räknas från dagen då demon återställs.
Ledningens genomgång är inte en aktivitet här: den görs under Revision, som visar nästa gång i Året
(docs/revision.md).

## Kontrollerna i Året

Är *Kontroller och ronder* på visas checklistorna under årets egna aktiviteter, med nästa datum och
läge, så att allt som återkommer går att se på ett ställe (docs/kontroller.md). De räknas inte in i
årets antal, och sköts på sin egen sida.

## Excel

Listan går att ta ut till Excel med länken vid listan (docs/excel.md). Att läsa in aktiviteter från
Excel finns inte än.

## Inte med än

- Att rätta eller ta bort en rad i historiken (en felaktig rad står kvar; nästa datum går att flytta för
  hand).
- Att en aktivitet öppnar något i en annan modul, t.ex. att skyddsronden startar en kontroll (steg 4)
  eller att en brist blir en åtgärd direkt härifrån.
- Påminnelser med e-post (steg 5).
- Färdiga aktiviteter med datum. Fältet föreslår namn, och förslagen kommer från företagets branschpaket
  (docs/moduler.md). Inget läggs in av sig självt: ett datum som ingen har bestämt blir bara försenat.

## Tester

`src/modules/year/__tests__/rules.test.ts` (lägen, intervall, indata och ändringsloggens meningar),
`src/core/__tests__/units.db.test.ts` (spärren, demon och loggen) och `e2e/year.spec.ts` (listan, ny
aktivitet, markera som gjord, ändra, ta bort och rollerna). `e2e/modules.spec.ts` stänger av modulen
och ser att den inte syns någonstans.
