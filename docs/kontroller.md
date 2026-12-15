# Kontroller och ronder

Modulen `checks` (steg 4 i planen). Hämtad från förskoleappen och kök-appen (checklistorna), och byggd
om för platserna, modulerna, språken och utseendet här. Koden: `src/modules/checks`,
`src/app/(app)/(checks)/checks` och `src/app/k/[code]`.

## Vad den gör

Det som ska kontrolleras regelbundet läggs upp som **checklistor**: skyddsronden, veckokontrollen av
truckarna, egenkontrollen. Kontrollen görs i mobilen, punkt för punkt, och ger ett **protokoll**.
En brist följs upp av sig själv.

## Checklistan

Den ansvariga lägger upp checklistorna (`/checks/new`):

| Uppgift | Regel |
| --- | --- |
| Vad ska kontrolleras | Krävs, och unikt i enheten. |
| Punkter | En per rad, högst 60. Tomma rader och dubbletter tas bort. Skrivs så att *OK* betyder att allt är som det ska. |
| Hur ofta | Varje dag, varje vecka, varannan vecka, varje månad, varje kvartal, varje halvår eller varje år. |
| Nästa gång | Ett datum. |
| Ansvarig, plats | Frivilligt. |
| Via QR-kod | Kontrollen går att göra från platsens skylt, utan inloggning. Kräver en plats. |
| Anvisning | Kort om hur kontrollen går till. Visas för den som gör den. |

**Börja från ett förslag.** Har företagets branschpaket färdiga checklistor (docs/moduler.md) visas de
överst på sidan. Ett val fyller i namn, punkter, intervall och anvisning, och allt går att ändra innan
det sparas. Paketet Allmänt företag har tre: *Skyddsrond*, *Kontroll av brandskyddet* och *Kontroll av
första hjälpen*. Ingen checklista läggs in av sig själv.

En checklista som inte används längre **stängs av**. Då påminner den inte och går inte att göra, men
protokollen ligger kvar.

## Göra kontrollen

I appen (`/checks/<id>/run`) eller via platsens QR-kod (`/k/<kod>`, docs/platser.md):

- Varje punkt får **OK**, **Brist** eller **Gäller inte**. Alla punkter ska ha ett svar.
- En brist får en rad om vad som är fel, och en bild om avvikelserna är på.
- Via QR-koden skriver man sitt namn. Ingen inloggning.
- **Nästa gång räknas från dagen då kontrollen gjordes**, som i Året.

**Punkterna kommer från checklistan i databasen, aldrig från det mobilen skickar.** Mobilen skickar bara
svaret för punkt nummer 1, 2, 3 och så vidare.

## En brist följs upp

- Är **Avvikelser och rapporter** på blir bristen ett vanligt ärende där, med bilden, platsen och vem
  som gjorde kontrollen. Texten säger vilken kontroll och vilken punkt det gäller.
- Annars blir bristen en **åtgärd i handlingsplanen**, med kontrollen som källa.

Protokollet visar vad varje brist blev, med en länk dit. Kontrollmodulen känner inte till
avvikelsemodulen: den lämnar bristen till *den påslagna modul som tar emot brister* (kroken
`receiveIssue`, docs/moduler.md). Allt sparas i en och samma ändring: antingen finns både protokollet
och ärendena, eller inget.

## Protokollet

`/checks/runs/<id>`: vilken kontroll, när, av vem och var, varje punkt med sitt svar, anteckningarna,
och vad bristerna blev. Det går att skriva ut. Protokollet **ändras aldrig**, och det har punkterna
som de löd när kontrollen gjordes, även om checklistan ändras senare.

## Via QR-koden

Platsens QR-kod (`/p/<kod>`) visar *Gör en kontroll* **bara när platsen har en kontroll som är upplagd
för QR**. Annars leder koden rakt till rapporten, som förut, så att den som ska rapportera inte får ett
extra val i onödan. Har platsen en enda kontroll öppnas den direkt.

En checklista som inte är upplagd för QR, eller som hör till en annan plats, går inte att nå utan
inloggning, inte heller med rätt adress.

## Varje dag

En kontroll som görs **varje dag**, till exempel att öppna och stänga ett kök, är till för vardagen:

- **Den blir aldrig försenad.** Den som missades i går ska göras i dag: läget är *I dag*. Appen vet inte
  vilka dagar ett företag har stängt, och en missad dag ska inte larma.
- När den är gjord är nästa gång *I morgon*.
- Den står inte i Året, och påminner inte via e-post.
- Varje genomförd kontroll ger ett protokoll, som de andra.

## På översikten, i menyn och i Året

- **Gör det här först:** försenade kontroller, märkta *Brådskar*.
- **Kontroller:** de fem som ska göras först.
- **Siffran vid *Kontroller* i menyn:** antalet försenade.
- **I Året** (när den modulen är på) står kontrollerna under årets egna aktiviteter, så att allt som
  återkommer går att se på ett ställe.

## Vem får göra vad

| | Ansvarig | Personal, skyddsombud | Läsare | Utan inloggning |
| --- | --- | --- | --- | --- |
| Se checklistor och protokoll | ja | ja | ja | nej |
| Göra en kontroll i appen | ja | ja | nej | nej |
| Göra en kontroll via QR-koden | ja | ja | ja | ja, om den är upplagd för QR |
| Lägga upp, ändra och stänga av checklistor | ja | nej | nej | nej |

## Ändringsloggen

Checklistan och protokollet loggas (docs/andringslogg.md). Punkterna ligger på checklistan som en
lista, så en ändring syns som en rad: före och efter. Protokollet ligger i en enda rad med alla svar,
och loggen visar det som *4 OK, 1 brist, 0 gäller inte: Inget läckage (Olja under truck 2)*.

## Demon

Tre checklistor i *Lindqvist Mekaniska*: *Veckokontroll av truckarna* (via QR-koden i lagret, ska göras
om 2 dagar, med ett protokoll), *Skyddsrond i verkstaden* och *Kontroll av lyftredskap*. Ingen är
försenad och ingen brist är inlagd, så att demons översikt och handlingsplan ser likadana ut oavsett
vilka moduler som är på.

## Inte med än

- Kön i mobilen när det saknas täckning: en kontroll kräver nät när den sparas.
- Protokollet som PDF: det skrivs ut från webbläsaren.
- Olika svar per punkt (mätvärden, datum). Loggar med mätvärden kommer i steg 10.

## Tester

`src/modules/checks/__tests__/rules.test.ts` (intervall, punkter, svar och ändringsloggens meningar),
`src/core/__tests__/checks.db.test.ts` (vad en brist blir, spärren och QR-koden) och
`e2e/checks.spec.ts` (kontrollen i appen och via QR, protokollet, checklistorna, rollerna och att
modulen går att stänga av).
