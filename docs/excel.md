# Excel in och ut

Steg 2c i planen. Den som har sina dokument i en Excel-lista ska kunna lämna den och börja direkt, och
det som finns i appen ska alltid gå att ta ut igen.

## Läsa in dokument (`/documents/import`)

Bara den ansvariga. Två steg, och **inget sparas förrän i det andra**:

1. **Välj filen** (`.xlsx`, högst 2 MB och 500 rader). Appen visar vad som kommer in: hur många
   dokument, vilka nya områden och typer som läggs till, vilka som redan finns och hoppas över, och
   vilka rader som har fel, med radnummer och vad som är fel.
2. **Läs in.** Allt kommer in i en och samma ändring, eller inget. Varje dokument står sedan i
   ändringsloggen som om det hade lagts in för hand.

Bara listan läses in. Själva dokumenten ligger kvar hos kunden (docs/beslut.md).

### Kolumnerna

Första raden ska ha rubriker. Ordningen spelar ingen roll, och kolumner som appen inte känner igen
hoppas över (de räknas upp i förhandsvisningen).

| Kolumn | Krävs | Rubriker som känns igen (i urval) | Saknas den |
| --- | --- | --- | --- |
| ID-nummer | ja | ID, Dok.nr, Dokumentnummer, Nummer, Document ID | raden läses inte in |
| Titel | ja | Dokument, Dokumentnamn, Namn, Title | raden läses inte in |
| Signerad | ja | Datum, Godkänd, Fastställd, Gäller från, Approved | raden läses inte in |
| Område | nej | Process, Avdelning, Area | *Övrigt* |
| Typ | nej | Dokumenttyp, Type | *Övrigt* |
| Version | nej | Utgåva, Revision, Rev | 1 |
| Gäller i (månader) | nej | Giltighet, Giltighetstid, Månader, Valid for | 12 |
| Ägare | nej | Ansvarig, Dokumentägare, Owner | ingen ägare |
| Var filen finns | nej | Plats, Sökväg, Mapp, Länk, Location | tomt |

Rubrikerna jämförs utan stora bokstäver, mellanslag och skiljetecken, på svenska och engelska. Hela
listan står i `src/modules/documents/import.ts`.

- **Datumet** ska vara ett riktigt datum i Excel, eller text som `2026-01-15`.
- **Giltighetstiden** kan skrivas `24`, `24 månader` eller `2 år`. Den ska bli 6, 12, 24, 36, 48 eller
  60 månader, som i appen.
- **Ägaren** paras ihop med en användare på namn eller e-post. Hittas ingen läses dokumentet in utan
  ägare, och det står i förhandsvisningen.
- **Områden och typer** som inte finns läggs till. Stora och små bokstäver spelar ingen roll.
- **Ett ID-nummer som redan finns** i registret hoppas över. Inläsningen ändrar aldrig något som redan
  finns, så samma fil kan läsas in igen utan att något blir dubbelt.
- **En rad med fel** stoppar bara den raden. Resten läses in.

*Hämta en tom mall* ger en Excel-fil med rätt rubriker.

## Ta ut

- **Dokumentregistret** (`/documents/export`): de gällande versionerna med samma kolumner som går att
  läsa in, plus *Granskas senast* och *Status*. Filen som tas ut går alltså att läsa in igen.
- **Året** (`/year/export`): aktiviteterna med intervall i månader, nästa datum, ansvarig, anteckning,
  när den gjordes senast och läget.

Alla som får se registret får ta ut det, även läsaren. Länken *Ta ut till Excel* står vid listan.
Datum skrivs som riktiga datum (`ÅÅÅÅ-MM-DD`), och rubrikraden är låst och i fetstil.

## Säkerhet

- Det webbläsaren skickar i det andra steget kontrolleras en gång till på servern, och det som redan
  finns hoppas över igen. Enheten kommer från inloggningen, som alltid.
- Filen sparas aldrig. Den läses, och sedan är den borta.
- All text skrivs till Excel som text. En cell som börjar med `=` räknas inte ut som en formel.
- Äldre `.xls`-filer och CSV läses inte: de sparas om som `.xlsx` i Excel.
- **Filen kontrolleras innan den packas upp** (`xlsxProblem` i `src/core/excel.ts`): att den verkligen är en
  zip (det en `.xlsx` är), inte bara heter så, och att den inte packar upp till mer än 40 MB eller har fler än
  500 delar. En liten fil kan annars vara gjord för att fylla serverns minne. Storleken läses ur filens
  innehållsförteckning, utan att något packas upp. Filen får vara högst 2 MB och 500 rader, och bara en
  ansvarig får läsa in.

## Koden

- `src/core/excel.ts`: `readFirstSheet` och `writeSheet`. **Modulerna använder bara de två**, så att
  paketet som läser filer går att byta på ett ställe.
- Läsningen görs av paketet `read-excel-file`. Skrivningen gör vi själva (en `.xlsx` är en zip med
  XML; `fflate` packar den), eftersom paketet för att skriva drog in en säkerhetsvarning.
- `src/modules/documents/import.ts` (regler), `import-store.ts` (mot databasen) och
  `src/app/(app)/(documents)/documents/import/` (sidan).
- Tester: `src/core/__tests__/excel.test.ts`, `src/modules/documents/__tests__/import.test.ts`,
  `src/core/__tests__/units.db.test.ts` och `e2e/excel.spec.ts`, som laddar upp en riktig fil och läser
  den som tas ut.

## Utrustningens historik

Utrustningsregistret har en egen inläsning, av det som redan är gjort (kalibreringar, service och kontroller):
en rad per tillfälle. Den följer samma två steg och samma kontroller av filen som här. Se docs/utrustning.md,
*Läsa in historik från Excel*.

## Inte med än

- Läsa in aktiviteter till Året, och tidigare versioner av ett dokument.
- Att uppdatera dokument som redan finns från en fil.
- Ta ut ändringsloggen och handlingsplanen (kommer med revisionsmappen i steg 9).
