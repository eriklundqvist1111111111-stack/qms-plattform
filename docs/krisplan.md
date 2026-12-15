# Krisplan

Modulen **Krisplan** (`crisis`) är steg 11a i planen: vad man gör när något allvarligt händer, steg för
steg, och vem man ringer. Den kommer från förskoleappen och kök-appen, som hade var sin. Här är den en
modul, och rutinerna är innehåll: paketet Kök har sju (docs/kok.md), modulens eget innehåll har tre som
varje arbetsplats behöver, och paketet Förskola får sina i nästa del av steg 11.

Modulen är med från början i paketen Allmänt företag och Kök.

## Så fungerar det

- **Ring 112** står överst, som en knapp.
- **Vad har hänt?** Rutinerna öppnas med ett tryck och visar stegen i ordning. Stegen är förslag tills den
  ansvariga skriver om dem så att de stämmer på platsen (vem som ringer, var man samlas).
- **Telefonlistan:** enhetens egna nummer först, och sedan fyra som alltid står med: 112, polisen
  (114 14), sjukvårdsrådgivningen (1177) och Giftinformationscentralen. Varje nummer rings med ett tryck.
- **Fastställ krisplanen** gör den ansvariga när rutinerna och numren stämmer. Det kräver minst ett eget
  nummer. Sedan ska planen gås igenom med personalen **en gång om året**: den ansvariga trycker
  *Krisplanen är genomgången igen*.
- **Utan täckning:** sidan sparas i mobilen varje gång den öppnas, och går sedan att öppna utan nät.
- **Utskrift** att sätta upp: telefonlistan först, och sedan varje rutin.

## Varför

Arbetsgivaren ska se till att det på varje arbetsställe finns den beredskap och de rutiner för första
hjälpen och krisstöd som behövs, följa upp att rutinerna fungerar, och se till att de som arbetar där känner
till dem (AFS 2023:2, 4 kap., läst hos Arbetsmiljöverket i december 2026). Appen säger inte vad som räcker
på en viss arbetsplats: förslagen är en början som den ansvariga går igenom.

Giftinformationscentralens nummer är kontrollerat mot giftinformation.se (december 2026): 112 när det är
bråttom, och 010-456 67 00 i mindre brådskande fall, dygnet runt. De andra tre numren är de vanliga
nationella numren och är inte kontrollerade på nytt.

## Rutinerna

| Innehåll | Rutiner |
| --- | --- |
| Modulens eget (Allmänt företag) | Det brinner · En allvarlig olycka eller akut sjukdom · Hot eller våld |
| Paketet Kök | Det brinner · En gäst får en allergisk reaktion · Gäster blir sjuka av maten · Hot, våld eller rån · Strömmen går eller kylarna slutar fungera · Vattnet är avstängt eller inte drickbart · En vara återkallas |

- Stegen finns på svenska och engelska. Enhetens egna steg sparas som de skrivs.
- En rutin har en nyckel som betyder samma sak i alla paket (`brand`). En rutin med en annan rubrik får
  en egen nyckel (kökets `hot-ran`), så att ändringsloggen alltid visar rätt rubrik.
- *Tillbaka till förslaget* tar bort enhetens egna steg.
- Paketet säger också vilka som brukar stå i telefonlistan (förslag i formuläret), och vilka nummer som
  inte hör hemma där: i ett kök inga nummer till gäster.

## Utan täckning

Sidan `/crisis` sparas i mobilen av en liten fil (`public/crisis-sw.js`, en *service worker*) som bara
gäller den sidan. Den sparar sidan och det som behövs för att den ska se ut som vanligt.

- Kopian uppdateras varje gång sidan öppnas med täckning.
- Rutinerna och numren fungerar utan skript: de är vanliga utfällbara delar och länkar.
- **Kopian tas bort** på startsidan och inloggningssidan, dit man kommer när man loggar ut eller när
  inloggningen har gått ut (`src/components/clear-offline.tsx`). Grunden tar bort alla kopior vars namn
  börjar på `qms-page-`, utan att känna till modulen.
- Är modulen avstängd visas inte kopian i stället för sidan.

## Vem får göra vad

| | Ansvarig | Skyddsombud och personal | Läsare |
| --- | --- | --- | --- |
| Se krisplanen och utskriften | ja | ja | ja |
| Ändra rutinerna och telefonlistan | ja | nej | nej |
| Fastställa | ja | nej | nej |

## På översikten, i menyn, i Året och i guiden

- **Översikten och menyn:** när planen skulle ha gåtts igenom (mer än ett år sedan). Det brådskar inte.
- **Året och påminnelserna:** nästa genomgång, när modulen Året är på.
- **Guiden** (docs/guiden.md): uppgiften `crisis.adopted` (fastställd det senaste året) besvarar frågan om
  krisplan i Allmänt företag, och kökets fråga om rutin för hot och våld.
- **Underlaget** `crisis.plan` (docs/revision.md): brist när planen inte är fastställd, *se över* när den
  skulle ha gåtts igenom. Ingen kravlista pekar på det än; förskolans lista gör det i nästa del.
- **Revisionsmappen:** filerna *Krisplan* (rutinerna med stegen, och om de är egna eller förslag) och
  *Krisplanens telefonlista*.

## Så är den byggd

- `src/modules/crisis/`: `content.ts` (vad ett paket kan fylla modulen med), `defaults.ts`, `rules.ts`
  (stegen, telefonlistan, läget), `write.ts`, `store.ts`, `hooks.tsx` och `setup.ts` (demon).
- Sidor: `/crisis`, `/crisis/edit` och `/crisis/print`.
- Tabeller: `CrisisPlan` (när planen fastställdes, en rad per enhet), `CrisisRoutine` (enhetens egna steg)
  och `CrisisContact` (telefonlistan).

## Demon

Verkstaden har tre påhittade nummer (ur Post- och telestyrelsens serier för påhittade nummer), en egen
rutin för brand, och en plan som fastställdes för två månader sedan.

## Tester

`src/modules/crisis/__tests__/rules.test.ts` (innehållet, stegen, numren, läget),
`src/core/__tests__/crisis.db.test.ts` (fastställa, den årliga genomgången, krokarna, ändringsloggen,
revisionsmappen, spärren och demon) och `e2e/crisis.spec.ts` (hela vägen, utan täckning, utskriften, att
kopian tas bort vid utloggning, rollerna och att en avstängd modul inte syns).

## Inte med än

- **Egna rutiner** utöver paketets, till exempel för något som bara finns på en arbetsplats.
- **Återsamlingsplatsen** från Brandskydd i rutinen för brand. Den skrivs i dag in i stegen.
- **Listan för vikarier och nya** (förskoleappens *Vikarier* och kök-appens *Första passet*), som visar
  rutinerna utan inloggning. Den kommer i en senare del av steg 11.
- På mobilen ligger menyn ovanför sidan, så *Ring 112* hamnar en bit ner.
