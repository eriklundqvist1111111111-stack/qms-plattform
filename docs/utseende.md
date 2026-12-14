# Utseendet och kundens färger

Appen ser likadan ut för alla kunder, men varje företag kan ha sina egna färger. Layouten, typsnitten
och statusfärgerna är desamma. Byggt i steg 1 (december 2026), efter råd från designen: gör färgerna
till roller från början, så behöver ingen leta upp hårdkodade färger i efterhand.

## Principen: roller, inte färger

Ingen sida pekar på en färg. Den pekar på en roll, och rollen har ett värde per företag.

| Roll | Används till | Standard (Linje) |
| --- | --- | --- |
| `brand` | Den viktigaste knappen och det valda menyvalet | Lime |
| `brand-pressed` | Samma knapp när pekaren är över | Mörkare lime |
| `on-brand` | Text på `brand` | Mörk |
| `brand-text` | Länkar och textknappar på ljus botten | Mörkgrön |
| `nav` | Menyns fält, och mörka plattor | Grafit |
| `nav-raised` | Menyval när pekaren är över, och menyns kant | Ljusare grafit |
| `on-nav` | Text i menyn | Ljus |
| `nav-muted` | Dämpad text i menyn | Grå |

I koden skrivs rollerna som vanliga klasser: `bg-brand`, `text-on-brand`, `bg-nav`, `text-brand-text`.
Standardvärdena står i `src/app/globals.css`.

**Lika för alla**, och aldrig något en kund ändrar:

- statusfärgerna (försenad, snart, klar, information), som dessutom alltid står med ett ord;
- de neutrala färgerna: sidans botten, kort, text och kanter.

## Ett företag väljer två färger

Under *Inställningar › Utseende* väljer den ansvariga **huvudfärgen** (`brand`) och **menyns färg**
(`nav`), antingen ett färdigt förslag eller två egna färger. En förhandsvisning visar resultatet innan
det sparas. *Grafit och lime (standard)* tar bort de egna färgerna.

Resten räknas fram av appen (`src/core/theme.ts`), så att text alltid går att läsa:

- texten på en färg blir mörk eller vit, den som syns bäst;
- den dämpade texten i menyn läggs så nära menyns färg som går med full läsbarhet;
- länkar på ljus botten får huvudfärgen om den går att läsa där, annars menyns färg, annars en mörkare
  ton av huvudfärgen.

Menyn kan vara mörk eller ljus. Med en ljus meny blir texten i den mörk av sig själv.

## Det som stoppas

Färger som inte går att använda sparas inte, och appen säger varför:

- **För lika:** det valda menyvalet syns inte mot menyn (kontrast under 3:1).
- **Mitt emellan ljust och mörkt:** varken mörk eller vit text går att läsa på färgen (under 4,5:1).
- **Fel form:** färgen ska skrivas som `#rrggbb`.

Kontrasten räknas som i WCAG. Ett test går igenom ett rutnät av färger och kontrollerar att allt som
släpps igenom ger läsbar text, och att de färdiga förslagen klarar alla krav.

## Så sätts färgerna på sidan

Företagets två färger sparas på företaget (`Company.brandColor` och `navColor`). När någon är inloggad
räknar servern fram rollerna och sätter dem som variabler på hela sidan (`src/app/layout.tsx`). Det
finns ingen kod per kund och inget som laddas i efterhand, så sidan blinkar inte i fel färg.

- Utan egna färger sätts ingenting, och standarden gäller.
- Startsidan och inloggningen har alltid standarden. En inbjudan visas i företagets färger.
- Ändringen står i ändringsloggen, med färgerna före och efter.
- Sparade färger som inte längre klarar kontrollen används inte: då gäller standarden.

## Lägga upp en kund med egna färger

```bash
npx tsx scripts/create-company.ts --company "Kundens namn" --name "Kim Ek" --email kim@example.se \
  --brand "#fbb045" --nav "#02686b"
```

Eller i efterhand, under *Inställningar › Utseende*.

## Ett nytt färdigt förslag

Lägg till en rad i `PRESETS` i `src/core/theme.ts`, med namn på svenska och engelska och de två
färgerna. Testet kontrollerar att förslaget går att läsa.

## Regler för koden

- Skriv aldrig en färgkod i en sida eller komponent. Ett test stoppar det (`src/core/__tests__/theme.test.ts`).
- Det som ska ha kundens färg använder rollerna ovan. Det som betyder ett läge använder statusfärgerna.
- En ny roll läggs till på tre ställen: `globals.css` (standardvärdet), `ThemeRoles` och `themeRoles`
  i `src/core/theme.ts` (hur den räknas fram). Ett test jämför standarden på de två ställena.

## Inte än

- Kundens logotyp (steg 2).
- Ljusa tonplattor i kundens färg, till exempel tabellhuvud. Rollen läggs till när en modul behöver den.
- Olika färger per enhet. Färgerna gäller hela företaget.
