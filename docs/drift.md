# Drift

## Köra lokalt

Kräver Node 22 och Postgres.

```bash
npm ci
cp .env.example .env        # fyll i DATABASE_URL
npx prisma migrate deploy   # skapar tabellerna
npm run db:seed             # lägger in demoföretaget
npm run dev
```

Demon öppnas med en personlig länk (docs/demo.md): `npx tsx scripts/demo-link.ts` skriver ut en.

## Ett nytt företag

```bash
npx tsx scripts/create-company.ts --company "Lindens Mekaniska AB" --name "Kim Ek" --email kim@example.se
```

Det vanliga sättet är ägarsidan (`/owner`, docs/demo.md). Skriptet gör samma sak och kan dessutom sätta
kundens färger: det skapar företaget med en enhet, sitt branschpaket och en ansvarig, och skriver ut en
länk där den ansvariga väljer sitt lösenord. Länken gäller i 7 dagar. Tillval: `--pack documents`
(annars paketet Allmänt företag, docs/moduler.md), `--unit "Verkstaden"` (annars heter enheten som
företaget), `--language en`, `--brand "#06777b"` (kundens utseende, med fler val i docs/utseende.md) och
`--url https://...` (appens adress i länken, annars `APP_URL`).

## Testerna

| Vad | Kommando |
| --- | --- |
| Typer | `npm run typecheck` |
| Regler utan databas | `npm test` |
| Spärren och ändringsloggen mot en databas | `npm run test:db` (med `DATABASE_URL` till en tom, migrerad databas) |
| Webbläsaren, dator och mobil | `bash scripts/e2e-local.sh` |

`scripts/e2e-local.sh` skapar databasen `qms_e2e`, lägger in demon och ett eget företag för testet av
inbjudningar, bygger appen och kör testerna en gång per skärmstorlek. `NOBUILD=1` hoppar över bygget och
`SPEC='e2e/plan.spec.ts'` väljer tester. GitHub kör allt på varje PR (`.github/workflows/ci.yml`).

Bra att veta om webbläsartesterna:

- De körs i bokstavsordning mot samma demo, som bara återställs mellan dator och mobil. Ett test som
  ändrar något (språket, en användare, en modul) ställer tillbaka det.
- Formulär som sparar via servern har `aria-busy`, så att testerna kan vänta på dem.

## Miljövariabler

| Namn | Till |
| --- | --- |
| `DATABASE_URL` | Postgres |
| `APP_URL` | Appens adress i inbjudningslänkar. Utan den används adressen i förfrågan |
| `RESEND_API_KEY`, `EMAIL_FROM` | E-post via Resend (docs/paminnelser.md). Utan dem skickas inget |
| `CRON_SECRET` | Nyckeln till morgonkörningen, minst 16 tecken. Vercel skickar den. Utan den körs inget |
| `BLOB_READ_WRITE_TOKEN` | Nyckeln till fillagringen (Vercel Blob, förrådet `qms-dokument` i Frankfurt). Vercel lägger in den när förrådet kopplas till projektet. Utan den går det inte att slå på uppladdning av filer (docs/dokument.md) |
| `FILE_STORE_DIR` | Bara lokalt och i tester: en mapp där uppladdade filer läggs när fillagringen inte finns. Sätts aldrig i Vercel |
| `TWO_STEP_KEY` | Nyckeln som tvåstegsinloggningens hemligheter krypteras med, minst 32 tecken. Utan den går tvåstegsinloggning inte att slå på. Får aldrig bytas (docs/sakerhet.md) |
| `ALERT_EMAIL` | Dit mejl om nya fel skickas (docs/sakerhet.md, *Larm*). Utan den, eller utan e-posten, visas felen bara på ägarsidan |
| `OWNER_KEY` | Nyckeln till ägarsidan (`/owner`), minst 16 tecken. Utan den är sidan avstängd (docs/demo.md) |

## Kvar att göra tillsammans

Det här görs av användaren och Claude ihop, på den riktiga sidan. Stryk det som är klart.

1. **Säkerhetskopiorna** (docs/sakerhet.md, *Säkerhetskopior och återläsning*): se i Neon vilken plan det är
   och hur lång historiken är, och prova att läsa tillbaka till en gren. Gratisplanen sparar bara 6 timmar:
   innan riktiga kunder börjar behövs minst 7 dagar, alltså planen Launch.
2. **Egna databaskopior för förhandsversioner** (docs/sakerhet.md, *Förhandsversionerna*): slås på i Vercel,
   innan riktiga kunder börjar.
3. **En egen domän för e-posten,** när företaget har ett namn. I dag går e-posten i Resends provläge: från
   `onboarding@resend.dev`, och bara till adressen som Resend-kontot har. Med en domän: lägg in den i Resend
   (region Irland, går inte att ändra efteråt), och byt `EMAIL_FROM` i Vercel. Inget i appen ändras.
   **Sätt också `APP_URL`** till sidans riktiga adress: utan den skickas inga länkar för *Glömt lösenord?*
   (docs/kunder.md). I provläget kommer de mejlen bara fram till Resend-kontots egen adress.
4. **Fyll i uppgifterna om leverantören** på ägarsidan (namn, organisationsnummer, e-post till supporten), och
   låt en jurist läsa sidorna Integritet och Villkor innan rutan *fastställda* bockas i (docs/kunder.md).
5. **Se att morgonkörningen går:** ägarsidan ska visa *Morgonkörningen: Gick bra senast …* efter klockan 06.
6. **Byt nyckeln till fillagringen** (Vercel varnar för att den går att läsa: *Rotate Blob Credentials*, bygg
   om), och prova sedan att ladda upp en fil igen.

Provat på den riktiga sidan 16 december 2026, och klart: uppladdning, nedladdning och borttagning av en fil
(vägen till Vercel Blob, och att reglerna för skript släpper igenom den), tvåstegsinloggningen med en riktig
mobil (`TWO_STEP_KEY` ligger i Vercel och får aldrig bytas), andra steget på ägarsidan, larmet med provfel,
och mejl om larm i Resends provläge.

## Ut på nätet

Som för de andra apparna: ett eget projekt på Vercel och en egen databas hos Neon.

- **Adressen:** https://qms-plattform.vercel.app. Första versionen kom upp den 14 december 2026.
- **Vercel-projektet `qms-plattform`** är kopplat till repot. Varje merge till `main` lägger ut en ny
  version. Bygget (`npm run vercel-build`) kör migreringarna, återställer demon och bygger appen.
  Appen körs i Frankfurt (`fra1`). Node följer `engines` i `package.json` (22 eller nyare; Vercel väljer
  den nyaste, just nu 26).
- **Databasen:** Neon i **Frankfurt**, skapad under *Storage* i Vercel-projektet och kopplad till
  projektet, så att `DATABASE_URL` sätts av sig själv. Den måste skapas av kontots ägare i Vercel; det
  går inte att göra härifrån. Utan databas misslyckas bygget.
- **Morgonkörningen** (`/api/cron/daily`, kl. 06 svensk tid) står i `vercel.json` under `schedules`
  och syns under *Schedules* i Vercel-projektet. Den kräver `CRON_SECRET`.
- **`OWNER_KEY`** läggs in under *Settings → Environment Variables* i Vercel-projektet (ett långt,
  eget lösenord) och börjar gälla vid nästa bygge. Med den öppnas ägarsidan, där anmälningarna till
  demon finns.
- **`APP_URL`** sätts till sidans riktiga adress när den har ett eget domännamn, så att
  inbjudningslänkarna blir rätt. Utan den används adressen i förfrågan.
- Adresserna på `vercel.app` kan kräva inloggning i Vercel (projektets skydd, *Deployment Protection*).
  Det passar medan appen byggs och ändras i projektets inställningar när andra ska kunna prova.
- **Migreringarna körs av `scripts/vercel-migrate.sh`** vid varje bygge, över den direkta anslutningen till
  databasen (`DATABASE_URL_UNPOOLED`, som Neon lägger in) och inte genom Neons anslutningspool. Prisma tar ett
  lås medan migreringarna körs och släpper det när anslutningen stängs. Genom poolen stängs den inte på
  riktigt, så låset kunde bli kvar och stoppa nästa bygge med *Timed out trying to acquire a postgres
  advisory lock* (hände 16 december 2026, när sidan användes samtidigt som den byggdes om). Skriptet släpper
  också ett lås som har blivit kvar: det avslutar anslutningar som håller låset men har stått stilla i 30
  sekunder. Bygget skriver ut vilken anslutning som används och om ett lås släpptes.
- **Förhandsversionerna delar databas med den riktiga sidan.** En gren med en ny migrering kör den mot
  samma databas när Vercel bygger grenen. Det gör inget så länge där bara finns demon. Innan riktiga
  kunder börjar: slå på Neons förhandsgrenar, så att varje förhandsversion får en egen kopia.
- Det ska bara finnas **ett** Vercel-projekt för repot. Ett andra projekt mot samma repo (utan databas)
  ger ett rött bygge på varje PR.
