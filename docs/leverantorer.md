# Leverantörer

Modulen **Leverantörer** (`suppliers`) är registret över de företaget köper av: vilka de är, deras intyg
och avtal med slutdatum, och en enkel bedömning en gång om året av de viktigaste. Registret är hämtat
från kök-appen. Intygen bygger på byggklossen Register med datum (docs/kompetens.md).

Modulen är **inte med från början** i paketet Allmänt företag. Den slås på under Inställningar, Moduler,
och kommer med i paketen för verkstad och kök.

## Registret

Sidan `/suppliers` visar leverantörerna som används, med läget för var och en.

- En leverantör har **namn** (krävs, och kan inte finnas två gånger på samma enhet), och om man vill:
  vad som köps, kontaktperson, telefon, e-post och en anteckning.
- **Viktig för kvaliteten:** en viktig leverantör ska bedömas en gång om året, och appen säger till när
  det är dags. De övriga går att bedöma, men har inget datum att hålla.
- **Vem hos er har kontakten:** en av appens användare. Påminnelserna går dit.
- En leverantör tas aldrig bort. Den som **inte används längre** göms ur listan, ger inga påminnelser
  och går inte att välja på en avvikelse. Det som är sparat ligger kvar.

Bara den ansvariga lägger in och ändrar leverantörer.

## Intyg och avtal

På leverantörens sida (`/suppliers/<id>`). **Filerna ligger kvar hos företaget.** Registret säger vad
som finns, var det finns (en mapp eller en länk) och hur länge det gäller.

- **Vad** det är (krävs), **gäller till** (tomt = tills vidare) och **var det finns**.
- Läget visas med ord: *Gäller*, *Går ut snart* (inom enhetens varningstid) eller *Har gått ut*.
- När ett intyg **förnyas** ändras datumet på samma rad. Det gamla datumet står kvar i ändringsloggen.
- Fyra förslag fyller i namnet: Avtal, ISO 9001-certifikat, ISO 14001-certifikat och Ansvarsförsäkring.
  Slutdatumet står på intyget, och skrivs in för hand.

Alla som kan skriva lägger in och förnyar intyg. Bara den ansvariga tar bort dem.

## Bedömningen

En bedömning är **en rad som aldrig ändras**. När läget har ändrats görs en ny.

- **När** (inte i framtiden).
- **Fem punkter att bocka av** när de fungerar: rätt vara med rätt kvalitet, i tid, svarar och rättar
  till, pris och villkor som avtalat, och aktuella intyg och avtal. Det som inte är bockat visas som
  *Fungerar inte*.
- **Vad bedömningen blir:** *Godkänd*, *Godkänd med anmärkning* eller *Inte godkänd*. En anmärkning och
  ett underkännande behöver en kommentar, så att det går att se varför.
- **En åtgärd** till handlingsplanen, om man skriver en. Den som bedömer blir ansvarig, med 30 dagar på sig.
- Finns modulen Avvikelser visar formuläret **hur många avvikelser** leverantören har haft det senaste året.

**En gång om året** gäller de viktiga leverantörerna: nästa bedömning ska göras senast tolv månader efter
den förra. Intervallet är appens val. ISO 9001 (8.4.1) kräver att företaget bestämmer hur leverantörer
väljs, följs upp och bedöms på nytt, och att det går att visa; hur ofta bestämmer företaget själv.

Alla som kan skriva får göra en bedömning.

## Avvikelser per leverantör

När **både Leverantörer och Avvikelser är på** kan ett ärende gälla en leverantör (docs/avvikelser.md):

- Fältet *Leverantör* finns när en avvikelse eller kundreklamation läggs in i appen, och går att ändra på
  ärendets sida (till exempel för en rapport som kom in via en QR-kod).
- Leverantörens sida visar ärendena, med en knapp för att rapportera ett nytt om just den leverantören.
- Listan visar **antalet det senaste året** och hur många som är öppna.

Är någon av modulerna avstängd finns varken fältet eller listan. Det som är sparat ligger kvar.

Kopplingen går genom två krokar (docs/moduler.md), så att modulerna inte känner till varandra:
`subjects` (leverantörerna säger vad ett ärende kan gälla) och `linked` (avvikelserna svarar vilka ärenden
som gäller leverantörer). Utrustningen i steg 8c använder samma krokar.

## Leveranser per leverantör

När **både Leverantörer och Leveranser är på** (docs/leveranser.md) föreslås leverantörerna när en leverans
tas emot, och leveranserna räknas per leverantör: listan och bedömningens formulär visar hur många som kom
det senaste året och hur många av dem som hade en anmärkning, och leverantörens sida visar leveranserna.
En leverans med anmärkning blir dessutom en avvikelse om leverantören. Samma krokar som ovan.

## På översikten, i menyn, i Året och i guiden

| Var | Vad |
| --- | --- |
| Gör det här först | Intyg som **har gått ut**, och viktiga leverantörer som **skulle ha bedömts**. Högst en rad av varje. De är inte märkta *Brådskar*. |
| Menyn | En siffra vid *Leverantörer*: antalet intyg som har gått ut och bedömningar som är försenade. |
| Året | Intyg med slutdatum och nästa bedömning, de trettio som kommer först. |
| Påminnelser | Samma datum, till den som har kontakten med leverantören (docs/paminnelser.md). |
| Kom igång-guiden | Frågan *Bedömer ni era viktigaste leverantörer regelbundet?* ställs bara när modulen är på. Appen besvarar den när det finns minst en viktig leverantör och ingen av dem är obedömd eller försenad (`suppliers.reviewed`). |

En viktig leverantör som aldrig har bedömts visas som *Inte bedömd* i listan och räknas i sidans
sammanfattning, men larmar inte på översikten: det är guidens fråga som säger att det ska göras.

## Innehållet

Förslagen på intyg och bedömningens punkter är **modulens eget innehåll**
(`src/modules/suppliers/defaults.ts`). Ett branschpaket kan byta ut det (`content.suppliers`): ett kök
frågar efter spårbarhet och kylkedja. Nycklarna byts aldrig när de är i bruk.

## Demon

Fyra leverantörer: två viktiga som är bedömda (den ena med en anmärkning), och två övriga. Inget har
gått ut och ingen bedömning är försenad, men ett certifikat går ut snart. En av demons avvikelser (plåten
med fel mått) gäller stålleverantören.

## Tester

`src/modules/suppliers/__tests__/rules.test.ts` (innehållet, indata, bedömningens läge, räkningen av
avvikelser, ändringsloggens meningar), `src/core/__tests__/suppliers.db.test.ts` (registret, intygen,
bedömningarna, krokarna, kopplingen till avvikelserna och spärren) och `e2e/suppliers.spec.ts` (hela vägen
i ett eget företag, modulerna av och på, demon och rollerna).
