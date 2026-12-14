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

Öppna http://localhost:3000 och välj *Prova demon*.

## Ett nytt företag

```bash
npx tsx scripts/create-company.ts --company "Lindens Mekaniska AB" --name "Kim Ek" --email kim@example.se
```

Skriptet skapar företaget med en enhet och en ansvarig, och skriver ut en länk där den ansvariga väljer
sitt lösenord. Länken gäller i 7 dagar. Tillval: `--unit "Verkstaden"` (annars heter enheten som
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

## Ut på nätet

Som för de andra apparna: ett eget projekt på Vercel och en egen databas hos Neon.

- **Vercel-projektet `qms-plattform`** är skapat och kopplat till repot. Varje merge till `main` lägger
  ut en ny version. Bygget (`npm run vercel-build`) kör migreringarna, återställer demon och bygger
  appen. Appen körs i Frankfurt (`fra1`) med Node 22.
- **Databasen:** Neon i **Frankfurt**, skapad under *Storage* i Vercel-projektet och kopplad till
  projektet, så att `DATABASE_URL` sätts av sig själv. (Den måste skapas av kontots ägare i Vercel;
  det går inte att göra härifrån.) Utan databas misslyckas bygget.
- **`APP_URL`** sätts till sidans riktiga adress när den finns, så att inbjudningslänkarna blir rätt.
- Adresserna på `vercel.app` kräver just nu inloggning i Vercel (projektets skydd). Det passar medan
  appen byggs och ändras i projektets inställningar när andra ska kunna prova.
- Innan riktiga kunder börjar: slå på Neons förhandsgrenar, så att Vercels förhandsversioner inte delar
  databas med den riktiga sidan.
