# Ändringshantering

Modulen **Ändringshantering** (`changes`) är till för det företaget *planerar* att göra: en ny maskin, en ny
leverantör, en flytt eller ett nytt arbetssätt. Avvikelserna tar hand om det som redan har hänt, och riskerna
bedömer verksamheten som den är. En ändring ska bedömas **innan** den görs. Inom flyg kallas det ofta
*Management of Change*, och ISO 9001 frågar efter det i avsnitt 6.3 och 8.5.6.

Modulen är inte med från början i något paket. Den slås på under *Inställningar → Moduler*. Koden:
`src/modules/changes` och `src/app/(app)/(changes)/changes`.

Den byggdes i två delar: förslag, bedömning och godkännande (del 1), och genomförande, uppföljning,
revisionsmappen och underlag till kravlistorna (del 2).

## Stegen

| Steg | Vem | Vad |
| --- | --- | --- |
| 1. **Förslag** | Alla som arbetar i appen (inte läsare) | Vad ändringen gäller, vad som ska ändras, varför, när, och vem som håller i den. |
| 2. **Bedömning** | En ansvarig | Fasta frågor om vad som påverkas. Varje fråga får Ja eller Nej. Ett Ja ska ha en rad om vad som behöver göras. Och frivilligt: vad som kan gå fel. |
| 3. **Godkännande** | En **annan** ansvarig än den som föreslog | Skriver under med sitt lösenord. Eller avslår, med en orsak. |
| 4. **Genomförande** | Den som håller i ändringen | Det som behöver göras ligger i handlingsplanen. När allt är klart markeras ändringen som genomförd, och får en dag för uppföljning. |
| 5. **Uppföljning** | Den som håller i ändringen, eller en ansvarig | *Blev det som ni tänkte?* Ja stänger ändringen. Nej skickar den tillbaka till bedömning. |

- **Varje ändring får ett nummer** (Ä-1, Ä-2 …) per enhet. Numret återanvänds aldrig (`ChangeCounter`).
- **Förslaget går att ändra** av den som föreslog eller en ansvarig, tills ändringen är godkänd eller avslagen.
  Ändras det efter bedömningen går det tillbaka till bedömning: det som godkänns ska vara det som bedömdes.
- **Bedömningen går att göra om** tills ändringen är godkänd.
- **Den som föreslog får aldrig godkänna eller avslå sin egen ändring** (användarens val). Det kontrolleras på
  servern. Den som bedömde får godkänna, om det inte är samma person som föreslog. Finns bara en ansvarig
  säger sidan att en till behöver bjudas in.
- **Lösenordet är underskriften** (`src/core/sign.ts`), som för dokumenten. I demon räcker det att skriva något.
- **Inget läggs i handlingsplanen förrän ändringen är godkänd.** Då blir varje Ja en åtgärd, hos den som
  håller i ändringen och med dagen ändringen är planerad till. Åtgärdens källa är *Ändringshantering*
  (`Action.source` är `changes`, `sourceKey` är ändringens id och frågans nyckel).
- **En avslagen ändring** ligger kvar med orsaken, och visas med *Visa även stängda och avslagna*.

## Genomförd och uppföljd

- **Genomförd** går ändringen att markera först när allt som kom från bedömningen är klart i handlingsplanen.
  Det kontrolleras på servern. Gav bedömningen inget att göra går det direkt efter godkännandet.
- **Dagen för uppföljning** väljs då. Trettio dagar är förvalt (`FOLLOW_UP_DAYS`), och går att ändra för varje
  ändring (användarens val: uppföljning efter en tid).
- **Uppföljningen** går att göra när som helst efter det, också före dagen. Den ska ha en rad om vad man såg.
- **Ja** stänger ändringen. **Nej** skickar den tillbaka till bedömning: bedömningen finns kvar att ändra i,
  godkännandet tas bort, och ändringen ska godkännas på nytt. Det som uppföljningen visade står på förslaget.
  Åtgärderna från den första omgången ligger kvar som klara, och en ny omgång kan ge nya.
- **Vem:** den som håller i ändringen, eller en ansvarig.

## Frågorna i bedömningen

Modulens egna frågor (`defaults.ts`). Ett branschpaket kan byta ut dem (`content.changes`, docs/moduler.md).
Frågorna kommer alltid från innehållet, aldrig från det webbläsaren skickar. Nycklarna byts aldrig: svaren
sparas på dem, och ändringsloggen slår upp frågans text på nyckeln.

| Nyckel | Fråga |
| --- | --- |
| `dokument` | Behöver dokument, rutiner eller instruktioner ändras? |
| `risker` | Ger ändringen nya risker, eller ändrar den risker som redan är bedömda? |
| `utbildning` | Behöver någon utbildas eller informeras? |
| `utrustning` | Påverkas utrustning, lokaler eller system? |
| `omvarld` | Behöver kunder, leverantörer eller myndigheter få veta, eller ge tillstånd? |

## På översikten och i menyn

- En ansvarig får *Bedöm ändringen Ä-1 …* när ett förslag väntar, och *Godkänn ändringen Ä-1 …* när en
  bedömd ändring väntar som hen inte själv har föreslagit. Inget av det brådskar.
- Den som håller i en ändring (och en ansvarig) får *Markera ändringen Ä-1 … som genomförd* när allt i
  handlingsplanen är klart, och *Följ upp ändringen Ä-1 …* när dagen har kommit.
- Siffran i menyn är det som väntar på bedömning eller godkännande.

## Året, påminnelserna, kravlistorna och revisionsmappen

- **Året** visar uppföljningarna som väntar, när båda modulerna är på (kroken `scheduled`).
- **Påminnelserna** tar med uppföljningen, till den som håller i ändringen (kroken `due`). Mejlet har bara
  numret och rubriken.
- **Underlaget `changes.handled`** visar att ändringar planeras och följs upp. Inga ändringar inlagda, en
  uppföljning som skulle ha gjorts, eller ett förslag som har väntat mer än trettio dagar: *se över*. Annars
  *i ordning*. ISO-listans krav 6.3 pekar på det (docs/revision.md).
- **Revisionsmappen** får filen *Ändringar*: de som kom in eller stängdes under perioden, och de som pågår.
  En rad per ändring, med vem som föreslog, bedömde och godkände, vad som skulle göras, och uppföljningen.

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare |
| --- | --- | --- | --- |
| Se ändringarna | ja | ja | ja |
| Föreslå en ändring, ändra sitt eget förslag | ja | ja | nej |
| Bedöma, ändra andras förslag | ja | nej | nej |
| Godkänna eller avslå (aldrig sitt eget förslag) | ja | nej | nej |
| Markera som genomförd och följa upp | ja | den som håller i ändringen | nej |

## Ändringsloggen

Tabellen `Change` loggas som allt annat (docs/andringslogg.md), med en mening per steg: *Föreslog ändringen
Ä-1 Ny svets i hall B*, *Bedömde …*, *Godkände …*, *Avslog …*. Bedömningen visas med frågorna utskrivna.
Räkneverket loggas inte.

## Demon

Verkstaden har två ändringar: en som är genomförd och följs upp om två månader (*Byte av städleverantör*) och
en som avslogs (*Nattskift i måleriet*). Ingen väntar på något i dag och ingen har åtgärder: då skulle demons
översikt och handlingsplan ändras, och testerna räknar på dem.

## Inte med än

Koppling till en risk eller ett dokument i de andra modulerna (kroken `references`), och en egen
inställning för hur många dagar som är förvalda till uppföljningen.

## Tester

`src/modules/changes/__tests__/rules.test.ts` (innehållet, förslaget, bedömningen, vem som får godkänna och
ändringsloggen), `src/core/__tests__/changes.db.test.ts` (flödet, åtgärderna, spärren mellan enheter) och
`e2e/changes.spec.ts` (hela flödet med två ansvariga, avslag, demon, och att modulen går att stänga av).
