# Kränkande behandling

Modulen **Kränkande behandling** (`abuse`, i menyn *Kränkningar*) är första delen av steg 11c: händelser där
ett barn kan ha blivit kränkt, det som ska anmälas till huvudmannen och utredas, och årets plan. Den kommer
från förskoleappen, men är omskriven efter skollagen som den lyder från den 1 augusti 2026.

Modulen är med från början i paketet Förskola (docs/forskola.md). Demon är en verkstad och har den inte.

## Reglerna

Skollagen (2010:800) 6 kap., läst hos Skolverket och riksdagen.se i december 2026:

- **10 §:** all personal ska aktivt uppmärksamma och motverka kränkande behandling, och se till att den
  hanteras. Personalen ska **informera rektorn** när ett barn anser sig ha blivit utsatt för *allvarlig
  eller upprepad* kränkande behandling, och **alltid** när det är *någon i personalen* som har kränkt
  barnet. Rektorn ska då **anmäla till huvudmannen**.
- **10 a §:** huvudmannen ska **skyndsamt utreda** det som rektorn har anmält, och om utredningen visar
  att ett barn har blivit kränkt bestämma de åtgärder som skäligen kan krävas för att det inte ska hända
  igen. Huvudmannen kan be rektorn göra utredningen, men ansvarar alltid för den.
- **8 §:** huvudmannen ska se till att det **varje år** görs en plan mot kränkande behandling, och att det
  i nästa års plan står hur årets åtgärder gick. Barnen ska vara med när planen görs, följs upp och ses
  över, efter ålder och mognad (förordning 2006:1083).

**Ändringen den 1 augusti 2026** (proposition 2025/26:196): förut skulle personalen anmäla varje händelse
till rektorn, och allt skulle utredas. Nu gäller det bara det som är allvarligt eller upprepat, eller där
personal är inblandad. Förskoleappen följer de gamla reglerna.

Lagen säger *skyndsamt*, utan dagar. **Tiderna i appen är appens egna förslag:** huvudmannen nästa dag,
utredningen inom en vecka, och uppföljningen två veckor efter utredningen. Sidan säger det.

Trakasserier och sexuella trakasserier regleras i diskrimineringslagen och har en egen utredningsskyldighet.
Modulen har inga särskilda steg för dem.

## Rapporten

- I appen (*Kränkningar → Rapportera en händelse*) eller via platsens QR-kod, utan inloggning
  (`/t/<kod>`, docs/platser.md). Fungerar utan täckning, som de andra rapporterna.
- **Vad har hänt?** Utan barnens namn: spärren mot namn varnar och byter till *barn A* (docs/forskola.md).
- **Två kryss:** *Det är allvarligt, eller har hänt flera gånger* och *Någon i personalen är inblandad*.
  Är något ikryssat ska rektorn anmäla händelsen till huvudmannen.
- Via QR-koden skrivs namnet på den som rapporterar, så att rektorn kan fråga. Mobilen får inte veta
  ärendets nummer.

## Ärendet

| Händelsen | Vad som händer |
| --- | --- |
| Varken allvarlig, upprepad eller med personal inblandad | **Tas om hand i vardagen.** Den ansvariga skriver vad ni gjorde, och ärendet avslutas. Bedömer den ansvariga att det ändå är allvarligt eller upprepat trycker hen *Det här ska utredas*: då räknas tiderna därifrån. |
| Allvarlig eller upprepad, eller personal inblandad | **1. Anmäl till huvudmannen** (dagen fylls i; är man själv huvudman räcker det). **2. Utred och bestäm åtgärder:** vad som har hänt och vilka ni har pratat med, om ett barn har blivit kränkt, och i så fall vad ni gör. **3. Följ upp:** hur det har blivit. Då avslutas ärendet. |

- **Åtgärder till handlingsplanen** kan läggas in från utredningen, en per rad och högst fem. De syns i
  handlingsplanen och i påminnelserna via e-post, så formuläret säger att inget om ett enskilt barn ska
  stå där, och spärren mot namn gäller även det fältet.
- **Utskrift:** ärendets sida går att skriva ut, med rader där barnens namn fylls i med penna. Pappret
  förvaras inlåst på förskolan.
- Ett ärende som lagts in fel kan tas bort. Numret används aldrig igen.

## Vem ser vad

Ärendena handlar om barn, även utan namn.

| | Ansvarig | Skyddsombud och personal | Läsare | Utan inloggning (QR) |
| --- | --- | --- | --- | --- |
| Rapportera en händelse | ja | ja | nej | ja |
| Se ärendena, och göra stegen | ja | nej | nej | nej |
| Se planen | ja | ja | ja | nej |
| Ändra och fastställa planen | ja | nej | nej | nej |

- **Översikten och menyn** visar ärendena bara för den ansvariga.
- **Ändringsloggen** säger vad som gjordes med ett ärende och när, men aldrig vad som stod i det.
- **Revisionsmappen** har ärendena som datum och lägen, utan någon text om vad som har hänt.
- **E-post:** bara planens datum. Ärendena står aldrig i ett mejl.

## Planen

Fem delar med förslag på text, hämtade från förskoleappen: *Så blev förra året*, *Vad har vi sett?*, *Mål
och åtgärder för året*, *Så gör vi när något händer* och *Barnen och vårdnadshavarna*. Den ansvariga ändrar
texterna, markerar varje del som klar och fastställer planen. Den går att skriva ut.

- En ny plan ska vara klar **ett år efter** att den förra fastställdes. Det syns i Året, i påminnelserna
  och på översikten.
- *Öppna planen för nästa år* behåller texterna som en början, men varje del ska gås igenom och markeras
  som klar på nytt.
- Förskoleappen räknade planen per kalenderår, med 15 januari som sista dag. Det står inte i lagen, och
  är därför inte med här.

## Underlag och guiden

- `abuse.plan`: planen är fastställd det senaste året. Besvarar guidens fråga om årets plan, och kravet
  i listan *Inför tillsyn*.
- `abuse.handling`: det som har rapporterats tas om hand i tid. Brist när ett ärende är försenat. Har
  inget rapporterats det senaste året står det som *se över*: det är inget fel, men kravet får bedömas
  för hand.

## Så är den byggd

- `src/modules/abuse/`: `rules.ts` (vad som ska utredas, stegen, tiderna), `write.ts`, `store.ts`,
  `hooks.tsx`, `report-form.tsx` (samma formulär i appen och bakom QR-koden), `defaults.ts` (planens delar).
- Sidor: `/abuse`, `/abuse/new`, `/abuse/<id>`, `/abuse/plan`, `/abuse/plan/print`, och utan inloggning
  `/t/<kod>` som skickar till `/api/abuse`.
- Tabeller: `AbuseCase`, `AbuseCounter` (räkneverket för nummer) och `AbusePlan`.

## Tester

`src/modules/abuse/__tests__/rules.test.ts`, `src/core/__tests__/abuse.db.test.ts` (stegen, åtgärderna,
kön, planen, krokarna, att texterna inte står i loggen eller i revisionsmappen, och spärren) och
`e2e/abuse.spec.ts` (hela vägen via QR-koden och i appen, och att en avstängd modul inte syns).

## Inte med än

- **Fler som hjälper till med utredningen.** Bara den ansvariga ser ärendena. Det kan finnas flera
  ansvariga.
- **Vem som är huvudman,** och att huvudmannen själv får ärendet. I dag fyller rektorn i dagen.
- **Trakasserier enligt diskrimineringslagen** som egen sort.
- **Äldre planer.** Planen är en rad som görs om varje år: skriv ut den fastställda planen och spara den.
