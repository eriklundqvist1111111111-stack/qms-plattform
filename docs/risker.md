# Risker

Modulen **Risker** (`risks`) är riskbedömningen: frågor att gå igenom, egna risker, och hur allvarlig
varje risk är. Utskriften är den skriftliga riskbedömning som Arbetsmiljöverket frågar efter.
Frågelistan kommer från förskoleappen, och matrisen med sannolikhet och konsekvens från avvikelse-appen.

## Vad den gör

- **Frågor ur företagets branschpaket,** delade i områden. Ja betyder att det är bra som det är. Nej är
  en risk. *Gäller inte oss* hoppar över frågan.
- **En risk bedöms med två val:** hur troligt det är (osannolikt, möjligt, troligt) och hur allvarligt
  det blir (lindrigt, allvarligt, mycket allvarligt). Appen räknar ut nivån.
- **En hög risk kräver en åtgärd** med vad som ska göras, ansvarig och datum. Den hamnar i
  handlingsplanen. En lägre risk får en åtgärd om man väljer det.
- **Egna risker** för det som inte finns bland frågorna, till exempel en viss maskin.
- **Genomgången:** när alla frågor är besvarade markerar den ansvariga att riskbedömningen är
  genomgången. Appen säger till när den ska ses över igen, ett år senare.
- **Utskriften** (`/risks/print`) visar varje fråga och egen risk med svar, nivå, vad risken består i
  och åtgärden.

## Nivån

Nivån är sannolikheten (1–3) gånger konsekvensen (1–3):

| Poäng | Nivå |
| --- | --- |
| 1–2 | Låg |
| 3–4 | Medel |
| 6–9 | Hög |

En hög risk är det föreskrifterna kallar en *allvarlig* risk: dokumentationen ska visa vilka riskerna
är och om de är allvarliga, och det står på utskriften.

## Åtgärden

- Åtgärden har alltid **vad, vem och när**: det är det handlingsplanen ska visa (AFS 2023:1).
- Förslaget på åtgärd kommer från paketets fråga och går att ändra. Den som fyller i är förvald som
  ansvarig. Ansvarig måste vara en aktiv person på enheten.
- En risk har högst en öppen åtgärd. Finns det redan en krävs ingen ny, även om nivån höjs.
- Svaret ändras till Ja eller *Gäller inte oss*: den öppna åtgärden bockas av, med kommentaren
  *Besvarat Ja i riskbedömningen.*
- Åtgärden har källan *Risker* i handlingsplanen. Den går att bocka av och ändra där, men inte att ta
  bort.
- En egen risk som tas bort tar med sig sin öppna åtgärd. Klara åtgärder ligger kvar som historik.

## Genomgången

- Alla paketets frågor ska vara besvarade. Annars säger appen hur många som är kvar.
- Varje genomgång sparas som en egen rad med dag, vem, en anteckning och antalet risker per nivå just
  då. Raderna ändras aldrig. De tio senaste visas.
- **Nästa genomgång är ett år efter den senaste.** Föreskrifterna säger *regelbundet* och inte hur ofta;
  ett år är appens val, och följer den årliga uppföljningen av arbetsmiljöarbetet.

## Kopplat till riskerna

Andra delar av appen kan koppla sina rader till en risk (docs/moduler.md, *Hänvisningar mellan moduler*). En
avvikelse med nivån Utökad kan kopplas till en funnen risk eller en egen risk (docs/avvikelser.md). Risksidan
visar då listan *Kopplat till riskerna*: ärendet, vilken risk det gäller och om det är öppet. Händer något
som en risk handlar om kan den behöva bedömas om. De risker som går att koppla till är de som är funna
(svaret Nej på en fråga) och de egna.

## På översikten, i menyn, i Året och i guiden

| Var | Vad |
| --- | --- |
| Gör det här först | En försenad genomgång, märkt *Brådskar*. En påbörjad bedömning som aldrig blivit genomgången står kvar (utan att brådska) tills den är det. |
| Menyn | En siffra vid *Risker* när genomgången är försenad. |
| Året | *Se över riskbedömningen*, med nästa datum, när båda modulerna är på. |
| Påminnelser | Nästa genomgång är med i veckans sammanfattning. Den har ingen egen ansvarig, så ingen får den dagliga påminnelsen. |
| Kom igång-guiden | Frågan om riskbedömning besvaras av appen när bedömningen är genomgången det senaste året (`risks.done`), och guidens åtgärd bockas av. Vid Nej leder frågan hit. |

## Vem får göra vad

| | Ansvarig | Personal och skyddsombud | Läsare |
| --- | --- | --- | --- |
| Se bedömningen och skriva ut den | ja | ja | ja |
| Svara på frågor, bedöma och lägga till egna risker | ja | ja | nej |
| Ta bort en egen risk | ja | nej | nej |
| Markera genomgången | ja | nej | nej |

Riskbedömningen görs tillsammans med personalen och skyddsombudet. Därför får alla som kan skriva vara
med och bedöma, men det är den ansvariga som säger att den är genomgången.

## Så är det byggt

| Del | Var |
| --- | --- |
| Reglerna: nivån, vad en hög risk kräver, läget, nästa genomgång | `src/modules/risks/rules.ts` |
| Spara en bedömning, ta bort en egen risk, genomgången | `src/modules/risks/write.ts` |
| Läsa bedömningen | `src/modules/risks/store.ts` |
| Paketets del: områden och frågor | `src/modules/risks/content.ts`, `src/packs/general/risks.ts` |
| Krokarna | `src/modules/risks/hooks.tsx` |
| Sidorna | `src/app/(app)/(risks)/risks/` |

Tabellerna är `Risk` (en rad per besvarad fråga eller egen risk) och `RiskReview` (en rad per
genomgång). Båda hör till enheten och loggas i ändringsloggen. Loggen visar frågans text, och
sannolikhet och konsekvens i ord.

**Utan paket** har modulen inga frågor, bara egna risker. Den fungerar ändå.

## Frågorna i paketet Allmänt företag

35 frågor i sex områden (`src/packs/general/risks.ts`). Frågorna är egna formuleringar. Det som redan
frågas i Kom igång-guiden (rutiner, rapportering, brandskydd) frågas inte igen. Nycklarna byts aldrig.

| Område | Frågor | Vad det gäller |
| --- | --- | --- |
| Lokaler och ordning | 6 | Ljus, luft, buller, golv, el och personalutrymmen |
| Lyft och arbetsställningar | 5 | Tunga lyft, ställningar, upprepat arbete, arbetsplatsen, kunskap |
| Maskiner, verktyg och fordon | 7 | Skydd, genomgång, underhåll, truck, trafik, arbete på höjd, skyddsutrustning |
| Kemikalier, damm och rök | 6 | Förteckning, säkerhetsdatablad, märkning, förvaring, skydd, utsug |
| Arbetet och samarbetet | 6 | Arbetsmängd, tydlighet, kunskap, arbetstid, samarbete, kränkningar |
| Ensamarbete, hot och resor | 5 | Hjälp vid ensamarbete, riskfyllt arbete, hot, kontanter, resor i tjänsten |

## Källorna

Kontrollerade mot Arbetsmiljöverkets webbplats (av.se) i december 2026:

- **Riskbedömning** (av.se, Riskbedömning av arbetsmiljön): risken bedöms genom att väga samman
  sannolikheten och konsekvensen, det ska avgöras om den är allvarlig, och riskbedömningen ska alltid
  dokumenteras skriftligt. AFS 2023:1: dokumentationen ska visa vilka riskerna är och om de är
  allvarliga, och åtgärder som inte görs omedelbart står i en skriftlig handlingsplan med när och vem.
- **Truck** (av.se, Kunskaper och tillstånd för säker truckanvändning): alla truckförare ska ha
  arbetsgivarens skriftliga tillstånd.
- **Kemikalier** (av.se, Kemiska risker): arbetsgivaren ska skriva ner vilka kemiska riskkällor som
  finns (förteckning, AFS 2023:10), och behållare ska vara märkta.
- **Hot och ensamarbete** (AFS 2023:2, 5 och 6 kap.): säkerhetsrutiner för arbete med risk för våld
  eller hot, och ensamarbete med påtaglig risk för kroppsskada kräver att arbetstagaren snabbt kan få
  hjälp.
- **Arbetsbelastning och kränkande särbehandling** (AFS 2023:2, 2 kap.).

Gränserna i matrisen (1–2, 3–4, 6–9) kommer från avvikelse-appen och är ett vanligt sätt att dela upp
en 3×3-matris. De står inte i någon föreskrift.

Inte kontrollerade mot en föreskrift, utan vanliga punkter i en riskbedömning: frågorna om lokaler,
belastning, maskinskydd, arbete på höjd och resor i tjänsten. De säger inget om gränsvärden.

## Inte med än

- Riskbedömning inför en ändring i verksamheten, som ett eget ärende.
- Riskbedömning per plats eller arbetsmoment.
- Utskriften som PDF: den skrivs ut eller sparas som PDF från webbläsaren.
- Kemikalieregister (kommer som eget register, docs/moduler.md).

## Tester

`src/modules/risks/__tests__/rules.test.ts` (nivån, vad som krävs, läget, paketets frågor och
ändringsloggens meningar), `src/core/__tests__/risks.db.test.ts` (åtgärden i handlingsplanen,
genomgången, guiden och spärren) och `e2e/risks.spec.ts` (hela flödet i ett eget företag, rollerna och
att modulen går att stänga av).
