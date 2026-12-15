# Utflykter

Modulen `excursions`, för förskolor och andra som går iväg med grupper av barn. Den är på från början i
paketet Förskola (docs/forskola.md) och avstängd i de andra. Hämtad från förskoleappen.

Tre saker hänger ihop:

1. **Utflyktsmålen**, med en kort riskbedömning: vilka risker som finns där, och hur förskolan gör.
2. **Kontrollen före avfärd:** en lista som ska vara bockad innan gruppen går, och hur många barn och
   vuxna som går.
3. **Räkningen vid hemkomst:** hur många barn som räknades in.

**Bara antal barn sparas, aldrig namn.**

## Utflyktsmålen

Ett mål har ett namn, riskerna som finns där och *Så gör vi här*. Riskerna kryssas i ur en lista med nio
vanliga (vatten, trafik, branter, giftiga växter, fästingar, djur, svårt att ha uppsikt, långt till hjälp,
lite skydd mot vädret). Varje risk har ett förslag på vad man gör, som visas när den kryssas i.

- Står det en risk måste det också stå hur förskolan gör.
- Fältet *Så gör vi här* har spärren mot barns namn (docs/forskola.md).
- Alla som kan skriva lägger in och ändrar mål. Den ansvariga tar bort dem. Utflykterna dit står kvar,
  med målets namn.
- Utflyktsmål är inte samma sak som platserna med QR-kod (docs/platser.md): en plats finns i lokalerna,
  ett utflyktsmål är dit man går.

## Före avfärd

Den som leder utflykten väljer mål (eller skriver ett som inte är sparat), skriver antal barn och vuxna,
och bockar av kontrollen. Är målet sparat visas riskerna där och *Så gör vi här* innan gruppen går.

- **Allt ska vara bockat.** Annars sparas inget.
- Kontrollen har åtta punkter från början: första hjälpen-väskan, en laddad mobil, närvarolistan på papper,
  kläder efter vädret, vatten och mat, medicin som barnen behöver, att personalen har gått igenom vad som
  gäller på målet, och att barnen vet var man samlas.
- **Egna punkter:** den ansvariga lägger till upp till femton egna, en per rad (till exempel *Västarna är
  med*). De hamnar sist i listan.
- Sidan visar barn per vuxen. **Det finns ingen regel i lag om hur många barn en vuxen får ha:** appen
  visar talet, och förskolan bedömer själv.
- Det som bockades av sparas på utflykten som det stod då, så att det går att visa i efterhand även om
  listan ändras.

## Vid hemkomst

Den som räknar in barnen skriver hur många hen räknade.

- Stämmer antalet avslutas utflykten.
- **Stämmer det inte måste det förklaras** (till exempel att ett barn blev hämtat på vägen). Utan
  förklaring sparas inget, och sidan säger: räkna igen, och saknas ett barn gäller rutinen för försvunnet
  barn och 112. Rutinen finns i krisplanen (docs/krisplan.md).
- Förklaringen har spärren mot barns namn.

En utflykt som pågår står överst på översikten för alla som kan skriva, och som en siffra i menyn, så att
ingen glömmer att räkna in barnen. **En utflykt som började en tidigare dag och inte är avslutad
brådskar:** då har någon glömt.

## Via platsens QR-kod, utan inloggning

Personalen har oftast ingen egen inloggning. Därför går allt att göra från platsens QR-kod
(*Vi går på utflykt*, `/x/<kod>`): kontrollen före avfärd, och räkningen vid hemkomst.

- **Samma mobil räknar in barnen.** När utflykten startas skapar mobilen en slumpad nyckel och minns den.
  Servern sparar bara en hash av nyckeln. Vid hemkomst öppnas sidan igen i samma mobil, och nyckeln visar
  vilken utflykt det gäller.
- **Sidan visar aldrig vilka utflykter som pågår.** Någon annan som skannar koden (en förälder i hallen)
  ser bara formuläret. Var en barngrupp är just nu ska inte gå att läsa utan inloggning.
- Försvinner mobilen, eller rensas dess minne, avslutar någon som är inloggad utflykten i appen.
- Sidan visar utflyktsmålens namn, risker och *Så gör vi här*: det behövs för att gå igenom målet före
  avfärd. Skriv därför inget där som inte får läsas av den som skannar koden.
- Vilka punkter kontrollen har kommer alltid från servern. Mobilen skickar bara vilka som är bockade.
- Högst 20 utflykter per enhet tas emot via QR-koden på tio minuter, som skydd mot missbruk.
- Sidan kräver nät: en utflykt startas på förskolan, där det finns täckning.

## Vem som får göra vad

| | Ansvarig | Kan skriva | Läsare | Via QR-koden |
|---|---|---|---|---|
| Starta och avsluta en utflykt | ja | ja | nej | ja (avsluta: bara samma mobil) |
| Lägga in och ändra utflyktsmål | ja | ja | nej | nej |
| Egna punkter i kontrollen | ja | nej | nej | nej |
| Ta bort ett mål eller en utflykt | ja | nej | nej | nej |
| Se utflykterna | ja | ja | ja | nej |

## Kopplingar

- **Översikten och menyn:** utflykter som pågår.
- **Guiden:** frågan om checklistan inför utflykter besvaras av appen när det finns minst ett utflyktsmål
  (`excursions.sites`, docs/guiden.md).
- **Kravlistan Inför tillsyn:** kravet *Utflykterna är trygga* (`forskola.utflykt`) får sitt underlag
  härifrån (`excursions.routine`, docs/revision.md). Inga utflyktsmål: brist. En utflykt som inte är
  avslutad sedan en tidigare dag: se över.
- **Revisionsmappen:** två filer. *Utflykter* (dag, mål, barn, vuxna, barn per vuxen, när de gick och kom
  tillbaka, inräknade barn, förklaringen och vem som gjorde kontrollen) och *Utflyktsmål* (mål, risker och
  hur förskolan gör).
- **Ändringsloggen:** vad som hände, med antal. Mobilens nyckel och det som bockades av visas inte där.
- **Demon** har inte modulen: demoföretaget är en verkstad.

## Källor

- **Skollagen 8 kap. 2 §:** förskolan ska erbjuda barnen en trygg omsorg (kontrollerat mot riksdagen.se,
  december 2026). Det är det enda lagen säger som rör utflykter: hur de görs bestämmer förskolan.
- **Riskerna, förslagen och kontrollens punkter** kommer från förskoleappen. De är god praxis och förslag,
  inte regler, och förskolan lägger till sitt eget.
- Det finns ingen regel om barn per vuxen, och appen har därför ingen gräns.

## I koden

- Tabeller: `ExcursionSite` (mål), `Excursion` (utflykt, med `phoneKeyHash` för QR-vägen) och
  `ExcursionSetup` (egna punkter).
- Innehållet (risker och punkter) ligger i modulens `defaults.ts`. Ett paket kan ha sitt eget
  (`content.excursions`), till exempel för fritids.
- Sidor: `/excursions`, `/excursions/new`, `/excursions/<id>`, `/excursions/sites/new`,
  `/excursions/sites/<id>`, och utan inloggning `/x/<kod>` som skickar till `/api/excursions`.
- Formulären (`depart-form.tsx`, `return-form.tsx`) är desamma i appen och bakom QR-koden.
- Tester: `src/modules/excursions/__tests__/rules.test.ts`, `src/core/__tests__/excursions.db.test.ts`
  och `e2e/excursions.spec.ts`.
