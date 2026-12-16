# Kompetens

Modulen **Kompetens** (`competence`) håller reda på vem som har vilka kurser, intyg och behörigheter,
när de går ut, och introduktionen för den som är ny. Hämtad från kök-appens utbildningar.

Den är den första av tre moduler i steg 8 som bygger på byggklossen **Register med datum**
(`src/core/expiry.ts`): något som gäller till en viss dag. Läget är alltid ett av fyra, och visas alltid
med ord:

| Läge | När |
| --- | --- |
| **Gäller** | Slutdatumet ligger längre fram än varningstiden, eller det gäller tills vidare. |
| **Går ut snart** | Slutdatumet ligger inom enhetens varningstid (30 dagar från början, ändras under Inställningar). |
| **Har gått ut** | Slutdatumet har passerat. Sista dagen räknas som giltig. |
| **Saknas** | Alla ska ha kompetensen, men personen har den inte. |

## Personalen

Sidan `/competence` visar de som arbetar på enheten, med var och ens kompetenser och läge.

- En person har **namn** och, om man vill, en **roll** (till exempel *Svetsare*). Namnet kan inte finnas
  två gånger på samma enhet.
- **Alla behöver inte en inloggning.** Registret är en egen lista, skild från appens användare. Har
  personen en inloggning kan den kopplas till, och då går påminnelserna till hen.
- Den som **har slutat** visas inte i listan och får inga påminnelser. Det som är sparat ligger kvar,
  och personen går att ta fram igen.

Bara den ansvariga lägger in och ändrar personer.

## Kompetenserna

Sidan `/competence/skills` är företagets egen lista över kurser, intyg och behörigheter.

- **Namn**, och **hur många månader den gäller**. Tomt betyder att den gäller tills vidare.
- **Alla i personalen ska ha den:** då visas den som *Saknas* hos den som inte har den.
- En kompetens som inte används längre **stängs av**. Den visas då inte hos personerna, men det som är
  sparat ligger kvar.
- Ändras giltighetstiden gäller den nya tiden det som registreras från och med nu. Det som redan är
  inlagt behåller sitt slutdatum.

Bara den ansvariga lägger in och ändrar kompetenser. Inget läggs in av sig självt: modulen har **sex
förslag** som fyller i namnet och giltighetstiden, och som går att ändra innan de sparas.

| Förslag | Gäller | Källa |
| --- | --- | --- |
| Brandskyddsutbildning (alla ska ha den) | 36 månader | Appens eget val, samma som i modulen Brandskydd. Reglerna säger inget antal år. |
| Första hjälpen och HLR | 12 månader | HLR-rådet rekommenderar att kunskaperna repeteras varje år. |
| Heta arbeten | 60 månader | Certifikatet för heta arbeten gäller i fem år (Brandskyddsföreningen, hetaarbeten.se). |
| Truckförare | Tills vidare | Utbildningen har ingen bestämd giltighetstid. |
| Fallskydd | Tills vidare | Ingen bestämd giltighetstid. Företaget skriver in sin egen. |
| Arbetsmiljöutbildning | Tills vidare | Ingen bestämd giltighetstid. |

## Kurser och intyg

Sidan `/competence/record` registrerar ett tillfälle för **en eller flera personer på en gång** (alla
som gick samma kurs).

- **Vad** det gäller, **när** (inte i framtiden) och **vilka**. En rad sparas per person.
- **Gäller till** räknas ut från kompetensens giltighetstid. Står det ett annat datum på intyget skrivs
  det in i stället.
- En anteckning, till exempel vem som höll kursen eller intygets nummer.
- **Det senaste tillfället gäller.** De äldre ligger kvar under *Tidigare tillfällen* på personens sida.
- Ett tillfälle som lagts in fel kan tas bort av den ansvariga. Det står kvar i ändringsloggen.

Alla som kan skriva får registrera ett tillfälle.

## Introduktionen

På personens sida (`/competence/<id>`) finns introduktionen för den som är ny: **nio punkter** att bocka
av allt eftersom (närmaste chef, riskerna i arbetet, skyddsutrustningen, maskinerna, brand och
utrymning, första hjälpen, hur man rapporterar, policyn och rutinerna, skyddsombudet). När alla är
gjorda sparas dagen, och introduktionen visas som *Klar*. Alla som kan skriva får bocka av.

Bakgrunden är kravet på kunskaper om arbetet och riskerna i AFS 2023:1 (samma källa som guidens fråga
om introduktion, docs/guiden.md). Punkterna är appens förslag på vad en introduktion bör innehålla,
inte en lista ur föreskrifterna.

## Introduktionen via QR-kod (listan för vikarier och nya)

Den som är ny eller vikarie kan gå igenom introduktionens punkter själv första dagen, via platsens QR-kod
(*Jag är ny här*, `/i/<kod>`) och utan inloggning. Hämtat från förskoleappens lista för vikarier och
kök-appens *Första passet*. Det är samma punkter som på personens sida: modulens, och paketets egna.

- **Avstängd från början.** Den ansvariga slår på den under *Introduktion via QR-kod* på sidan Kompetens.
  Först då finns valet på platsernas QR-koder (kroken `placeAvailable`), och sidan.
- Personen bockar av **alla** punkter och skriver sitt namn. Annars sparas inget.
- **Det som sparas:** namnet, dagen, platsen vars kod användes, och punkterna som de stod då. Ingenting
  annat. Sidan visar aldrig vilka som har gått igenom listan.
- Arbetsplatsen ser de tjugo senaste på sidan Kompetens. Den ansvariga kan ta bort en rad som lagts in fel.
- **Raden hamnar inte i personalregistret.** En vikarie som är där en dag ska inte bli en person i
  registret, och den som skannar en kod ska inte kunna ändra någons introduktion där. Den som börjar på
  riktigt läggs in i registret som vanligt.
- Vilka punkter som finns kommer alltid från servern. Mobilen skickar bara vilka som är bockade.
- Högst 20 per enhet och timme tas emot, som skydd om koden har spridits.
- **Guiden:** förskolans fråga om vikarier besvaras av appen när introduktionen via QR-kod är påslagen
  (`competence.qr`).
- **Revisionsmappen:** filen *Introduktioner via QR-koden* (dag, namn, antal punkter, plats) finns när någon
  har gått igenom listan under perioden.
- I koden: `src/modules/competence/intro-qr.ts`, `intro-form.tsx`, sidan `src/app/i/[code]`, adressen
  `/api/intro`, tabellerna `IntroRun` och `CompetenceSetup`. Tester: `intro-qr.test.ts`,
  `src/core/__tests__/intro-qr.db.test.ts` och `e2e/intro-qr.spec.ts`.

## På översikten, i menyn, i Året och i guiden

| Var | Vad |
| --- | --- |
| Gör det här först | Det som **har gått ut**, märkt *Brådskar*: den som saknar ett giltigt intyg ska inte göra arbetet. Är det flera blir det en rad med antalet. |
| Menyn | En siffra vid *Kompetens* när något har gått ut. |
| Året | Det som har ett slutdatum, de trettio som går ut först. |
| Påminnelser | Samma datum. Har personen en inloggning går påminnelsen till hen. Annars räknas det med i raden om hela enheten, som den ansvariga får i veckans sammanfattning (docs/paminnelser.md). |
| Kom igång-guiden | Frågan om introduktion för nyanställda besvaras av appen när minst en som arbetar här har en klar introduktion (`competence.intro`). |

Det som *saknas* eller *går ut snart* syns på modulens sida, men larmar inte på översikten.

## Ändringsloggen

Personer, kompetenser och tillfällen loggas som allt annat. Personens och kompetensens namn sparas
också på varje tillfälle, så att loggen går att läsa (*Registrerade Heta arbeten för Omar Said*).

## Innehållet

Förslagen och introduktionens punkter är **modulens eget innehåll**
(`src/modules/competence/defaults.ts`). Ett branschpaket kan byta ut det (`content.competence`): ett
kök har livsmedelshygien, en förskola har barnsäkerhet. Nycklarna byts aldrig när de är i bruk.

## Demon

Fem personer och fyra kompetenser. Inget har gått ut, ett intyg går ut snart, en person saknar
brandskyddsutbildningen och har en introduktion som är halvvägs.
