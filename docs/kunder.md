# Kunderna

Hur den som driver tjänsten sköter sina kunder. Vilka kunder som finns, och om de är på eller pausade,
sköts i appen på ägarsidan (`/owner`). Fakturor och betalningar sköts utanför appen, i ett vanligt
bokföringsprogram.

## Kundens läge

Varje företag har ett läge, som ägaren byter på ägarsidan under *Företag → Ändra läge*.

| Läge | Vad kunden kan göra |
| --- | --- |
| **Prov** | Allt. Med en sista dag pausas företaget av sig självt när dagen har gått. |
| **Aktiv** | Allt. Med ett datum får den ansvariga en varning, och företaget pausas när dagen har gått. |
| **Pausad** | Logga in, läsa och hämta ut sina uppgifter. Inget går att lägga till eller ändra. |
| **Avslutad** | Inget. Ingen kommer in. |

Ett nytt företag är aktivt. Demoföretagen är alltid aktiva.

### Pausad

- **Alla är läsare** tills ägaren slår på företaget igen. En rad överst på varje sida förklarar varför.
- **Uppgifterna går att hämta ut.** Den ansvariga når revisionsmappen (docs/revision.md) från raden överst.
  Kundens uppgifter är kundens, och mycket av det ska enligt lag gå att visa upp: riskbedömningar,
  olycksrapporter, kontroller.
- **QR-sidorna fungerar som vanligt.** En olycka eller ett tillbud ska gå att rapportera fast en faktura är
  obetald. Det som rapporteras hamnar i listorna, och kan läsas, men inte handläggas förrän företaget är på.
- **Påminnelserna i e-post** går som vanligt.

### Varna före paus

Sätt läget **Aktiv** med ett datum. Den ansvariga ser då en rad överst: *Företagets konto pausas efter
2027-01-31 om inget ändras.* När dagen har gått är företaget pausat, utan att ägaren behöver göra något.
Betalar kunden: ta bort datumet. Sista dagen gäller hela dagen, med en dags marginal åt kundens håll.

### Avslutad

- Den som är inloggad loggas ut, och inloggningen svarar *Företagets konto är avslutat.*
- QR-sidorna, allergenlistan och länkarna för den som åtgärdar finns inte.
- Påminnelserna slutar.
- **Uppgifterna ligger kvar** tills någon tar bort dem. Hur länge de ska sparas efter att en kund har slutat
  ska stå i avtalet med kunden. Att ta bort ett företags uppgifter görs inte från appen än.

### Ägarens anteckning

Under *Ändra läge* finns ett fält för en egen anteckning, till exempel *faktura 1042 förfallen*. Den visas
bara på ägarsidan.

### Ändringsloggen

Byte av läge står i kundens ändringslogg, i namnet *Ägaren av tjänsten*: *Företagets konto pausades*, med
läget före och efter. Anteckningen ligger i en egen tabell (`OwnerNote`) just för att inte hamna där.

## Nytt lösenord

Den som har glömt sitt lösenord får en länk av någon som känner personen, och väljer ett nytt lösenord där.
Länken gäller en gång, i sju dagar. Det är samma sorts länk som inbjudan.

- **Den ansvariga hjälper sin personal:** *Inställningar → Användare → Ny lösenordslänk*. Länken visas på
  skärmen, och den ansvariga skickar den vidare. Det går inte att skapa en länk åt sig själv.
- **Ägaren hjälper den ansvariga:** på ägarsidan, under *Nytt lösenord åt en kund*, med personens e-post.
  Det behövs när företagets enda ansvariga har glömt sitt lösenord.
- **Gamla inloggningar loggas ut** när lösenordet byts, och webbläsare som slapp frågan om kod glöms.
- **Länken tar ingen förbi tvåstegsinloggningen.** Har personen den påslagen återstår koden från mobilen
  efter att lösenordet är valt (docs/sakerhet.md).
- **Ändringsloggen:** *Skapade en lösenordslänk till Kim Kollega*, och sedan att personen valde ett lösenord.
- Den som har länken kan välja lösenordet. Skicka den därför bara till personen själv, och kontrollera först
  att det verkligen är personen som ber om den.
- I ett avslutat företag fungerar inga länkar.

I koden: `createPasswordLink` i `src/core/invitations.ts` (fältet `Invitation.reset`), `passwordLink` i
inställningarna och `passwordLinkByOwner` på ägarsidan. Test: `e2e/password-link.spec.ts`.

## Inte med än

- **Betalning i appen** (kort, automatisk paus). Lägena är desamma då, så inget behöver göras om.
- **Att ta bort ett företag och dess uppgifter** från ägarsidan.
- **"Glömt lösenord?" på inloggningssidan,** där personen får länken på mejl själv. Det kräver en egen domän
  för e-posten (docs/drift.md).
- **Byta sitt eget lösenord** när man är inloggad.

## I koden

`src/core/company-status.ts` (reglerna), `src/core/company-store.ts` (`setCompanyStatus`), `src/core/auth.ts`
(i ett pausat företag är rollen läsare, `paused` och `pausedAdmin`), `src/app/owner` (formuläret) och raderna
överst i `src/app/(app)/layout.tsx`. Fält: `Company.status` och `Company.activeUntil`. Tester:
`src/core/__tests__/company-status.test.ts`, `company-status.db.test.ts` och `e2e/customers.spec.ts`.
