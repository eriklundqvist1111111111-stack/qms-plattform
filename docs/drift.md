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

1. **Prova uppladdningen av filer på riktigt.** Testerna lägger filerna i en mapp på datorn, så vägen till
   den riktiga fillagringen (Vercel Blob) är inte provad. Gör så här: slå på uppladdning under *Dokument →
   Områden och typer*, ladda upp en PDF till ett dokument, ladda ner den igen och ta bort den. Det
   provar också att reglerna för skript (docs/sakerhet.md) släpper igenom uppladdningen.
2. **Lägg in nyckeln till tvåstegsinloggningen** i Vercel: `TWO_STEP_KEY`, minst 32 slumpade tecken, för
   Production. Utan den går tvåstegsinloggning inte att slå på. Spara nyckeln på ett säkert ställe: den får
   aldrig bytas (docs/sakerhet.md). Slå sedan på tvåstegsinloggning för det egna kontot och prova att logga in.
   Slå också på *Andra steg på ägarsidan*, och spara reservkoderna.
3. **Säkerhetskopiorna** (docs/sakerhet.md, *Säkerhetskopior och återläsning*): se i Neon vilken plan det är
   och hur lång historiken är, och prova att läsa tillbaka till en gren. Gratisplanen sparar bara 6 timmar:
   innan riktiga kunder börjar behövs minst 7 dagar, alltså planen Launch.
4. **Egna databaskopior för förhandsversioner** (docs/sakerhet.md, *Förhandsversionerna*): slås på i Vercel,
   innan riktiga kunder börjar.
5. **Prova larmet:** öppna ägarsidan, *Larm → Prova larmet → Gör ett provfel*, och se att felet står i
   listan efteråt. När e-posten är igång: lägg in `ALERT_EMAIL` i Vercel och prova igen, så kommer ett mejl.
6. **Sätt upp e-posten** (docs/paminnelser.md): ett konto hos Resend, en avsändardomän (region Irland), och
   fyra värden i Vercel: `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET` och `APP_URL`. Användaren lägger in
   värdena själv. Sedan provas en inbjudan och en påminnelse.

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
- **Förhandsversionerna delar databas med den riktiga sidan.** En gren med en ny migrering kör den mot
  samma databas när Vercel bygger grenen. Det gör inget så länge där bara finns demon. Innan riktiga
  kunder börjar: slå på Neons förhandsgrenar, så att varje förhandsversion får en egen kopia.
- Det ska bara finnas **ett** Vercel-projekt för repot. Ett andra projekt mot samma repo (utan databas)
  ger ett rött bygge på varje PR.
