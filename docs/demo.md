# Demon och anmälan

Demoföretagen (tre, ett per branschpaket, se nedan) är påhittade, och **demon är inte öppen för alla**.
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


## Startsidan

Startsidan (`src/app/page.tsx`) är en vanlig, bred hemsida för den som inte är inloggad:

- **Överst:** märket, länkar till sidans delar, språkbytet och **Logga in** uppe till höger.
- **Rubriken** med en bild av översikten (*Gör det här först*), byggd av appens egna delar med påhittat
  innehåll som i demon. Knappen *Anmäl dig till demon* leder till anmälan längst ner, aldrig in i demon.
- **Tre skäl,** **sex exempel** på vad appen gör i vardagen, **delarna** (alla moduler, lästa ur registret) och
  **branschpaketen** (lästa ur paketen), och **säkerheten**.
- **Anmälan till demon,** och längst ner länkar till Integritet och Villkor.

Allt som står på startsidan ska vara sant om appen. **Inga påhittade kunder, omdömen, siffror eller priser.**
Delarna och paketen läses ur registren, så sidan följer med när en modul eller ett paket läggs till. På mobilen
visas delarna som namn, två i bredd. Texterna står i `start` i `src/core/i18n`, på båda språken.

## Ägarsidan (`/owner`)

Under **Demoföretagen** öppnar ägaren själv en demo direkt, utan demolänk: en knapp per demoföretag, och
länkar för att öppna som personal, skyddsombud eller läsare (`/owner/demo?pack=…&role=…`). Vägen finns bara
för den som har öppnat ägarsidan. Alla andra får "finns inte", så demon är fortfarande inte öppen för alla.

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

### Flikarna

Ägarsidan är bred och delad i fem flikar (`/owner?tab=…`), så att det dagliga inte blandas med det som sällan
rörs. En siffra på fliken säger hur mycket som väntar där.

| Flik | Vad som finns där |
| --- | --- |
| **Översikt** | *Att göra nu*: fyra rutor om nya anmälningar, larm, kunder vars prov eller avtal går ut inom 30 dagar, och morgonkörningen. Under dem kunderna som är pausade eller går ut snart, och de nya anmälningarna. |
| **Kunder** | Kundlistan, borttagna företag, och *Lägg upp ett nytt företag*. |
| **Demo** | Anmälningarna till demon, och demoföretagen. |
| **Drift** | Larmen och morgonkörningen (docs/sakerhet.md). |
| **Inställningar** | Uppgifterna om leverantören (docs/kunder.md) och ägarsidans eget andra steg. |

### Företag

**Kundlistan** (fliken Kunder) visar företagen (inte demon) som kompakta rader: namn, läge, paket, antal
personer och när företaget lades upp. Den går att **söka** i, på företagets namn eller en användares e-post,
och att **välja läge** i: alla, går ut snart, prov, aktiva, pausade och avslutade.

**Kundens egen sida** (`/owner/c/<id>`) öppnas från listan och samlar allt om en kund:

- **Läget** och ägarens anteckning (docs/kunder.md).
- **Uppgifterna:** paket, språk, när företaget lades upp, hur länge det gäller, antal aktiva användare, om
  tvåstegsinloggning krävs, om uppladdning är på, och vilka delar som är påslagna. *Hämta ut allt* ligger här.
- **Användarna,** med rollen och om tvåstegsinloggning är på. Vid varje person finns *Skapa länk* (nytt
  lösenord) och, för den som har tvåstegsinloggning, *Stäng av*. Tidigare skrevs e-postadressen in för hand
  i två lösa formulär.
- **Ta bort företaget,** när det är avslutat. Efteråt leder sidan tillbaka till listan.

Sidan finns bara för den som har öppnat ägarsidan: annars leder den till nyckeln.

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

## Tre demoföretag

Det finns ett demoföretag per branschpaket, alla påhittade:

| Demo | Paket | Vad den visar |
| --- | --- | --- |
| **Lindqvist Mekaniska** (verkstad) | Allmänt företag | Alla moduler utom kökets och förskolans egna: avvikelser, kontroller, leverantörer, utrustning, revision med mera. |
| **Bistro Hamnen** (kök) | Kök | Egenkontrollen: kylarna loggas varje dag (en gick för varmt), en leverans kom för varm, allergenlistan, och checklistorna för att öppna och stänga köket. |
| **Förskolan Solrosen** (förskola) | Förskola | Rapporternas sorter (barnolycka med Att göra), kränkande behandling med årets plan, utflykter, gårdskontrollen och introduktionen via QR-kod. Inga uppgifter om barn. |

- **Samma personliga länk öppnar alla tre.** Länken öppnar verkstaden. Med `?pack=kitchen` eller
  `?pack=preschool` efter länken öppnas köket eller förskolan direkt.
- **Den som är inne byter själv,** med raden högst upp i demon (*Se en annan demo*). Bytet
  (`/demo/switch`) fungerar bara för den som redan är inne i ett demoföretag, och bara till ett annat
  demoföretag, med samma roll. Det är alltså ingen öppen väg in.
- Personerna heter likadant i alla tre (Anna Ek är ansvarig), men har olika inloggningar: en
  e-postadress kan bara höra till ett företag.
- Varje demo återställs för sig vid varje bygge (`prisma/seed.ts`). Guiden är halvvägs i alla tre.
- Köket och förskolan har var sin fil med exempel (`src/modules/demo-kitchen.ts`,
  `src/modules/demo-preschool.ts`) och delar hjälparna i `src/modules/demo-shared.ts`. Förskolans texter
  kontrolleras mot spärren för barns namn i ett test.
- Tester: `src/core/__tests__/demos.db.test.ts` och `e2e/demos.spec.ts`.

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
