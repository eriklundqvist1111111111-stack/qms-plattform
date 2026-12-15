# Allergener

Modulen **Allergener** (`allergens`) är steg 10d i planen: rätterna och vilka av de 14 allergenerna de
innehåller. Gästerna ser listan via en QR-kod eller på papper, och köket får ett kort att sätta upp.
Hämtad från kök-appen. Modulen är med från början i paketet Kök (docs/kok.md), och går att slå på för
andra under *Inställningar → Moduler*.

## Regeln

Den som serverar mat eller säljer den oförpackad ska kunna säga vilka av 14 ämnen som orsakar allergi
eller intolerans som maten innehåller.

**Källa:** förordning (EU) nr 1169/2011, kontrollerad mot förordningens text på EUR-Lex (konsoliderad
version 1 januari 2018, läst december 2026). Bilaga II räknar upp de 14, och artikel 44.1 a säger att
uppgiften är obligatorisk också för livsmedel som inte är färdigförpackade. Hur uppgiften ska lämnas
(muntligt eller skriftligt) bestämmer varje land: det är inte läst mot de svenska föreskrifterna här.
Appen ger en skriftlig lista, och säger alltid till gästen att också säga till när hen beställer.

De 14 står i förordningens ordning (`ALLERGENS` i `src/modules/allergens/list.ts`): gluten (vete, dinkel,
råg, korn, havre), kräftdjur, ägg, fisk, jordnötter, soja, mjölk (även laktos), nötter (mandel, hasselnöt,
valnöt, cashew, pekan, paranöt, pistasch, macadamia), selleri, senap, sesamfrön, svaveldioxid och sulfiter
(över 10 mg per kg eller liter), lupin och blötdjur. De är lag, inte innehåll i ett branschpaket: listan
är densamma för alla. Förordningens undantag (till exempel glukossirap av vete) står inte i appen: den som
är osäker kryssar i allergenen.

## Rätterna

- Varje rätt har ett namn, en rubrik på menyn (frivillig, till exempel Lunch eller Fika), kryss för
  allergenerna och en rad till gästen (frivillig, till exempel *Kan fås glutenfri*).
- **En rätt sparas bara när någon har tänkt efter:** minst en allergen ska vara kryssad, eller rutan
  *Inga av de 14 allergenerna*. Kryssar man det ena släcks det andra.
- Samma namn kan bara finnas en gång under en rubrik.
- Alla som kan skriva lägger till, ändrar och tar bort rätter. Det är ofta kocken som vet.
- Allergenerna visas alltid i ord och i samma ordning, oavsett i vilken ordning de kryssades.

## Kontrollen

Knappen **Hela listan stämmer** sparar dagen och vem som kontrollerade.

| Läge | När | Vad som händer |
| --- | --- | --- |
| Inte kontrollerad | Det finns rätter, men ingen har tryckt på knappen | Står på översikten, utan att brådska |
| Kontrollerad | Kontrollerad de senaste tre månaderna, och menyn är som då | Nästa kontroll står i Året |
| Menyn har ändrats | En rätt har lagts till, ändrats eller tagits bort efter kontrollen | Ska kontrolleras inom en vecka, räknat från den första ändringen. Brådskar när veckan har gått |
| Ska kontrolleras | Det har gått mer än tre månader | Brådskar, med en siffra i menyn |

**Tre månader och en vecka är appens val,** hämtade från kök-appen: det finns ingen regel som säger hur
ofta listan ska ses över. Recept och leverantörer byts även när menyn inte gör det, och en ändrad rätt
ska inte ligga okontrollerad länge.

| Var | Vad som visas |
| --- | --- |
| Gör det här först | Att listan ska kontrolleras. Det brådskar först när dagen har passerat. |
| Menyn | En siffra vid *Allergener* när listan skulle ha kontrollerats. |
| Året och påminnelserna | Nästa kontroll, när listan har kontrollerats en gång. |
| Kom igång-guiden | Uppgiften `allergens.reviewed`: listan är kontrollerad och stämmer med menyn. Kökets fråga om allergener besvaras då av appen. |
| Kravlistorna | Underlaget `allergens.list`, som kravet om allergener i *Egenkontroll för livsmedel* pekar på. Ingen rätt: brist. Inte kontrollerad, ändrad eller för gammal: se över. |
| Revisionsmappen | Filen *Allergener*: rätterna som de är i dag. |
| Ändringsloggen | Varje rätt som läggs till, ändras och tas bort, med allergenerna i ord, och varje kontroll. |

## Till gästerna och köket

- **Gästernas sida** (`/a/<kod>`): ingen inloggning. Gästen trycker på det hen inte tål och ser, i ord,
  vilka rätter som innehåller det. Sidan säger alltid att gästen ska säga till om sin allergi när hen
  beställer. Den visar bara rätterna: inga namn på personer, och inget går att ändra.
- **Lista till gästerna** (`/allergens/print`): rätterna med allergenerna i ord, och QR-koden till samma
  lista i mobilen. Skrivs ut och sätts upp vid kassan eller på borden.
- **Kort till köket** (`/allergens/card`): en tabell med alla rätter mot alla 14 allergener. Ett Ja står
  i ord, så att det går att läsa på en svartvit utskrift.

**Gästernas kod är en egen kod,** inte en plats QR-kod (docs/platser.md): platsens kod är för personalen
och leder till att rapportera och logga. Koden läggs upp med den första rätten, är tolv slumpade tecken
och byts aldrig. Listan är inte hemlig, så koden behöver inte kunna bytas. En okänd kod, en kod med fel
form och en avstängd modul ger samma svar: sidan finns inte. Slås modulen på igen fungerar samma kod.

## Vem får göra vad

| | Ansvarig, personal, skyddsombud | Läsare | Gäst med koden |
| --- | --- | --- | --- |
| Se rätterna | ja | ja | ja |
| Lägga till, ändra och ta bort rätter | ja | nej | nej |
| Trycka på Hela listan stämmer | ja | nej | nej |

## Så är den byggd

| Del | Fil |
| --- | --- |
| De 14 allergenerna | `src/modules/allergens/list.ts` |
| Reglerna: vad en rätt är, listans läge, nästa kontroll | `src/modules/allergens/rules.ts` |
| Spara rätter och kontrollen | `src/modules/allergens/write.ts` |
| Läsa listan, och gästernas lista via koden | `src/modules/allergens/store.ts` |
| Krokarna | `src/modules/allergens/hooks.tsx` |
| Sidorna i appen | `src/app/(app)/(allergens)/allergens/` |
| Gästernas sida | `src/app/a/[code]/`, `src/modules/allergens/guest-filter.tsx` |

Två tabeller, `Dish` och `AllergenList` (en rad per enhet: koden och kontrollen), som hör till enheten.

## Demon

Demoföretaget är en verkstad och har ingen allergenlista: modulen är inte på i demon
(`DEMO_MODULES` i `src/modules/demo.ts`).

## Tester

`src/modules/allergens/__tests__/rules.test.ts` (de 14 allergenerna, vad en rätt är, listans läge),
`src/core/__tests__/allergens.db.test.ts` (rätterna, kontrollen, en ändrad meny, översikten, Året,
guiden, kravlistan, gästernas kod, revisionsmappen, ändringsloggen och spärren) och
`e2e/allergens.spec.ts` (hela vägen i ett eget kök, utskrifterna, gästens sida i mobilen, och modulen av
och på).
