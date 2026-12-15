# Leveranser

Modulen **Leveranser** (`deliveries`) är steg 10e i planen: mottagningskontrollen när en leverans kommer.
Idén kommer från kök-appen, men är byggd för vilket företag som helst: vad som mäts och frågas är
innehåll. Paketet Kök (docs/kok.md) har kylvarornas och frysvarornas temperatur och frågor om förpackning
och datum. Modulens eget innehåll är en ankomstkontroll utan mätvärden: rätt vara, helt gods och rätt
papper.

Modulen är med från början i paketet Kök. I paketet Allmänt företag slås den på under *Inställningar →
Moduler*.

## Så fungerar det

- **Ta emot en leverans** görs i appen (*Leveranser → Ta emot en leverans*) eller via platsens QR-kod,
  utan inloggning (`/d/<kod>`, docs/platser.md). Det tar under en minut:
  1. **Vem levererade?** Leverantörerna i registret och de som har levererat förut föreslås.
  2. **Vad kom?** Frivilligt.
  3. **Det som mäts** (i ett kök: kylvaror och frysvaror, i °C). Ett tomt fält betyder att det inte kom
     några sådana varor. Ett värde utanför gränsen syns direkt.
  4. **Frågorna,** som besvaras med ja eller nej. Alla ska besvaras.
  5. **Vad gjorde du?** Tog emot allt, skickade tillbaka en del eller skickade tillbaka allt.
  6. En anteckning (frivilligt), och via QR-koden ditt namn. Mobilen minns namnet.
- **Utan anmärkning** är en leverans där alla värden är inom gränsen, alla frågor har fått ja och allt
  togs emot. Allt annat är en **anmärkning**.
- **En anmärkning blir en avvikelse** (docs/avvikelser.md) när modulen Avvikelser är på: ett ärende med
  vad som inte stämde, vad som kom och anteckningen. Finns leverantören i registret gäller ärendet den
  leverantören. Är Avvikelser av blir anmärkningen i stället en åtgärd i handlingsplanen.
- **Listan** visar de senaste trettio dagarna, med vad varje anmärkning blev. **Utskriften** har samma
  leveranser som ett dokument, till exempel till en inspektör. Hela perioden finns i revisionsmappen.

## Gränserna i ett kök

| Vad | Gräns i appen | Källa |
| --- | --- | --- |
| Kylvaror | högst 8 °C | Livsmedelsverkets Kontrollwiki, *Temperatur*: risken ökar över +8 °C. Det är ett riktvärde. Står en lägre temperatur på förpackningen gäller den, och det säger hjälptexten. |
| Frysvaror | högst −15 °C vid leveransen | LIVSFS 2006:12 (djupfrysta livsmedel), 5 §: temperaturen ska vara −18 °C eller lägre, men *kortvarig temperaturhöjning till högst −15 °C kan godtas vid transport*. Hjälptexten säger att varorna ska hålla −18 °C. |

Föreskriften är läst hos Livsmedelsverket (konsoliderad version till och med LIVSFS 2024:3) i december 2026.
Frysen i köket har kvar −18 °C som gräns (docs/kok.md): undantaget gäller transporten, inte förvaringen.

Gränsen för kylvaror är densamma för alla varor. Den som tar emot färsk fisk eller köttfärs, som ska
hållas kallare, får själv säga nej till leveransen: då blir det en anmärkning ändå.

## Leverantören

När **både Leveranser och Leverantörer är på** (docs/leverantorer.md):

- Leverantörerna i registret föreslås i formuläret, även bakom QR-koden.
- Skrivs ett namn som finns i registret (stora och små bokstäver spelar ingen roll) räknas leveransen
  dit, och namnet sparas som det står i registret.
- Leverantörens sida visar leveranserna, med eller utan anmärkning, och en knapp för att ta emot en
  leverans från just den leverantören. Listan över leverantörer och bedömningens formulär visar hur många
  leveranser som har kommit det senaste året, och hur många av dem som hade en anmärkning.

Ett namn som inte finns i registret sparas som det skrevs. Det går alltså att ta emot leveranser utan att
ha lagt upp en enda leverantör.

Kopplingen går genom krokarna `subjects` och `linked` (docs/moduler.md): modulerna importerar inte
varandra. Kroken `linked` har fått egna ord (`words`), eftersom en leverans inte är *öppen* eller *klar*
som ett ärende.

## Var leveranser tas emot

Från början visar varje plats QR-kod *Ta emot en leverans*. Den ansvariga kan välja på vilka platser
leveranser tas emot (*Leveranser → Var tas leveranser emot?*): då visas knappen bara där. Väljs ingen plats
gäller alla igen.

## Utan täckning

Som rapporterna och loggarna (docs/loggar.md): går leveransen inte att skicka sparas den i mobilen och
skickas när nätet är tillbaka, med tiden då den togs emot (högst tre dygn bakåt). Samma leverans sparas
bara en gång, och blir bara ett ärende. Det som saknas i formuläret sägs direkt, inte först när nätet är
tillbaka.

## Vem får göra vad

| | Ansvarig | Skyddsombud och personal | Läsare | Utan inloggning (QR) |
| --- | --- | --- | --- | --- |
| Se leveranserna och utskriften | ja | ja | ja | nej |
| Ta emot en leverans | ja | ja | nej | ja |
| Välja platser | ja | nej | nej | nej |
| Ta bort en leverans | ja | nej | nej | nej |

En leverans som tas bort står kvar i ändringsloggen. Blev den en åtgärd tas åtgärden bort om den är öppen.
Ett ärende hos Avvikelser ligger kvar och stängs där.

## Skydd på sidan utan inloggning

- Enheten kommer från platsens kod. Vad som mäts och frågas, gränserna och leverantören i registret hämtas
  på servern, aldrig från mobilen.
- Sidan visar leverantörernas namn som förslag, men inga tidigare leveranser och inga namn på personer.
  Mobilen får veta om det blev en anmärkning, men inte vad den blev.
- Ett dolt fält stoppar robotar, och högst 20 leveranser tas emot per enhet på tio minuter.
- Är modulen avstängd, eller platsen inte vald för leveranser, finns sidan inte.

## Underlag, guiden och revisionsmappen

- **Underlaget** `deliveries.checked` (docs/revision.md): i ordning när minst en leverans är kontrollerad
  de senaste trettio dagarna, annars *se över*. Det används av kravet om mottagning i kökets kravlista
  (`livsmedel.mottagning`), av ISO-listans krav om leverantörer (8.4) och av punkten Leverantörerna i
  ledningens genomgång.
- **Guiden** (docs/guiden.md): uppgiften `deliveries.checked` besvarar kökets fråga om leveranserna
  kontrolleras (`kok-egen.mottagning`).
- **Revisionsmappen:** filen *Leveranser under perioden*, med mätvärden, svar, vad som gjordes och vad
  anmärkningarna blev.

## Så är den byggd

- `src/modules/deliveries/`: `content.ts` (vad ett paket kan fylla modulen med), `defaults.ts` (modulens
  eget innehåll), `rules.ts` (vad som skickas in, anmärkningen och texten i ärendet), `write.ts`
  (sparar, och lämnar anmärkningen till den modul som tar emot), `store.ts`, `hooks.tsx`,
  `delivery-form.tsx` (samma formulär i appen och bakom QR-koden) och `offline-queue.ts`.
- Sidor: `/deliveries`, `/deliveries/new`, `/deliveries/<id>`, `/deliveries/print`, och utan inloggning
  `/d/<kod>` som skickar till `/api/delivery`.
- Tabeller: `Delivery` (mätvärdena och svaren sparas med namnen och gränserna som gällde, så att en
  gammal leverans går att läsa även när innehållet har ändrats) och `DeliveryPlace` (platserna som är
  valda). Leverantören sparas som modulens nyckel och radens id, utan koppling i databasen.
- Bristen som lämnas över (`Issue`, docs/moduler.md) kan nu säga vad den gäller i en tredje modul
  (`subject`): så får ärendet sin leverantör.
- Talen (`src/core/numbers.ts`) och det som läses ur mobilens kö (`src/core/offline-input.ts`) flyttades
  från loggarna till grunden, så att båda modulerna använder samma.

## Demon

Verkstaden har sex leveranser de senaste veckorna, mottagna i Lagret, där leveranser tas emot via
QR-koden. En har en anmärkning: plåten med fel mått, som pekar på avvikelsen om Stålgrossisten som redan
finns i demon. Inga nya ärenden eller åtgärder läggs in.

## Tester

`src/modules/deliveries/__tests__/rules.test.ts` (innehållet, det som skickas in, gränserna, anmärkningen
och texten i ärendet, förslagen), `src/core/__tests__/deliveries.db.test.ts` (ärendet om leverantören,
åtgärden när Avvikelser är av, kön, platserna, skyddet, underlaget, guiden, revisionsmappen,
ändringsloggen, spärren och demon) och `e2e/deliveries.spec.ts` (hela vägen via QR-koden och i appen, utan
täckning, leverantörens sida, utskriften, och att en avstängd modul inte syns).

## Inte med än

- **Bilder** på en skadad leverans.
- **Olika gränser för olika kylvaror** (fisk, köttfärs). Hjälptexten säger att förpackningens temperatur
  gäller.
