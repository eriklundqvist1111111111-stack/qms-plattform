# Dokument och rutiner

Modulen `documents` (steg 2 i planen). Hämtad från qms-appen och byggd om för modulerna, enheterna,
språken och utseendet här. Koden: `src/modules/documents` och `src/app/(app)/(documents)/documents`.

## Vad den gör

Ett **register** över företagets styrande dokument: policyer, rutiner, instruktioner, blanketter. Appen
håller reda på vilken version som gäller, vem som äger dokumentet och när det ska granskas nästa gång.
**Själva filen ligger kvar hos kunden** (i deras mappar, SharePoint eller pärm). I registret står var
den finns. Se beslutet i docs/beslut.md.

## Registret (`/documents`)

- En rad per dokument med den gällande versionen. **Det som brådskar står först:** försenade, sedan
  de som ska granskas snart, sedan resten efter datum.
- Läget står alltid med ett ord: **Försenad**, **Inom 9 dagar**, **Planerad** eller **Ersatt**.
- Sök på ID, titel eller plats. Filtrera på område, typ och läge. *Visa även ersatta versioner* tar
  fram historiken i samma lista.
- Sökfältet i menyn söker i registret från vilken sida som helst.
- På mobilen står område och ägare under titeln, så att datum och läge alltid syns.

## Ett dokument (`/documents/<id>`)

| Uppgift | Regel |
| --- | --- |
| ID-nummer | Unikt i enheten. Sparas med stora bokstäver (`RUT-012`). |
| Titel | Krävs. |
| Område och typ | Väljs ur företagets egna listor. |
| Ägare | En av användarna, eller ingen. Ägaren är den som ska se till att granskningen blir gjord. |
| Var filen finns | Fri text, t.ex. *Kvalitet / Rutiner* eller en länk. |

En **version** har nummer, datum då den signerades och hur länge den gäller (6 månader, 1, 2, 3, 4
eller 5 år). **Granskas senast** räknas ut: signerad + giltighetstiden.

- **Registrera en ny version:** numret måste vara högre än det förra (`2` < `10`, `1.2` < `1.10`).
  Appen föreslår nästa nummer. Den förra versionen blir **Ersatt** från den nya versionens datum och
  finns kvar i historiken. Den tas aldrig bort.
- **Rätta den gällande versionen:** för skrivfel. Ändringen syns i ändringsloggen.
- **Ta bort dokumentet:** bara den ansvariga, och ID-numret skrivs in för att bekräfta. Det som togs
  bort står kvar i ändringsloggen.

## Områden och typer (`/documents/settings`)

Bara den ansvariga. Företaget har sina egna **områden** (t.ex. Kvalitet, Arbetsmiljö) och **typer**
(Policy, Rutin, Instruktion, Blankett, Manual). När modulen slås på första gången läggs förslagen från
företagets branschpaket in (docs/moduler.md), på företagets språk, så att det går att börja direkt.
Har paketet inga förslag används modulens egna. De går att byta namn på, och det som inte används
går att ta bort.

Hur långt i förväg ett dokument visas som *Snart* styrs av enhetens **varningstid**, som står under
*Inställningar* och gäller hela appen (docs/grunden.md).

## På översikten och i menyn

- **Gör det här först:** försenade granskningar står överst, märkta *Brådskar*. Ett dokument visas med
  sitt namn, flera samlas på en rad som leder till listan med de försenade.
- **Kommande granskningar:** de fem närmaste, med ägare, datum och läge.
- **Siffran vid *Dokument* i menyn:** antalet försenade. Är inget försenat visas ingen siffra.

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare |
| --- | --- | --- | --- |
| Se registret och historiken | ja | ja | ja |
| Lägga in och ändra dokument, registrera och rätta versioner | ja | ja | nej |
| Ta bort dokument, sköta områden och typer | ja | nej | nej |

## Ändringsloggen

De fyra tabellerna (`Document`, `DocumentVersion`, `DocumentArea`, `DocumentType`) loggas av databasen
som allt annat (docs/andringslogg.md). Loggen visar meningar och namn i stället för id:
*Lade in dokumentet RUT-012 Kalibrering av mätverktyg*, *Registrerade version 4 av RUT-012*,
*Version 3 av RUT-012 ersattes*, med område, typ och ägare utskrivna.

## Demon

Sex påhittade dokument i *Lindqvist Mekaniska*: två försenade (RUT-012 med en tidigare version, och
RUT-004), ett som ska granskas om 9 dagar (INS-031) och tre planerade. Datumen räknas från dagen då
demon återställs, så att lägena alltid ser likadana ut.

## Excel

Den ansvariga kan läsa in en lista över dokument från Excel, och alla kan ta ut registret till Excel.
Länkarna står vid listan. Se docs/excel.md.

## Inte med än

Kommer senare i steg 2 (docs/plan.md): **uppladdning av filer som ett val per kund**, och en egen
ändringshistorik på dokumentets sida.

## Tester

`src/modules/documents/__tests__/rules.test.ts` (lägen, versionsnummer, indata),
`src/core/__tests__/units.db.test.ts` (spärren och demon) och `e2e/documents.spec.ts` (registret, nytt
dokument, ny version, ändra, ta bort, områden och typer, och rollerna). Varningstiden testas i
`e2e/settings.spec.ts`. `e2e/modules.spec.ts` stänger av
modulen och ser att den inte syns någonstans.
