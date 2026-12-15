# Demon och anmälan

Demoföretaget *Lindqvist Mekaniska* finns kvar (docs/grunden.md), men **demon är inte öppen för alla**.
Den som vill prova anmäler sig på hemsidan, och den som driver tjänsten släpper in dem med en personlig
länk. Bestämt december 2026 (docs/beslut.md).

## Så går det till

1. **Besökaren anmäler sig** på startsidan (*Vill du prova?*): namn, företag och e-post. Inget öppnas.
   Besökaren får veta att vi hör av oss.
2. **Ägaren ser anmälan** på ägarsidan (`/owner`) och trycker *Skapa demolänk*. Länken visas en gång,
   tillsammans med knappen *Öppna i e-post*, som öppnar ett färdigt brev till personen. Appen skickar
   inget själv (e-post kommer i steg 5).
3. **Besökaren öppnar sin länk** (`/demo/<nyckel>`) och är inne i demon som Anna Ek (ansvarig). Länken
   gäller i **14 dagar** och går att använda flera gånger. Med `?role=staff`, `safety` eller `reader`
   efter länken öppnas demon som en annan roll.

Den gamla adressen `/demo` leder till anmälan på startsidan.

## Ägarsidan (`/owner`)

Sidan för den som driver tjänsten. Den hör inte till något företag i appen.

- Den öppnas med en **nyckel** som ligger i miljövariabeln `OWNER_KEY` (minst 16 tecken). Utan nyckel
  är sidan avstängd. Fem fel på en kvart låser den en stund.
- Kakan innehåller bara en hash av nyckeln och gäller i 12 timmar. *Lås sidan* loggar ut. Byts nyckeln i
  Vercel låses sidan för alla.
- **Listan** visar varje anmälan med läget **Ny**, **Länken gäller till …** eller **Länken har gått
  ut**, och hur många gånger länken har öppnats.
- *Ny länk* gör den förra ogiltig. *Ta bort* tar bort anmälan och uppgifterna om personen, och länken
  slutar gälla.
- *Lägg till någon själv* är för någon man har pratat med och vill släppa in utan att de anmäler sig.

### Företag

Under anmälningarna står företagen (inte demon), med paket, datum och antal personer.

*Lägg upp ett nytt företag* tar företagets namn, den ansvarigas namn och e-post, **paket** och språk.
Företaget får paketets moduler påslagna och dess innehåll (docs/moduler.md). Sedan visas en länk där den
ansvariga väljer sitt lösenord, med ett färdigt e-brev. Länken gäller i 7 dagar och visas bara en gång.
En e-postadress som redan används stoppas. Samma sak går att göra med `scripts/create-company.ts`
(docs/drift.md), som också kan sätta kundens färger.

Demon hör till paketet Allmänt företag, och har Kom igång-guiden halvvägs.

## Skydd

- **Bara en hash av länkens nyckel sparas**, som för inbjudningar. En läckt databas ger inga giltiga
  länkar.
- **Mot robotar:** ett fält som inte syns för människor (den som fyller i det får samma svar, men
  inget sparas), högst 20 anmälningar i timmen, och samma e-post ger bara en rad per dygn.
- Demon är gemensam: alla med en länk ser samma påhittade företag, och det återställs vid varje bygge.

## Personuppgifter

Anmälan innehåller namn, företag och e-post. Uppgifterna används bara för att kontakta personen om
demon, vilket står vid formuläret. De ligger i tabellen `DemoRequest`, som inte hör till något företag
och därför inte står i ändringsloggen. Ta bort anmälan när den inte behövs längre.

## Köra lokalt och i tester

```bash
npx tsx scripts/demo-link.ts          # skriver ut en personlig demolänk
```

Webbläsartesterna går in i demon på samma sätt som en riktig besökare: `scripts/e2e-local.sh` skapar en
länk (`E2E_DEMO_LINK`) och sätter en påhittad `OWNER_KEY`.

## Koden

`src/core/demo-requests.ts` (regler), `src/core/demo-request-store.ts` (databasen), `src/core/owner.ts`
(nyckeln), `src/app/demo-form.tsx` och `src/app/actions.ts` (formuläret), `src/app/demo/[token]/route.ts`
(länken) och `src/app/owner/` (ägarsidan). Tester: `src/core/__tests__/demo-requests.test.ts`,
`src/core/__tests__/demo.db.test.ts` och `e2e/demo.spec.ts`.
