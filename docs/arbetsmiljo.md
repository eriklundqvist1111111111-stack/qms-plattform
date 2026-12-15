# Arbetsmiljö

Modulen **Arbetsmiljö** (`workenv`) samlar det som ska finnas skriftligt i det systematiska
arbetsmiljöarbetet: policyn, vem som gör vad, skyddsombudet och den årliga uppföljningen. Hämtad från
förskoleappen.

Riskbedömningen är en egen modul (docs/risker.md), och handlingsplanen finns i grunden. När både
Arbetsmiljö och Avvikelser är på går det att markera en allvarlig olycka som anmäld till
Arbetsmiljöverket på avvikelsen (docs/avvikelser.md).

## Översikten

Sidan `/workenv` visar de fyra delarna med läget: *Inte gjort*, *Påbörjad*, *Väntar på kvittens*,
*På plats*, *Inom … dagar* eller *Försenad*.

## Arbetsmiljöpolicyn

- **Fem delar med förslag på text:** *Därför har vi en arbetsmiljöpolicy*, *Det här är viktigast för
  oss*, *Ansvar*, *Så arbetar vi* och *Kränkande särbehandling, trakasserier och hot*.
- Varje del har ett förslag som företaget ändrar. Delen markeras som klar.
- **Alla som kan skriva får vara med. Den ansvariga fastställer,** när alla delar är klara.
- En fastställd policy går att läsa men inte ändra. Den ansvariga **öppnar den för ändring**, och då
  räknas den inte som fastställd förrän den fastställs igen.
- **Ses över ett år efter att den fastställdes.** Det syns i Året och på översikten.
- **Utskriften** (`/workenv/policy/print`) är policyn som dokument. Ett utkast skrivs ut som utkast.
- En policy per enhet.

## Uppgiftsfördelningen

- **Vem** som får uppgifterna (en person i appen, eller ett namn), roll, **vem som fördelar**, var de
  gäller och från när.
- **Uppgifter att kryssa i,** och egna med fritext. Minst en krävs.
- **Bekräftelsen krävs:** att personen har de befogenheter, de resurser, de kunskaper och den kompetens
  som behövs.
- **Underskriften:** en person i appen kvitterar själv med *Jag har tagit emot uppgifterna*. Bara den
  som fick uppgifterna kan göra det, och den ser det på översikten tills det är gjort. Någon utanför
  appen skriver under på papper: utskriften har uppgifterna, texten om att uppgifterna kan lämnas
  tillbaka, och rader för båda underskrifterna.
- **Avslutas, tas aldrig bort.** *Gäller inte längre* när uppgifterna lämnas tillbaka eller personen
  slutar. Raden finns kvar.
- Bara den ansvariga lägger till och avslutar.

## Skyddsombudet

Ett eget skyddsombud, ett regionalt eller inget, med namn och kontakt. Har någon i appen rollen
Skyddsombud visas det också. Delen är *På plats* när det finns ett namn, eller när någon har rollen.

## Den årliga uppföljningen

- **Tretton punkter** om hur arbetsmiljöarbetet har fungerat. Varje punkt får *OK*, *Brist* eller
  *Gäller inte*. Alla ska ha ett svar.
- **En brist blir en åtgärd** i handlingsplanen med punktens förslag, den som gjorde uppföljningen som
  ansvarig och 60 dagar på sig. En punkt har högst en öppen åtgärd: är förra årets inte klar pekar
  årets uppföljning på den.
- **Varje uppföljning sparas som en egen rad** med punkterna som de löd då. Den ändras aldrig, och går
  att skriva ut.
- **Görs om ett år efter den senaste.** Det syns i Året och på översikten.
- Sidan visar handlingsplanens siffror det senaste året: klara, öppna och försenade åtgärder.
- Bara den ansvariga gör uppföljningen.

## På översikten, i menyn, i Året och i guiden

| Var | Vad |
| --- | --- |
| Gör det här först | *Kvittera dina arbetsmiljöuppgifter* för den som har fått uppgifter. En försenad uppföljning eller policy, märkt *Brådskar*. Den ansvariga ser vem som inte har kvitterat. |
| Menyn | En siffra vid *Arbetsmiljö* när något är försenat. |
| Året | *Se över arbetsmiljöpolicyn* och *Årlig uppföljning av arbetsmiljöarbetet*, med nästa datum. |
| Påminnelser | Samma två datum, i veckans sammanfattning. |
| Kom igång-guiden | Fyra frågor besvaras av appen: policyn (`workenv.policy`), uppgiftsfördelningen (`workenv.tasks`), skyddsombudet (`workenv.rep`) och den årliga uppföljningen (`workenv.review`). Vid Nej leder frågorna hit. |

## Vem får göra vad

| | Ansvarig | Personal och skyddsombud | Läsare |
| --- | --- | --- | --- |
| Se allt och skriva ut | ja | ja | ja |
| Skriva i policyn | ja | ja | nej |
| Fastställa och öppna policyn | ja | nej | nej |
| Fylla i skyddsombudet | ja | nej | nej |
| Lägga till och avsluta en fördelning | ja | nej | nej |
| Kvittera sina egna uppgifter | ja | ja | nej |
| Göra den årliga uppföljningen | ja | nej | nej |

## Innehållet

Policyns delar, uppgifterna och uppföljningens punkter är **modulens eget innehåll**
(`src/modules/workenv/defaults.ts`), eftersom reglerna om systematiskt arbetsmiljöarbete är desamma för
alla. Ett branschpaket kan byta ut det (`content.workenv`), till exempel med egna ord för en förskola.
Nycklarna byts aldrig när de är i bruk.

## Så är det byggt

| Del | Var |
| --- | --- |
| Reglerna | `src/modules/workenv/rules.ts` |
| Spara | `src/modules/workenv/write.ts` |
| Läsa | `src/modules/workenv/store.ts` |
| Innehållet | `src/modules/workenv/defaults.ts`, formen i `content.ts` |
| Krokarna | `src/modules/workenv/hooks.tsx` |
| Sidorna | `src/app/(app)/(workenv)/workenv/` |

Tabellerna är `WorkPolicy` och `SafetyRep` (en rad per enhet), `TaskAssignment` och `AnnualReview`.
Alla hör till enheten och loggas i ändringsloggen. Loggen visar inte policyns text (den är lång och
står i policyn), men vilka delar som är klara, och när den fastställdes och öppnades.

## Källorna

Kontrollerade mot källan i december 2026:

- **AFS 2023:1** (av.se): det ska finnas en arbetsmiljöpolicy, skriftlig vid tio eller fler
  arbetstagare. Uppgifterna fördelas (9 §) till personer som är tillräckligt många och har de
  befogenheter, de resurser, de kunskaper och den kompetens som behövs, skriftligt vid tio eller fler.
  Arbetsgivaren har alltid kvar ansvaret. Den årliga uppföljningen ska visa om arbetsmiljöarbetet
  bedrivs enligt föreskrifterna och om det fungerar, skriftligt vid tio eller fler.
- **AFS 2023:2** (av.se): 2 kap. om organisatorisk och social arbetsmiljö (arbetsbelastning, kränkande
  särbehandling) och 4 kap. om första hjälpen och krisstöd.
- **Arbetsmiljölagen 6 kap. 2 §** (riksdagen.se): skyddsombud där minst fem arbetstagare regelbundet
  sysselsätts, och regionalt skyddsombud där det saknas.

Appens egna val, som inte står i någon föreskrift: att policyn ses över **varje år**, att en åtgärd
från uppföljningen får **60 dagar**, och att uppgifter **lämnas tillbaka skriftligt** (föreskrifternas
allmänna råd säger att uppgifterna bör beskrivas tydligt; hur de lämnas tillbaka har vi tagit från
förskoleappen). Punkterna i uppföljningen är egna formuleringar av vad föreskrifterna kräver.

## Inte med än

- Underskrift i appen för den som inte har en inloggning (kvittens via länk, som i avvikelse-appen).
- Fler siffror från året i uppföljningen: avvikelser, kontroller och risker, från de andra modulerna.
- Policy som delas mellan flera enheter (steg 12).
- Personalenkäten och arbetsplatsträffen från förskoleappen.

## Tester

`src/modules/workenv/__tests__/rules.test.ts` (innehållet, policyn, fördelningen, uppföljningens svar och
ändringsloggens meningar), `src/core/__tests__/workenv.db.test.ts` (allt mot databasen, guiden och
spärren) och `e2e/workenv.spec.ts` (hela flödet i ett eget företag med två personer, rollerna och att
modulen går att stänga av).
