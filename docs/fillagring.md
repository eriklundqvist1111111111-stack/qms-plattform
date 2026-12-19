# Fillagringen

Hur uppladdade filer sparas, och hur lagringen är förberedd för en oföränderlig backup-kedja. Byggd efter
byggspecen från användaren (18 december 2026), i två steg. **Steg 1 är byggt.** Steg 2 väntar på att ett
S3-kompatibelt lager (Cloudflare R2 eller AWS S3) skapas.

## Läget i dag

| Fråga | Svar |
| --- | --- |
| Vilket lager? | **Vercel Blob**, privat, i Frankfurt. Lokalt och i testerna: en mapp på datorn. |
| Är lagret privat? | Ja. Ingenting går att läsa utan att gå genom appen, som först kontrollerar vem som frågar. |
| Ligger filernas innehåll i databasen? | Nej: dokumentens filer, protokollen i utrustningsregistret och bilderna till ärenden ligger i lagret. Undantagen står under *Bilderna till ärenden*: logotypen, demons bilder och äldre bilder som inte har flyttats än. |
| Finns registret i databasen? | Ja: tabellen `StoredFile`, en rad per fil. |

## 1. Innehållet för sig, uppgifterna för sig

Tabellen `StoredFile` har en rad per uppladdad fil. Innehållet ligger i lagret.

| Byggspecen | Fältet |
| --- | --- |
| id | `id` |
| org_id | `unitId` (kundens enhet, som hör till ett företag) |
| nyckel | `key`: filens plats i lagret |
| filnamn | `name` |
| mime-typ | `type` |
| storlek | `size` |
| uppladdad_av | `uploadedById`, `uploadedByName` |
| uppladdad_at | `createdAt` |
| checksum (sha256) | `sha256` |
| raderad_at | `deletedAt`, `deletedByName` |
| – | `kind` (vad filen hör till), `purgedAt` (borttagen ur lagret) |

Raderna i `DocumentFile` och `EquipmentFile` finns kvar: de säger vilken version eller vilket tillfälle filen hör
till. Registret går genom spärren för enheter och ändringsloggen som alla andra tabeller. Filerna som fanns
före registret fick en rad av migreringen, utan kontrollsumma: den räknas första gången filerna kontrolleras.

## 2. Sömmen: `StorageProvider`

All läsning och skrivning av filer går genom gränssnittet i `src/core/storage/provider.ts`:

`put`, `get`, `head`, `getSignedUrl`, `delete` och `list`.

- `src/core/storage/blob.ts`: Vercel Blob. `src/core/storage/local.ts`: mappen på datorn.
- `src/core/storage/index.ts` väljer lager efter miljövariablerna. Resten av appen använder bara
  `src/core/files.ts` och vet inte vilket lager det är.
- **Ett nytt lager är en ny fil som uppfyller gränssnittet, och en miljövariabel.** Inget annat i appen ändras.
- `mirror(från, till)` kopierar det som saknas i det andra lagret och tar aldrig bort något där. Det är den
  nattliga speglingen: vilka lager det gäller är en inställning.
- **Ett undantag:** stora filer laddas upp direkt från webbläsaren till Vercel Blob, med ett tillstånd från
  servern (Vercel släpper inte igenom mer än cirka 4 MB). Den vägen är lagrets egen
  (`/api/documents/upload`, `/api/equipment/upload`). Ett S3-kompatibelt lager får sin egen väg i steg 2, med
  en signerad adress för uppladdning.

## 3. Kundens filer för sig

- Varje nyckel börjar med kundens enhet: `<enhet>/<vad>/<id>/<slumpad del>/<filnamn>`, till exempel
  `…/dokument/<versionens id>/…` och `…/utrustning/<tillfällets id>/…`. Servern tar bara emot en plats under den
  inloggades egen enhet, och den slumpade delen går inte att gissa.
- **Filerna hämtas genom appen,** inte med signerade adresser: appen kontrollerar att filen hör till den
  inloggades enhet och skickar den som en nedladdning. Platsen i lagret lämnas aldrig ut. Det är säkrare än en
  adress som går att skicka vidare, och webbläsarens regler (docs/sakerhet.md) behöver inte öppnas för lagret.
  `getSignedUrl` finns i gränssnittet för det lager som behöver det, och svarar i dag att det inte används.
- Byggspecens mönster `org/<org_id>/reports/<report_id>/<fil_id>-<filnamn>` har samma delar i en annan ordning.
  Nycklarna byts inte nu: då måste filerna som finns flyttas. Det görs i steg 2, om det behövs, i samma flytt.

## 4. Kontroll vid uppladdning

På servern, aldrig efter vad webbläsaren säger (docs/sakerhet.md, docs/dokument.md):

- Sorten av filen, och att innehållet verkligen är det filen heter (de första byten).
- Storleken, högst 25 MB, räknad på det som ligger i lagret.
- **Kontrollsumman (sha256)** räknas på det som ligger i lagret och sparas i registret (`fileChecksum`).

## 5. Mjuk radering

En fil som tas bort i appen **tas inte bort ur lagret**. Raden i registret märks med `deletedAt` och vem som
gjorde det, och filen visas inte längre (`releaseFiles`). Det gäller när en fil tas bort från en version eller
ett tillfälle, när ett utkast dras tillbaka, när gamla versioner rensas, och när papperskorgen rensar ett
dokument efter 30 dagar.

Två undantag, båda med avsikt:

- **En uppladdning som aldrig blev en fil** (fel sort, eller ingen rad att höra till) tas bort direkt. Den har
  aldrig stått i registret.
- **Ett avslutat företag som ägaren raderar** får alla sina filer borttagna ur lagret, också de som var
  raderade i appen. Kunden har rätt att bli raderad (docs/kunder.md).

Filen tas bort ur lagret av lagrets egna regler (steg 2), eller av appens rensning om
`STORAGE_PURGE_AFTER_DAYS` är satt: morgonens körning tar då bort filer som har varit raderade så länge, och
märker raden med `purgedAt`. Utan variabeln tar appen aldrig bort något.

## 6. Inställningarna

Allt kommer från miljövariabler (`.env.example`). Inget är hårdkodat.

| Variabel | Till vad |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob. Läggs in av Vercel. |
| `FILE_STORE_DIR` | Mappen, lokalt och i testerna. |
| `STORAGE_PROVIDER` | `blob`, `local` eller `s3`. Tomt: som förut. |
| `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET` | Det S3-kompatibla lagret. Används i steg 2. |
| `BACKUP_PROVIDER`, `BACKUP_ENDPOINT`, `BACKUP_BUCKET`, `BACKUP_ACCESS_KEY`, `BACKUP_SECRET`, `BACKUP_DIR` | Lagret som kopian går till. |
| `ARCHIVE_BUCKET` | Det månatliga arkivet. |
| `STORAGE_PURGE_AFTER_DAYS` | Efter hur många dagar en raderad fil tas bort ur lagret av appen. |

Väljs `s3` innan det är byggt säger appen ifrån med ett tydligt fel, i stället för att filer hamnar på fel ställe.

## Bilderna till ärenden

Bilder som följer med en rapport (via QR-koden, i appen eller från en kontroll) sparas i lagret, under
`<enhet>/bilder/<ärendets id>/…`, och får en rad i registret med kontrollsumma (`src/modules/reports/photo-store.ts`).
Bilden är redan förminskad i mobilen och kontrollerad på servern (sorten läses ur bildens första byte, högst
1,5 MB och tre bilder), så den går genom appen och inte direkt från webbläsaren.

- Bilden visas genom appen, som först kontrollerar att den hör till den inloggades enhet, eller till ärendet
  bakom en engångslänk. Sorten läses ur bilden en gång till innan den skickas.
- **Äldre bilder flyttas av sig själva.** Morgonens körning flyttar högst 50 bilder per enhet och dag från
  databasen till lagret. Bilden sparas i lagret och läses tillbaka därifrån innan den tas ur databasen: går
  något fel ligger den kvar där den var. På ägarsidan (Drift, Filerna) står hur många som är kvar, och knappen
  *Flytta bilderna nu* flyttar upp till 300 åt gången.
- **Demons bilder ligger kvar i databasen.** Demoföretagen återställs vid varje bygge, och då skulle bilderna
  bli över i lagret.
- **Utan fillagring** (lokalt utan mapp) sparas bilden i databasen som förut, så att appen fungerar ändå.
- **Logotypen ligger kvar i databasen.** Den är en inställning på högst 300 kB, en per företag, och kommer med i
  databasens säkerhetskopior.
- När ett ärende rensas ur papperskorgen märks bilderna som raderade i registret, som andra filer.
- I exporten av allt kommer bilderna med som filer, som förut. Var en fil ligger i lagret står inte i exporten.

## Filkontrollen

`verifyFiles` (`src/core/stored-files.ts`) läser varje fil som inte är raderad och jämför med kontrollsumman i
registret. Det är provet att filerna går att läsa tillbaka. Den ändrar inget i lagret.

- **Ägarsidan, Drift, Filerna:** knappen *Kontrollera filerna*. Där står också vilket lager som används, hur
  många filer registret har, om kopior är uppsatta och om raderade filer rensas.
- Saknas en fil, eller stämmer den inte med kontrollsumman, går ett larm (docs/sakerhet.md). Filerna pekas ut
  med radens id, aldrig med platsen i lagret.
- Bör göras en gång i månaden, och efter varje återläsning.

## Steg 2 (väntar)

Görs när användaren har skapat ett lager hos Cloudflare R2 eller AWS S3 och lagt in nycklarna i Vercel.

1. **Skapa lagret privat, med versionshantering och Object Lock påslaget från början.** Object Lock går inte att
   slå på i efterhand hos alla leverantörer.
2. En fil till i `src/core/storage/` för det S3-kompatibla lagret, och vägen för uppladdning direkt dit.
3. Flytta filerna som finns med `mirror`, kontrollera dem med filkontrollen, och byt `STORAGE_PROVIDER`.
4. Den nattliga kopian till en andra leverantör (`BACKUP_*`) och det månatliga arkivet (`ARCHIVE_BUCKET`), som
   en del av morgonens körning eller en egen körning.
5. Lagrets egna regler för att ta bort det som har varit raderat länge.

## Inte gjort

- Det S3-kompatibla lagret, signerade adresser och backup-kedjan (steg 2).
- Filkontrollen körs för hand från ägarsidan, inte av sig själv varje månad.

## Tester

`src/core/__tests__/storage.test.ts` (sömmen, valet av lager och kopian), `stored-files.db.test.ts` (registret,
kontrollsumman, mjuk radering, filkontrollen, rensningen och ett raderat företag), `document-files.db.test.ts`,
`equipment.db.test.ts`, `photo-store.db.test.ts` (bilderna: nya i lagret, flytten ur databasen, demon och
papperskorgen) och `e2e/files.spec.ts`. Bilderna prövas också hela vägen i `e2e/reports.spec.ts` och
`e2e/checks.spec.ts`.
