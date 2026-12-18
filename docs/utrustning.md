# Utrustning och kalibrering

Modulen **Utrustning och kalibrering** (`equipment`) är registret över mätverktyg, maskiner och fordon,
med det som ska göras regelbundet: kalibrering, service och besiktning. Det som har gått ut kan **spärra**
utrustningen, och spärren syns både i appen och via platsens QR-kod. Modulen är ny, och bygger på
byggklossen Register med datum (docs/kompetens.md).

Modulen är **inte med från början** i paketet Allmänt företag. Den slås på under Inställningar, Moduler,
och kommer med i paketet för verkstad.

## Registret

Sidan `/equipment` visar utrustningen som används, med läget för var och en.

- En utrustning har ett **namn** (krävs) och, om man vill: **märkningen** som står på den (till exempel
  *M-014*), **platsen** den står på, **vem som ansvarar**, **tillverkare, modell och serienummer** och en
  anteckning.
- Samma namn kan finnas flera gånger med olika märkning (två skjutmått), men inte med samma.
- **Platsen** är en av företagets platser (docs/platser.md). Platsens QR-kod visar då om utrustningen
  får användas.
- **Den ansvariga** är en av appens användare. Påminnelserna går dit.
- En utrustning tas aldrig bort. Den som **inte används längre** göms ur listan och från QR-sidan, ger
  inga påminnelser och går inte att välja på en avvikelse. Det som är sparat ligger kvar.

Bara den ansvariga för appen lägger in och ändrar utrustning.

## Det som görs regelbundet

På utrustningens sida (`/equipment/<id>`). Varje utrustning kan ha flera saker som återkommer:

- **Vad** (krävs), till exempel Kalibrering, Service eller Besiktning. De tre finns som förslag.
- **Hur ofta** (krävs): ett antal, räknat i **dagar, veckor eller månader** (högst 365 dagar, 104 veckor
  eller 120 månader). En mellanliggande kontroll i ett labb görs till exempel var tionde dag. Appen föreslår
  inget intervall: det står i tillverkarens anvisningar, i reglerna för utrustningen eller i företagets eget
  beslut.
- **Spärrar:** får utrustningen inte användas när det här har gått ut? Förslagen Kalibrering och
  Besiktning är märkta så från början, Service inte. Det går att ändra.
- **När det gjordes senast**, om det har gjorts. Nästa gång räknas därifrån.

Ändras intervallet gäller det från nästa tillfälle. Det som redan är gjort behåller sitt datum. Något
som **inte gäller längre** göms, och går att ta fram igen. Bara den ansvariga ändrar vad som ska göras.

## Läget

| Läge | När |
| --- | --- |
| **I ordning** | Nästa gång ligger längre fram än varningstiden. |
| **Snart dags** | Nästa gång ligger inom enhetens varningstid (30 dagar från början), men högst halva intervallet i förväg: en kontroll var tionde dag står som Snart dags de sista fem dagarna, inte alltid. |
| **Har gått ut** | Dagen har passerat. Sista dagen räknas som i tid. |
| **Underkänd** | Senaste gången blev underkänd. Gäller tills det är gjort om och godkänt. |
| **Inte gjord** | Det har aldrig registrerats. |

## Registrera att det är gjort

Ett tillfälle är **en rad som aldrig ändras**. Alla som kan skriva får registrera.

- **När** (inte i framtiden) och **hur det gick**: Godkänd eller Underkänd.
- En anteckning (vem som gjorde det, protokollets nummer) och **var protokollet finns**.
- **Protokollet eller intyget som fil** (till exempel kalibreringsrapporten som PDF), om företaget har slagit
  på uppladdning. Se *Filer* nedan.
- **Nästa gång** räknas ut från intervallet. Står det ett annat datum på protokollet skrivs det in.
- **Underkänd** behöver en anteckning om vad som var fel, och kan få **en åtgärd** i handlingsplanen (den
  som registrerar blir ansvarig, med 30 dagar på sig). Formuläret påminner om att tänka efter om det som
  har mätts eller gjorts med utrustningen sedan förra gången behöver kontrolleras.
- Ett tillfälle som lagts in fel kan tas bort av den ansvariga, tillsammans med sin åtgärd om den inte
  är klar. Det står kvar i ändringsloggen.

## Filer

Från början står bara var protokollet finns hos företaget. Har företaget **slagit på uppladdning av filer**
(samma val som för dokumenten, docs/dokument.md) kan protokollet eller intyget bifogas som fil.

- Den ansvariga slår på det på utrustningens sida (eller under Dokument, Inställningar). Valet gäller hela
  företaget, och stängs av under Dokument. I demon går det inte.
- **En fil per tillfälle**, högst 25 MB: PDF, Office-dokument, textfil eller bild. Filen väljs när tillfället
  registreras, eller bifogas i efterhand under *Gjort tidigare*. Alla som kan skriva får bifoga.
- Filen kontrolleras på servern: sorten, storleken, att den ligger under enhetens egen mapp för just det
  tillfället, och att innehållet är det filen heter (docs/sakerhet.md). En fil som inte stämmer tas bort.
- Filen hämtas alltid genom appen (`/equipment/file/<id>`), som en nedladdning, av den som är inloggad och
  ser Utrustning på samma enhet. Var filen ligger i lagringen visas aldrig.
- Bara den ansvariga tar bort en fil. Tas tillfället bort försvinner filen också ur appen. Filen märks som
  raderad i registret över filer och ligger kvar i lagret tills den rensas där (docs/fillagring.md). Båda står
  kvar i ändringsloggen.
- Koden: `src/modules/equipment/files.ts`, tabellen `EquipmentFile`, och adresserna
  `/api/equipment/upload` (drift) och `/api/equipment/upload-local` (lokalt och i testerna).

## Översikten

Överst i registret står **Läget just nu**: sex rutor med antalet saker som är *Försenat*, ska göras *I dag*,
*I morgon*, *Inom 7 dagar* och *Inom 30 dagar*, och det som är *I ordning*. Varje sak som görs regelbundet
räknas en gång, i den första ruta den passar i, så att rutorna går att lägga ihop. Försenat är det som har
gått ut, blivit underkänt, eller spärrar och aldrig är gjort.

Under rutorna står **Att göra de närmaste 30 dagarna**: det försenade först, sedan i datumordning, med en
länk till utrustningen (`dueCounts` i `rules.ts`).

## Spärren

En utrustning är **spärrad** när något som är märkt *Spärrar* inte är i ordning: det har gått ut, blev
underkänt eller har aldrig gjorts. En ny kalibrering utan datum spärrar alltså direkt: ett mätverktyg
som ingen vet när det kalibrerades ska inte användas.

Spärren hävs av sig själv när ett godkänt tillfälle registreras.

| Var | Vad som syns |
| --- | --- |
| Utrustningens sida | En röd ruta överst: *Spärrad. Får inte användas.*, med vad som inte är i ordning. |
| Listan | Plattan *Spärrad* vid namnet. |
| Gör det här först | *… är spärrad*, märkt *Brådskar*. |
| **Platsens QR-kod** | Sidan `/u/<kod>` visar utrustningen på platsen, med *Får användas* eller *Spärrad. Får inte användas.* och varför. Utan inloggning. |

**QR-sidan** är till för den som står vid maskinen. Den visar bara läget för utrustningen på just den
platsen. Inget går att ändra där, och inga namn på personer visas. Platsens QR-kod leder dit med valet
*Se om utrustningen får användas*, som bara finns när det står utrustning på platsen (docs/platser.md).

Appen kan inte hindra någon från att använda en maskin. Spärren är ett besked, till den som ansvarar och
till den som ska använda utrustningen.

## Varför

- **Mätverktyg:** ISO 9001 (7.1.5) kräver att mätutrustning kalibreras eller verifieras med bestämda
  mellanrum, att det går att se om den är godkänd, och att företaget tar ställning till tidigare
  mätningar när ett mätverktyg visar sig vara fel. Standarden säger inte hur ofta: det bestämmer
  företaget, oftast efter tillverkarens anvisningar.
- **Maskiner, fordon och lyftanordningar** har ofta krav på besiktning eller fortlöpande tillsyn i
  Arbetsmiljöverkets föreskrifter. Vilka krav och intervall som gäller beror på utrustningen, och står
  inte i appen: företaget skriver in det som gäller för sin utrustning.

## Avvikelser per utrustning

När **både Utrustning och Avvikelser är på** kan ett ärende gälla en utrustning, på samma sätt som en
leverantör (docs/leverantorer.md, docs/avvikelser.md): fältet finns när ärendet läggs in i appen och går
att ändra i efterhand, utrustningens sida visar ärendena med en knapp för att rapportera ett nytt, och
listan visar antalet det senaste året. Ett ärende gäller en sak: en leverantör eller en utrustning.

## På översikten, i menyn, i Året och i guiden

| Var | Vad |
| --- | --- |
| Gör det här först | Spärrad utrustning, märkt *Brådskar*. Annat som har gått ut eller blivit underkänt syns också, men brådskar inte. Högst en rad av varje. |
| Menyn | En siffra vid *Utrustning*: antalet saker som inte är i ordning. |
| Året | Nästa kalibrering, service och besiktning, de trettio som kommer först. |
| Påminnelser | Samma datum, till den som ansvarar för utrustningen (docs/paminnelser.md). |
| Kom igång-guiden | Frågan *Håller ni reda på när mätverktyg, maskiner och fordon ska kalibreras, servas eller besiktas?* ställs bara när modulen är på. Appen besvarar den när det finns något som görs regelbundet och allt är i ordning (`equipment.checked`). |

Något som inte spärrar och aldrig har gjorts visas som *Inte gjord*, men larmar inte.

## Innehållet

Förslagen på vad som görs regelbundet är **modulens eget innehåll** (`src/modules/equipment/defaults.ts`).
Ett branschpaket kan byta ut det (`content.equipment`): ett kök har rengöring av kylaggregat och
kontroll av termometrar. Nycklarna byts aldrig när de är i bruk.

## Läsa in historik från Excel

Sidan `/equipment/import` (länken *Läs in historik från Excel* i registret, bara den ansvariga) läser in det som
redan är gjort, till exempel från ett tidigare system. Den fungerar som inläsningen av dokument (docs/excel.md):
filen visas först, och inget sparas förrän den ansvariga trycker på *Läs in*.

- **En rad för varje tillfälle.** Samma utrustning står på flera rader, en för varje gång.
- **Måste finnas:** *Utrustning* och *Dag*. **Frivilligt:** *Märkning*, *Tillverkare*, *Modell*, *Serienummer*,
  *Vad*, *Hur ofta*, *Resultat*, *Nästa gång*, *Utförd av*, *Anteckning* och *Protokoll*. Rubrikerna känns igen
  på svenska och engelska, också vanliga namn från andra system (*Equipment*, *Gage ID*, *Calibration Date*,
  *Next Due*, *Technician*). Okända kolumner hoppas över, och det står vilka.
- **Det som saknas fylls i:** står det inte vad som gjordes blir det Kalibrering, tomt resultat räknas som
  godkänt, och saknas *Hur ofta* räknas det ut från *Dag* och *Nästa gång* (i hela månader när det stämmer på
  dagen, annars i dagar), annars tolv månader.
- **Datum** läses som ett vanligt datum i Excel, som `2026-10-14` eller med månadens namn (`14/Oct/2026`,
  `14 okt 2026`). Ett datum med bara siffror i annan ordning (`03/04/2026`) läses inte: det kan betyda två
  olika dagar.
- **Utrustning som inte finns läggs upp,** och det som görs regelbundet med den. Utrustning känns igen på namn
  och märkning. Intervallet för något nytt kommer från det senaste tillfället i filen. **Det som läggs upp
  spärrar inte:** det väljer den ansvariga efteråt, så att en inläsning aldrig spärrar något av sig själv.
- **Tillfällen som redan finns** (samma utrustning, samma sak, samma dag) hoppas över. Samma fil kan därför
  läsas in igen, till exempel efter att en rad med fel har rättats.
- **Vem som gjorde det:** står det i filen (*Utförd av*) sparas det namnet. Annars den som läser in.
- En rad med fel läses inte in, men de andra gör det, och felet säger vad som är fel på vilken rad.
- Högst 1 000 rader och 2 MB per fil. Bara `.xlsx`. Allt läses in i en och samma ändring: antingen kommer allt
  in eller inget.
- Filerna (rapporterna som PDF) kommer inte med i inläsningen: de bifogas för hand på de tillfällen där de
  behövs.
- Koden: `src/modules/equipment/import.ts` (reglerna), `import-store.ts` (mot databasen) och sidorna under
  `src/app/(app)/(equipment)/equipment/import/`. Mallen hämtas på `/equipment/import/template`.

## Önskemålen från ett labb (december 2026)

En kund inom cellanalys beskrev vad de behöver: ett register över instrument, flera återkommande aktiviteter
per instrument med olika intervall, dokumentation av varje utfört tillfälle med vem, resultat och en bifogad
rapport, hela historiken sparad, och en översikt över vad som ska göras. Det mesta fanns. Det här lades till:
tillverkare, modell och serienummer; intervall i dagar och veckor; protokollet som fil; och översikten med
siffror, och sedan inläsningen av historiken från Excel. **Inte gjort än:** att välja en annan person än den
som registrerar som den som utförde, när ett tillfälle registreras i appen (i en inläst fil går det).

## Demon

Fem utrustningar: tre mätverktyg med kalibrering, en truck med besiktning och service, och en bandsåg
med service. Inget är spärrat och inget datum har passerat, men en kalibrering ska göras snart. Trucken
står på Lagret, så platsens QR-kod visar att den får användas. En av demons avvikelser gäller bandsågen.

## Tester

`src/modules/equipment/__tests__/rules.test.ts` (innehållet, indata, läget, spärren, ändringsloggens
meningar), `src/core/__tests__/equipment.db.test.ts` (registret, det som görs regelbundet, underkännande,
krokarna, platsens länk, kopplingen till avvikelserna och spärren mellan enheter) och
`src/modules/equipment/__tests__/import.test.ts` (inläsningens regler) och `e2e/equipment.spec.ts` (hela vägen i ett eget företag med QR-sidan i en egen webbläsare, modulen av och
på, demon och rollerna).
