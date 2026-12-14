# Beslut

Nyaste överst.

## December 2026 – start

Bakgrunden: en genomgång av AeroClean, förskoleappen, kök-appen, qms-appen, avvikelse-appen och ett
förslag från Gemini om ett modulärt kvalitetssystem för små företag.

- **En app i stället för en kopia per bransch.** Kök-appen och qms-appen är kopior av förskoleappen,
  och varje förbättring måste göras på flera ställen. Här är bransch och storlek inställningar.
  Avvikelse-appen tog redan samma beslut i liten skala (*bransch är en inställning, inte en egen app*).
- **Eget repo** (`qms-plattform`, arbetsnamn). Filer kopieras från de andra apparna och anpassas.
  Repona länkas inte ihop.
- **AeroClean rörs inte.** Det är Sodexos system, med driftdelar (flyg, tvätt, rekrytering) som inte
  hör hemma i ett kvalitetssystem för små företag. Därifrån kommer bara idéer: moduler som slås på och
  av, en mapp per modul, behörighet per roll och att varje krav i en revision visar sitt underlag.
- **De gamla apparna lever kvar** tills deras paket finns här. Inget ändras i dem för den här appens
  skull. Flytt av kunders uppgifter blir ett eget steg med ett eget beslut.
- **Tre lager:** grunden, byggklossarna, och moduler med branschpaket (docs/moduler.md).
- **Förskoleappen är grunden** för koden, eftersom den har kommit längst: flera enheter, fyra roller,
  guiden, påminnelser och e-post. **Ändringsloggen och dokumentregistret kommer från qms-appen.**
- **Geminis databas och prototyp används inte.** De börjar från noll, och apparnas egna lösningar är
  redan testade. Från Gemini kommer i stället: pris per företag, att avstängda moduler döljs helt, att
  moduler kopplar till varandra när båda är på, revisorns läslänk, revisionsmappen, kundreklamation som
  egen ingång, och modulerna leverantörer, utrustning och ledningens genomgång.
- **Handlingsplanen och *Gör det här först* i stället för en inkorg per person.** Det är apparnas eget
  sätt och passar små företag, där en eller två personer sköter systemet.
- **Företag och enheter.** Varje rad med företagets data hör till en enhet, och spärren håller isär
  enheterna, som i förskoleappen. Ett litet företag har en enhet och märker inget.
- **Moduler slås på per företag** till att börja med. Om olika enheter ska kunna ha olika moduler
  bestäms i steg 12.
- **En modul kräver bara grunden.** Kopplingar mellan moduler visas bara när båda är på. Det som en
  avstängd modul skulle ha tagit emot blir en vanlig åtgärd.
- **Avstängda moduler syns inte,** varken som grå knappar eller lås. Det sparade ligger kvar.
- **Branschens innehåll ligger i paket,** inte i koden. Ingen kod i en modul frågar vilken bransch det är.
- **Ändringsloggen finns från första steget** och på alla tabeller, så att den aldrig behöver läggas
  till i efterhand.
- **Svenska och engelska från början,** valt per företag. Den första tänkta kunden har hela sitt system
  på engelska.
- **Fyra roller i grunden:** Ansvarig, Personal, Skyddsombud och Läsare. Läsaren ersätter qms-appens
  *Read only* och blir senare revisorns läslänk. Behörighet per roll och modul kommer i steg 12.
- **Utseendet är Linje,** designsystemet som gjordes för qms-appen. En kund kan ha egen logotyp och
  egen färg i toppen.
- **Byggordningen** börjar med det minsta som en kund kan använda (dokumenten), sedan avvikelser och
  kontroller, och sist branschpaketen. Se docs/plan.md.
- **Inte i första omgången:** kopplingar till Slack, Teams och andra system, betalning i appen, en egen
  ordbehandlare och delarna om sälj och partner i Geminis förslag (de hör hemma på hemsidan).
- **Priset är inte bestämt.** Förslaget är pris per företag i storleksband där alla anställda ingår.

Öppna frågor står sist i docs/plan.md.
