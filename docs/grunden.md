# Grunden

Det som alltid finns, oavsett vilka moduler som är påslagna. Byggt i steg 1 (december 2026), med
förskoleappens inloggning, spärr, handlingsplan och översikt och qms-appens ändringslogg som utgångspunkt.

## Företag, enheter och personer

- **Företaget** (`Company`) har ett namn, ett språk och en lista med de moduler som är påslagna.
- **Enheten** (`Unit`) är en arbetsplats: en verkstad, ett kök eller en förskola. Allt företagets data
  hör till en enhet. Ett litet företag har en enda enhet och märker inget av det. Heter enheten som
  företaget visas bara företagets namn i menyn.
- **Inloggningen** (`Account`) är e-post och lösenord, en per person.
- **Användaren** (`User`) är personen på en enhet, med sin roll där. En person kan ha en rad per enhet,
  alla i samma företag. En e-postadress kan bara höra till ett företag.

I steg 1 går det inte att lägga till fler enheter i appen eller att byta enhet; det kommer i steg 12.
Uppdelningen finns redan nu, så att inget behöver byggas om då.

## Roller

| Roll | Kan |
| --- | --- |
| **Ansvarig** | Allt: handlingsplanen, användarna, modulerna, företagets inställningar och ändringsloggen |
| **Personal** | Arbetar med handlingsplanen (lägga till, ändra, bocka av) och senare modulerna |
| **Skyddsombud** | Som personal. Får senare e-post om det som gäller arbetsmiljön |
| **Läsare** | Ser allt, även ändringsloggen, men ändrar inget. Till exempel en revisor |

- Bara den ansvariga kan ta bort en åtgärd, och bara en som lagts in för hand.
- Ingen kan stänga av sig själv, så det finns alltid minst en ansvarig.
- Reglerna finns i `src/core/roles.ts`. Varje åtgärd på servern kontrollerar rollen (`requireUser` med
  `admin` eller `write`); att en knapp inte visas är inte skyddet.
- Behörighet per roll och modul kommer i steg 12.

## Inloggning och inbjudan

- E-post och lösenord (minst 12 tecken). Lösenordet sparas bara som hash (Argon2).
- Efter 5 felaktiga försök på 15 minuter är e-postadressen spärrad en stund.
- **Inbjudan:** den ansvariga skriver namn, e-post och roll under *Inställningar*. En länk visas på
  skärmen, som hen skickar vidare, till exempel i ett sms. Där väljer personen sitt lösenord. Länken
  gäller i 7 dagar och en gång, och bara en hash av den sparas. *Ny länk* ersätter den gamla.
- Ett nytt företag läggs upp på ägarsidan (docs/demo.md) eller med `scripts/create-company.ts`
  (docs/drift.md), och får då sitt branschpaket (docs/moduler.md).

## Läslänkar

En **läslänk** släpper in någon utan eget konto, som läsare, så länge länken gäller. Den är till för en
revisor eller inspektör. Den ansvariga skapar den under *Inställningar*, *Läslänkar* (`/settings/links`).

- **Vem länken är till** och **hur många dagar** den gäller: 14 från början, högst 90.
- Länken **visas en gång**, direkt när den skapas, och den ansvariga skickar den vidare. I appen sparas
  bara en hash av nyckeln, så den går inte att ta fram igen. Behövs den igen skapas en ny.
- Den som öppnar länken (`/l/<nyckel>`) är inne som **läsare**: ser allt en läsare ser, även
  ändringsloggen, men kan inte ändra något. Överst på varje sida står hur länge länken gäller.
- **Varje gång länken öppnas står det i ändringsloggen,** med namnet länken är till. Sidan med länkarna
  visar hur många gånger den har öppnats och när senast.
- Länken går att **återkalla**. Den som är inne loggas då ut direkt, och länken går inte att öppna igen.
  En länk som har gått ut eller återkallats leder till en sida som säger det.
- Högst 20 länkar kan gälla samtidigt på en enhet.

Så är den byggd (`src/core/read-links.ts`): länken har **en egen användare** med rollen Läsare. Den är
avstängd som vanlig användare: den har ingen riktig e-post och inget lösenord, får inga mejl, står inte
bland användarna under Inställningar och går inte att välja som ansvarig för något. Den gäller bara
genom länken. Inloggningen varar aldrig längre än länken, och rollen kontrolleras varje gång: blir
användaren något annat än läsare öppnas länken inte.

**I demon går det inte att skapa läslänkar.** En läslänk dit vore en väg in utan den personliga
demolänken (docs/demo.md).

## Spärren mellan enheter

Allt som läser eller sparar i databasen går genom samma spärr (`src/core/scope.ts`):

- läsa, räkna, ändra och ta bort gäller bara den aktuella enhetens rader;
- nya rader får den aktuella enheten, och en rad kan inte flyttas till en annan;
- vet spärren inte vilken enhet det gäller stoppas anropet, i stället för att gälla alla.

Enheten kommer från inloggningen, aldrig från det webbläsaren skickar. Tabellerna med enhetens data
står i `src/core/scoped-models.ts`; ett test stoppar en ny tabell som inte står i någon lista. Företaget,
enheten och inloggningen är gemensamma tabeller, och koden som ändrar dem pekar alltid ut den inloggades
eget företag och egen enhet.

## Översikten

`/overview`: **Gör det här först**, högst tre saker.

1. Det som brådskar hos modulerna (kroken `todo`, docs/moduler.md), t.ex. försenade granskningar av
   dokument och försenade aktiviteter i Året, i modulernas ordning.
2. Försenade åtgärder, märkta *Brådskar*. Flera försenade samlas på en rad.
3. Det modulerna vill visa utan att det brådskar, t.ex. nya avvikelser.
4. Resten efter vikt och sedan datum.

Under det **Snart**: det som ska vara klart inom varningstiden och inte redan står överst. Sist kommer
modulernas egna delar (kroken `section`), t.ex. *Kommande granskningar* och *Året*.

**Varningstiden** (30 dagar från början, 1–365) säger hur långt i förväg något visas som *Snart*. Den
ansvariga ändrar den under *Inställningar*. Den sparas på enheten (`Unit.warnDays`, läses med
`warnDaysFor` i `src/core/unit-store.ts`) och gäller åtgärderna och alla moduler med datum.
Reglerna är rena funktioner i `src/core/overview.ts`. Datum utan klockslag (granskas senast, signerad)
räknas med `src/core/dates.ts`, som också säger om något är försenat, snart eller planerat utifrån
enhetens varningstid (`Unit.warnDays`).

## Handlingsplanen

`/plan`: Öppna, Mina, Försenade och Klara, med antal. Lägg till en åtgärd (vad, ansvarig, klar senast),
ändra den, bocka av med en kommentar om hur det blev, ångra, ta bort och skriv ut.

Varje åtgärd har en källa: *Egen* för det som läggs in för hand, annars modulens namn med en länk dit.
Är modulen avstängd står namnet kvar utan länk.

## Språk

Svenska och engelska, valt per företag under *Inställningar*. Sidorna utan inloggning har ett eget
språkval på startsidan. En inbjudan visas på företagets språk.

Texterna finns i `src/core/i18n/sv.ts` och `en.ts`. Bygget stoppas om en text saknas på engelska, och ett
test kontrollerar att platshållarna (`{name}`) är desamma. En modul har sina texter bredvid sin kod.

## Utseendet

Designsystemet Skyld app workshop: en glasmeny till vänster (överst på smal skärm), ett rubrikfält med
toning överst på varje sida, och statusfärger som alltid står med ett ord. Varje företag kan ha sina egna
färger, sitt eget typsnitt och sin egen logotyp i menyn, med samma layout: docs/utseende.md.
Menyn har ett sökfält när en påslagen modul har något att söka i.

## Demon

Demoföretaget *Lindqvist Mekaniska* är påhittat och återställs vid varje bygge (`prisma/seed.ts`). Hela
återställningen är en enda ändring: går något fel ligger den gamla demon kvar. Det
har en enhet, fyra personer (en per roll), åtta åtgärder och alla moduler påslagna, med modulernas egna
exempel (`src/modules/demo.ts`): tre platser, sex ärenden, tre checklistor, sex dokument och fem
aktiviteter i Året. Demon är
inte öppen för alla: den öppnas med en personlig länk som loggar in som Anna Ek (ansvarig), och med
`?role=staff`, `safety` eller `reader` efter länken som en annan roll (docs/demo.md). I demon går det
inte att bjuda in någon.
