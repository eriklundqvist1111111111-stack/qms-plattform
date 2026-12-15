# Påminnelser med e-post

Steg 5 i planen. Hämtat från förskoleappen och byggt om för enheterna, modulerna och språken här.
Koden: `src/core/reminders.ts` (vad som ska med och hur mejlet lyder), `src/core/email.ts` (utskicket),
`src/core/reminder-job.ts` (morgonkörningen) och `src/modules/reports/notify.ts` (ny rapport).

## Vad som skickas

| Mejl | Till | När |
| --- | --- | --- |
| **Påminnelse** | den som ansvarar | något ska vara klart om tre dagar, eller blev försenat i går |
| **Veckans sammanfattning** | alla som vill ha den | måndag morgon, i stället för den dagliga påminnelsen |
| **Ny avvikelse** | ansvariga och skyddsombud | direkt när en rapport kommer in via en QR-kod |

- **Inget att säga: inget mejl.**
- **Påminnelsen** gäller det personen själv ansvarar för: åtgärder i handlingsplanen, granskningar av
  dokument (ägaren), aktiviteter i Året, kontroller och de egna kurserna och intygen
  (docs/kompetens.md). Modulerna lämnar sina datum genom kroken `due` (docs/moduler.md), och bara
  påslagna moduler är med.
- **Veckans sammanfattning** tar med allt som är försenat och det som ska vara klart inom sju dagar. Den
  som är ansvarig för enheten får dessutom en rad om hela enheten.
- **Mejlet om en ny avvikelse innehåller aldrig rapportens text.** Bara ärendets nummer, platsen och en
  länk. Texten kan innehålla vad som helst.
- Mejlen är ren text, på företagets språk, med en länk till appen (om `APP_URL` är satt).

## Var och en väljer själv

Under *Inställningar → Påminnelser via e-post* väljer varje person vad den vill ha. Allt är på från
början. Mejlet om nya avvikelser går bara att välja för ansvariga och skyddsombud. Valen står i
ändringsloggen.

Den ansvariga ser också **de tio senaste mejlen** från appen och om de skickades. Mejlens text sparas
aldrig, bara mottagare och ämnesrad.

## Inget skickas två gånger

Varje mejl har en nyckel (`daily:<användare>:<dag>`, `weekly:<användare>:<dag>`,
`report:<ärende>:<användare>`) som sparas i `EmailLog`. Finns nyckeln redan skickas inget, även om
körningen görs om eller Vercel anropar två gånger.

## När inget skickas

- **Utan e-posttjänst** (`RESEND_API_KEY` och `EMAIL_FROM` saknas) skickas inget. Det som skulle ha
  skickats loggas som *Inte skickat*, så att det går att se att allt annat fungerar.
- **Demoföretag skickar aldrig.** Morgonkörningen hoppar över dem helt, och mejlet om en ny avvikelse
  loggas som *Inte skickat*.
- Svarar Resend med ett fel loggas mejlet som *Misslyckades*, med felet. Det stoppar inte de andra.

## Morgonkörningen

Vercel anropar `/api/cron/daily` **kl. 06 svensk tid** varje dag (`vercel.json`, `schedules`). Sidan
kräver `CRON_SECRET`, som Vercel skickar med. Utan den, eller med fel nyckel, svarar sidan *inte
tillåtet*.

Körningen går igenom varje enhet i varje riktigt företag, och varje enhet för sig (inom spärren).
Innan påminnelserna samlas in bockar Kom igång-guiden av de åtgärder som appen ser är gjorda
(docs/guiden.md), så att ingen påminns om dem.

## Sätta upp e-posten

1. Skapa ett konto hos [Resend](https://resend.com). Gratisplanen räcker till 3 000 mejl i månaden,
   högst 100 per dag (kontrollerat december 2026).
2. Lägg till domänen som mejlen ska komma från, och välj regionen **Irland** (EU). Resend visar vilka
   DNS-poster som ska läggas in hos den som har hand om domänen.
3. Skapa en API-nyckel hos Resend.
4. Lägg in i Vercel (*Settings → Environment Variables*), och bygg om:

| Namn | Värde |
| --- | --- |
| `RESEND_API_KEY` | nyckeln från Resend |
| `EMAIL_FROM` | avsändaren, t.ex. `QMS <paminnelser@example.se>`, på den godkända domänen |
| `CRON_SECRET` | minst 16 slumpade tecken. Vercel skickar den till morgonkörningen |
| `APP_URL` | sidans adress, så att mejlen får en länk |

`CRON_SECRET` behövs även utan Resend: utan den körs inte morgonkörningen alls.

## Inte med än

- Mejl till den som rapporterade (appen vet inte vem det var).
- Att länken till den som åtgärdar, och demolänken, skickas av appen. De skickas fortfarande av den som
  skapade dem.
- Mejl när en kontroll görs med brister, och när ett ärende väntar på kontroll.
- Sms.
- Morgonkörningen som en privat funktion i Vercel (utan `CRON_SECRET`): paketet för det är för nytt
  (docs/beslut.md).

## Tester

`src/core/__tests__/reminders.test.ts` (vad som ska med och mejlens text),
`src/core/__tests__/reminders.db.test.ts` (vem som får vad, dubbletter, fel från tjänsten, demon och
modulernas datum) och `e2e/mail.spec.ts` (valen, mejlet vid ny avvikelse och nyckeln till
morgonkörningen).
