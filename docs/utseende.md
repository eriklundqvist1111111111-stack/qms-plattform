# Utseendet och kundens färger

Appen följer designsystemet **Skyld app workshop** (designuppdateringen december 2026): lila som grund,
en glasmeny över mjuka former, och en toning från magenta via lila till blågrönt i rubrikfältet och på
det valda menyvalet. Varje företag kan ha sitt eget utseende med exakt samma layout.

## Delarna

| Del | Var | Fil |
| --- | --- | --- |
| **Glasmenyn** | Till vänster på datorn, där den går att fälla ihop till en smal list (appen minns valet). På smal skärm ligger den överst som en rad med företagets namn och knappen *Meny*: menyvalen fälls ut med knappen och ihop igen vid varje sidbyte, så att sidans innehåll syns direkt. Dokument och Året står först bland modulerna, och Inställningar står alltid kvar längst ner på datorn. En siffra vid handlingsplanen visar det som är försenat. | `src/components/app/sidebar.tsx` |
| **Rubrikfältet** | Överst på varje sida: toningen, en liten rad ovanför, sidans rubrik, en mening om läget och knappar. | `src/components/app/hero.tsx` |
| **Formerna** | De mjuka cirklarna bakom sidan. Bara dekor: de ligger still när sidan rullar och skrivs inte ut. | `src/components/app/deco.tsx` |
| **Kort och plattor** | Vita kort med tunn kant, och en ljus platta i kundens färg för det som ligger vid sidan av (t.ex. *Snart* på översikten, med datumrutor). | `src/app/globals.css` |
| **Lägen** | Ett ord i en liten platta: *Brådskar*, *Avstängd*. Färgen bär aldrig betydelsen ensam. | `src/components/app/chip.tsx` |

**Fel vid fältet.** Ett fel som gäller ett fält visas under fältet, som får fokus (`FieldError` i
`src/components/app/field-error.tsx`): serveråtgärden svarar med fältets `name` i `field`. Det är infört i
utrustningens formulär och på handlingsplanens datum. Övriga formulär har felet vid knappen, och görs om
modul för modul. **Ett fullt fält säger till** (`max-length-hint.tsx`, för alla fält i appen): webbläsaren
stoppar tyst vid fältets gräns, också när man klistrar in.

Knappar är minst 48 px höga, även där designens skiss hade 44. På papper skrivs toningen inte ut:
rubrikfältet blir vanlig text.

## Principen: roller, inte färger

Ingen sida pekar på en färg. Den pekar på en roll, och rollen har ett värde per företag.

| Roll | Används till |
| --- | --- |
| `brand` | Knappar och mitten av toningen |
| `brand-deep` | Mörka fält, text på ljusa plattor, knappen när pekaren är över |
| `brand-soft` | Ljusa plattor, och den ljusa texten i rubrikfältet |
| `on-brand` | Text på `brand` och på toningen (vit) |
| `brand-text` | Länkar på ljus botten |
| `grad-1`, `grad-2`, `grad-3` | Toningen, från vänster till höger |
| `deco`, `accent` | Formerna bakom sidan, och den lilla färgklicken. Aldrig text |
| `surface`, `surface-2` | Sidans botten och nedsänkta ytor |
| `ink`, `muted` | Text och dämpad text |
| `line`, `control` | Tunna linjer och fältens kanter |

I koden skrivs rollerna som vanliga klasser (`bg-brand`, `text-brand-deep`, `bg-surface-2`), och
toningen som `bg-fade`, `bg-fade-soft` och `bg-soft-card`. Standardvärdena står i `src/app/globals.css`.

**Lika för alla**, och aldrig något en kund ändrar: vita kort och statusfärgerna (försenad, varning,
klar, information), som dessutom alltid står med ett ord.

## Ett företag väljer fem saker

Under *Inställningar › Utseende* väljer den ansvariga ett färdigt förslag, eller själv:

1. **huvudfärgen**,
2. **toningens början** och
3. **toningens slut** (samma färg som huvudfärgen ger en jämn färg),
4. **accentfärgen**, och
5. **typsnittet** (Space Grotesk eller Poppins).

En förhandsvisning visar resultatet innan det sparas. *Lila (standard)* tar bort de egna valen.

Resten räknas fram av appen (`src/core/theme.ts`), så att text alltid går att läsa: den mörka och den
ljusa tonen av huvudfärgen, sidans ytor med en svag ton av färgen, texten, linjerna och länkfärgen.
Formeln hamnar nära de värden designen angav för hand för petrol (ett test jämför).

## Det som stoppas

Vit text ska gå att läsa på huvudfärgen och på hela toningen (kontrast minst 4,5:1, räknat som i WCAG).
En färg som är för ljus sparas inte, och appen säger vilken. Accentfärgen är bara dekor och får vara
hur ljus som helst.

Ett test går igenom ett rutnät av färger och kontrollerar att allt som släpps igenom ger läsbar text
på alla ytor, och att varje färdigt förslag klarar kraven.

## Så sätts utseendet på sidan

Valen sparas på företaget (`Company.theme`). När någon är inloggad räknar servern fram rollerna och
sätter dem som variabler på hela sidan (`src/app/layout.tsx`). Det finns ingen kod per kund och inget
som laddas i efterhand, så sidan blinkar inte i fel färg.

Designens skiss satte kundens värden med `data-kund` och ett block per kund i CSS-filen. Här ligger
värdena i databasen i stället, så att en ny kund inte kräver en ny version av appen. Principen är
densamma.

- Utan egna val sätts ingenting, och standarden gäller.
- Startsidan och inloggningen har alltid standarden. En inbjudan visas i företagets utseende.
- Ändringen står i ändringsloggen, val för val.
- Sparade val som inte längre klarar kontrollen används inte: då gäller standarden.

## Lägga upp en kund med eget utseende

```bash
npx tsx scripts/create-company.ts --company "Kundens namn" --name "Kim Ek" --email kim@example.se \
  --brand "#06777b" --from "#06777b" --to "#2e5f8f" --accent "#fbb045" --font poppins
```

Bara `--brand` räcker: då blir toningen jämn, och accenten och typsnittet standardens. Det går också
att ändra i efterhand, under *Inställningar › Utseende*.

## Ett nytt färdigt förslag eller typsnitt

- **Förslag:** en rad i `PRESETS` i `src/core/theme.ts`, med namn på svenska och engelska. Testet
  kontrollerar att det går att läsa.
- **Typsnitt:** lägg till det i `FONTS` i `src/core/theme.ts` och ladda det i `src/app/layout.tsx`.

## Regler för koden

- Skriv aldrig en färgkod i en sida eller komponent. Ett test stoppar det (`src/core/__tests__/theme.test.ts`).
- Det som ska ha kundens färg använder rollerna ovan. Det som betyder ett läge använder statusfärgerna.
- Varje sida börjar med rubrikfältet (`Hero`).
- En ny roll läggs till på tre ställen: `globals.css` (standardvärdet), `ThemeRoles` och `themeRoles`
  i `src/core/theme.ts` (hur den räknas fram). Ett test jämför standarden på de två ställena.

## Inte än

- Olika utseende per enhet. Utseendet gäller hela företaget.

## Logotypen

Den ansvariga laddar upp företagets logotyp under *Inställningar → Utseende*. Den visas i menyn i
stället för märket, för alla i företaget. En kvadratisk bild eller symbol blir bäst, eftersom platsen
är 48 gånger 48 punkter.

- **PNG, JPG eller WebP.** SVG tas inte emot, eftersom en SVG kan innehålla skript. Vad filen är läses
  ur dess första byte, inte ur namnet (`src/core/logo.ts`).
- **Bilden förminskas i webbläsaren** så att den längsta sidan blir högst 512 punkter, och får sedan
  vara högst 300 kB. En bild från en kamera eller en tryckfil går därför bra att välja.
- **Den ligger i databasen** (`CompanyLogo`), inte i någon fillagring. Den är liten, och då behövs
  ingen tjänst till.
- **Bara inloggade i företaget ser den** (`/logo`). Företaget kommer från inloggningen, aldrig från
  adressen.
- **Ändringsloggen** visar att logotypen byttes och när, men inte själva bilden: den ligger i en egen
  tabell som inte loggas, och tidpunkten står på företaget (`Company.logoAt`).

Inte med än: logotypen på sidor utan inloggning (inbjudan, och senare QR-sidorna) och i utskrifter.
Tester: `src/core/__tests__/logo.test.ts` och `e2e/logo.spec.ts`.

