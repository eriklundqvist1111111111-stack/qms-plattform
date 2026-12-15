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
  *M-014*), **platsen** den står på, **vem som ansvarar** och en anteckning.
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
- **Hur ofta, i månader** (krävs, 1–120). Appen föreslår inget intervall: det står i tillverkarens
  anvisningar, i reglerna för utrustningen eller i företagets eget beslut.
- **Spärrar:** får utrustningen inte användas när det här har gått ut? Förslagen Kalibrering och
  Besiktning är märkta så från början, Service inte. Det går att ändra.
- **När det gjordes senast**, om det har gjorts. Nästa gång räknas därifrån.

Ändras intervallet gäller det från nästa tillfälle. Det som redan är gjort behåller sitt datum. Något
som **inte gäller längre** göms, och går att ta fram igen. Bara den ansvariga ändrar vad som ska göras.

## Läget

| Läge | När |
| --- | --- |
| **I ordning** | Nästa gång ligger längre fram än varningstiden. |
| **Snart dags** | Nästa gång ligger inom enhetens varningstid (30 dagar från början). |
| **Har gått ut** | Dagen har passerat. Sista dagen räknas som i tid. |
| **Underkänd** | Senaste gången blev underkänd. Gäller tills det är gjort om och godkänt. |
| **Inte gjord** | Det har aldrig registrerats. |

## Registrera att det är gjort

Ett tillfälle är **en rad som aldrig ändras**. Alla som kan skriva får registrera.

- **När** (inte i framtiden) och **hur det gick**: Godkänd eller Underkänd.
- En anteckning (vem som gjorde det, protokollets nummer) och **var protokollet finns**. Filerna ligger
  kvar hos företaget.
- **Nästa gång** räknas ut från intervallet. Står det ett annat datum på protokollet skrivs det in.
- **Underkänd** behöver en anteckning om vad som var fel, och kan få **en åtgärd** i handlingsplanen (den
  som registrerar blir ansvarig, med 30 dagar på sig). Formuläret påminner om att tänka efter om det som
  har mätts eller gjorts med utrustningen sedan förra gången behöver kontrolleras.
- Ett tillfälle som lagts in fel kan tas bort av den ansvariga, tillsammans med sin åtgärd om den inte
  är klar. Det står kvar i ändringsloggen.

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

## Demon

Fem utrustningar: tre mätverktyg med kalibrering, en truck med besiktning och service, och en bandsåg
med service. Inget är spärrat och inget datum har passerat, men en kalibrering ska göras snart. Trucken
står på Lagret, så platsens QR-kod visar att den får användas. En av demons avvikelser gäller bandsågen.

## Tester

`src/modules/equipment/__tests__/rules.test.ts` (innehållet, indata, läget, spärren, ändringsloggens
meningar), `src/core/__tests__/equipment.db.test.ts` (registret, det som görs regelbundet, underkännande,
krokarna, platsens länk, kopplingen till avvikelserna och spärren mellan enheter) och
`e2e/equipment.spec.ts` (hela vägen i ett eget företag med QR-sidan i en egen webbläsare, modulen av och
på, demon och rollerna).
