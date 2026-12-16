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

### Flera enheter

Ett företag med flera arbetsplatser (två förskolor, ett kök till) ger var och en sin egen enhet.

- **Lägga till en enhet:** *Inställningar → Enheter* (`/settings/units`), bara för ansvariga. Den som lägger
  till enheten blir ansvarig där, med samma inloggning, och bjuder sedan in dem som arbetar där.
- **Enheten börjar tom.** Inget kopieras från en annan enhet. Det företagets moduler behöver för att börja
  (dokumentens områden och typer) läggs in, som när företaget lades upp.
- **Egna uppgifter per enhet:** ärenden, kontroller, platser med QR-koder, handlingsplanen, guiden,
  användarna och ändringsloggen. Spärren (nedan) håller dem isär.
- **Gemensamt för företaget:** namnet, språket, modulerna, paketet och utseendet. En ansvarig på vilken
  enhet som helst kan ändra dem. Slås en modul på läggs dess början in på alla enheter.
- **Byta enhet:** den som har fler än en enhet ser enhetens namn som en länk i menyn. Den leder till
  *Byt enhet* (`/units`), med personens enheter och rollen på varje. Man arbetar på en enhet i taget.
  Sessionen pekar om till personens rad på den andra enheten, utan ny inloggning.
- **Vid inloggningen** öppnas enheten personen senast valde i den webbläsaren (kakan `qms_unit`, som bara
  innehåller radens id), annars den första i bokstavsordning.
- **Bjuda in någon som redan finns i företaget:** personen får rollen direkt, utan länk, och byter själv
  enhet.
- **Namnet** är unikt i företaget. Högst 50 enheter.
- **En enhet går inte att ta bort i appen:** allt som är sparat där skulle försvinna.
- **Demon** har en enhet, och där går det inte att lägga till fler.
- I koden: `addUnit`, `companyUnits`, `switchTo` och `userForLogin` i `src/core/accounts.ts`,
  `moveSession` i `src/core/auth.ts`. Tester: `src/core/__tests__/add-unit.db.test.ts`,
  `src/core/__tests__/units.db.test.ts` och `e2e/units.spec.ts`.

### Alla enheter på en sida

Sidan *Alla enheter* (`/units`, dit enhetens namn i menyn leder) visar läget på var och en av personens
enheter, **de som behöver hjälp först**.

- **Det som visas per enhet:** hur mycket som brådskar, försenade och öppna åtgärder, hur långt guiden har
  kommit, och de högst tre saker som står överst på enhetens egen översikt. En enhet *behöver hjälp* när
  något brådskar där: en försenad åtgärd, eller något en modul säger brådskar.
- **Ordningen:** mest som brådskar, sedan flest öppna åtgärder, sedan namnet.
- **Bara enheter där personen har en roll** visas, och varje enhet räknas med rollen personen har där. Det
  finns ingen särskild roll för hela företaget: den som ska se alla enheter har en roll på alla.
- Raderna är text, inte länkar: man byter till enheten för att arbeta där.
- **Samlad lägesrapport** (`/units/report`): samma uppgifter på en sida att skriva ut eller spara som PDF,
  till exempel till en styrelse. Bara antal och rubriker, aldrig vad som står i ett ärende. Den skickas
  inte med e-post än.
- I koden: `src/core/units-overview.ts` (ordningen och summan) och `src/packs/unit-status.ts` (läget på en
  enhet, som frågar modulerna och guiden). Tester: `src/core/__tests__/units-overview.test.ts`,
  `add-unit.db.test.ts` och `e2e/units.spec.ts`.

### Gemensamma underlag

Sidan *Gemensamma underlag* (`/units/share`, från *Alla enheter*) kopierar underlag **från enheten man står
på** till andra enheter, så att alla börjar från samma grund. Bara för den som är ansvarig, och bara till
enheter där hen också är ansvarig.

| Vad | Vad som kopieras | Vad som väljs på varje enhet |
|---|---|---|
| **Checklistor** (Kontroller) | Namn, beskrivning, punkter och hur ofta. De som används. | Ansvarig, plats och om den görs via QR. Nästa tillfälle räknas från dagen då den kopierades. |
| **Dokumentregistret** (Dokument) | ID-nummer, titel, område, typ, var filen finns och den gällande versionen. | Ägaren. |
| **Arbetsmiljöpolicyn** (Arbetsmiljö) | Texten i varje del. | Att gå igenom delarna och fastställa policyn. |

- **Inget skrivs över.** En checklista med samma namn, ett dokument med samma ID-nummer eller en del av
  policyn som redan har text lämnas som den är. Är policyn fastställd på den andra enheten ändras ingenting
  där. Efteråt står det hur mycket som lades till och hur mycket som fanns.
- **Det är en kopia, inte en koppling.** Ändras underlaget sedan på en enhet följer de andra inte med. Att
  kopiera igen lägger bara till det som saknas.
- Det som har hänt på en enhet (gjorda kontroller, ärenden, äldre versioner) kopieras aldrig.
- Ändringsloggen på den andra enheten visar vad som lades in, och av vem.
- **Vad som går att kopiera bestämmer modulerna,** med kroken `share` (docs/moduler.md): `read` körs på
  enheten det kopieras från, och `write` i en ändring på enheten det kopieras till. En modul som är
  avstängd erbjuder inget.
- Tester: `src/core/__tests__/share.db.test.ts` och `e2e/share.spec.ts`.

Behörigheten per roll står under *Roller* nedan. Steg 12 är därmed klart.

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

### Behörighet per roll

Under *Inställningar → Behörighet per roll* (`/settings/access`) väljer den ansvariga, för varje påslagen
modul och varje roll, en av tre nivåer:

| Nivå | Vad rollen kan |
| --- | --- |
| **Ser inte** | Modulen finns inte i menyn för rollen, sidorna går inte att öppna, och det modulen visar på översikten och i Året är borta. |
| **Ser** | Rollen läser allt i modulen, men ändrar inget. |
| **Arbetar** | Rollen lägger till och ändrar. Det som bara den ansvariga får göra är fortfarande bara för den ansvariga. |

- **Från början är allt som förut:** personal och skyddsombud arbetar i alla moduler, och läsaren ser allt.
  Ingen kund märker något förrän någon ändrar.
- **Den ansvariga har alltid allt,** och **en läsare kan aldrig få arbeta.** En läslänk (till en revisor)
  följer det som gäller för Läsare.
- Det gäller **hela företaget**, alla enheter, och sparas på företaget (`Company.access`). Bara det som är
  ändrat sparas.
- **Grunden omfattas inte:** översikten, handlingsplanen, guiden och inställningarna följer rollen som
  förut.
- **Det som görs via en QR-kod utan inloggning påverkas inte.**
- **Sammanfattningar på andra sidor** kan fortfarande nämna en modul som rollen inte ser: en åtgärd i
  handlingsplanen, en rad i en kravlista. Sidan säger det.
- Ändringen står i ändringsloggen, i klartext (*Personal: Leverantörer ser inte*).

Så är det byggt: reglerna är rena funktioner i `src/core/access.ts`. Kontrollen sitter på **ett** ställe,
`requireModule` (`src/modules/guard.ts`), som varje sida och åtgärd i en modul redan börjar med:

- ser rollen inte modulen finns sidan inte;
- får rollen bara se modulen är personen en **läsare inne i den modulen** (`roleIn`), så att modulens sidor
  visar det en läsare ser utan att någon sida behöver ändras;
- `write` kräver att rollen får arbeta i modulen.

Menyn, översikten och Året frågar modulerna genom `hooksFor` (`src/modules/hook-registry.ts`), som bara tar
med modulerna rollen ser och ger varje modul personen med rollen hen har där. Tester:
`src/core/__tests__/access.test.ts` och `e2e/access.spec.ts`.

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
