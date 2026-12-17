# Kom igång-guiden

Guiden visar var företaget står. Den ansvariga svarar **Ja**, **Nej** eller **Vet inte** på korta frågor.
Ett Nej eller Vet inte blir en åtgärd i handlingsplanen. Hämtad från förskoleappen och kök-appen.

Frågorna kommer från företagets **branschpaket** (docs/moduler.md). Guiden hör till grunden: den finns i
menyn (*Kom igång*) för alla företag vars paket har frågor.

## Så fungerar det

- **Områden.** Frågorna är delade i områden. Guiden visar läget per område: *Inte påbörjat*, *Påbörjat*
  (något kvar att svara på), och när allt är besvarat *På plats*, *Lite kvar* (minst hälften på plats)
  eller *Jobba med*.
- **Svaret sparas direkt,** per enhet. Det går att ändra när som helst.
- **Nej och Vet inte** ger en åtgärd i handlingsplanen med frågans åtgärd och förklaring, den första
  ansvariga som ansvarig, och ett datum efter hur viktig frågan är: 30, 60 eller 90 dagar. En fråga ger
  högst en öppen åtgärd.
- **Ja** bockar av en öppen åtgärd från guiden, med kommentaren *Besvarat Ja i guiden.*
- **På plats** är en fråga när svaret är Ja, eller när åtgärden är avbockad i handlingsplanen.
- **Åtgärderna från guiden** har källan *Kom igång-guiden* i handlingsplanen. De går att bocka av och
  ändra där, men inte att ta bort.
- **Översikten** visar *Börja med* eller *Fortsätt Kom igång-guiden* bland de tre första sakerna tills
  alla frågor är besvarade. Det som brådskar går ändå före.
- **Åtgärderna följer språket.** Texten sparas när åtgärden skapas, på det språk som gällde då. På
  handlingsplanen och översikten visas den på det språk som är valt nu (`guideActionWords` i
  `src/core/guide.ts`), så länge ingen har skrivit om titeln för hand.
- **Bara den ansvariga svarar.** Övriga ser frågorna och svaren.
- **Svaren står i ändringsloggen,** med frågans text.

## Frågor som appen besvarar själv

En del saker kan appen se, till exempel att det finns dokument i registret. Då är svaret Ja, frågan går
inte att ändra, och den visar vad appen ser (*Besvarad av appen*). Finns en öppen åtgärd från ett
tidigare Nej bockar appen av den, med kommentaren *Appen ser att det är gjort.* Det görs när guiden
öppnas och i morgonens körning, och står i ändringsloggen som gjort av *Guiden*.

| Uppgift | Stämmer när | Vem ser det |
| --- | --- | --- |
| `core.people` | fler än en person har inloggning | grunden |
| `core.places` | det finns en plats med QR-kod | grunden |
| `documents.any` | det finns ett dokument i registret | Dokument och rutiner |
| `year.any` | det finns en aktivitet i Året | Året |
| `checks.any` | det finns en checklista | Kontroller och ronder |
| `risks.done` | riskbedömningen är genomgången det senaste året | Risker |
| `workenv.policy` | arbetsmiljöpolicyn är fastställd | Arbetsmiljö |
| `workenv.tasks` | det finns en uppgiftsfördelning som gäller | Arbetsmiljö |
| `workenv.rep` | skyddsombudet är ifyllt, eller någon i appen har rollen | Arbetsmiljö |
| `workenv.review` | den årliga uppföljningen är gjord det senaste året | Arbetsmiljö |
| `fire.responsibility` | det står vem som ansvarar för brandskyddet | Brandskydd |
| `fire.rules` | reglerna för det som kan orsaka brand är skrivna | Brandskydd |
| `fire.practice` | en utrymningsövning eller utbildning de senaste tre åren | Brandskydd |
| `competence.intro` | minst en som arbetar här har en klar introduktion | Kompetens |
| `competence.qr` | introduktionen via QR-kod är påslagen | Kompetens |
| `excursions.sites` | det finns minst ett utflyktsmål | Utflykter |
| `abuse.plan` | planen mot kränkande behandling är fastställd det senaste året | Kränkande behandling |
| `crisis.adopted` | krisplanen är fastställd eller genomgången det senaste året | Krisplan |
| `suppliers.reviewed` | de viktiga leverantörerna är bedömda det senaste året | Leverantörer |
| `equipment.checked` | allt som görs regelbundet med utrustningen är i ordning | Utrustning |
| `compliance.reviewed` | ledningens genomgång är gjord det senaste året | Revision och tillsyn |
| `logs.any` | det finns en mätpunkt som används | Loggar |
| `deliveries.checked` | minst en leverans är kontrollerad de senaste trettio dagarna | Leveranser |
| `allergens.reviewed` | allergenlistan är kontrollerad de senaste tre månaderna, och menyn har inte ändrats sedan dess | Allergener |

Stämmer uppgiften inte ställs frågan som vanligt. Den som har sina dokument på annat håll kan svara Ja
själv.

## Frågor och moduler

- En fråga kan höra till en modul (`needs`). Är modulen avstängd ställs frågan inte, och den räknas inte.
- En fråga kan ha en länk till stället i appen där det görs, t.ex. *Använd checklistan i appen*. Länken
  visas vid Nej och Vet inte, och bara om modulen den leder till är på.

## Så är det byggt

| Del | Var |
| --- | --- |
| Reglerna: vilka frågor som gäller, läget, datumen, och kontrollen av frågornas form | `src/core/guide.ts` |
| Mot databasen: läsa, spara ett svar, bocka av det appen ser | `src/core/guide-store.ts` |
| Där paketet, modulerna och grunden möts | `src/packs/guide-for.ts` |
| Sidorna | `src/app/(app)/guide/` |
| Frågorna | `src/packs/<paket>/guide.ts`, gemensamma områden i `src/packs/shared/guide.ts` |
| Svaren | tabellen `GuideAnswer`, en rad per enhet och fråga |

En modul säger vad den kan se i `module.ts` (`facts`), och kroken `facts` svarar vad som stämmer just nu.
Grunden känner inte till modulerna eller paketen: sidorna skickar in frågorna och uppgifterna.

**Nycklarna byts aldrig.** En fråga har en fast nyckel (`område.fråga`) som svaret och åtgärden sparas
med. Texten får ändras, nyckeln inte. En fråga som finns i flera paket är samma fråga, med samma nyckel.

## Frågorna i paketet Allmänt företag

37 frågor i sju områden, och två till som bara ställs när modulerna Leverantörer och Utrustning är på (de
är inte med från början i paketet). Frågan om krisplanen ställs bara när modulen Krisplan är på. Texterna i appen (`src/packs/general/guide.ts`) gäller om de skiljer sig från
tabellerna. Lagtexterna anges kort som stöd; texterna i appen ska vara enkla och inte låta som en jurist.

### 1. Ansvar

| Fråga | Åtgärd vid Nej | Källa |
| --- | --- | --- |
| Är det bestämt vem som sköter arbetsmiljöarbetet i vardagen? | Bestäm vem som sköter det | AFS 2023:1, 9 § (uppgiftsfördelning). Arbetsgivaren har alltid kvar ansvaret. |
| Är arbetsmiljöuppgifterna fördelade skriftligt? | Gör en skriftlig fördelning | AFS 2023:1, 9 §: skriftlig vid tio eller fler arbetstagare. |
| Har ni ett skyddsombud, eller vet ni vilket regionalt ni kan vända er till? | Ta reda på vem som är ert skyddsombud | Arbetsmiljölagen 6 kap. 2 §: där minst fem arbetar regelbundet. |
| Är det bestämt vem som ansvarar för brandskyddet, ni eller hyresvärden? | Skriv ner vem som ansvarar för vad | Lagen om skydd mot olyckor 2 kap. 2 §: ägare och nyttjanderättshavare. |
| Är det bestämt vem som ansvarar för kvaliteten? | Bestäm vem som ansvarar | Inget lagkrav. ISO 9001, 5.3. |

### 2. Arbetsmiljön

| Fråga | Åtgärd vid Nej | Källa |
| --- | --- | --- |
| Finns en arbetsmiljöpolicy? | Skriv en arbetsmiljöpolicy | AFS 2023:1: alla ska ha en policy, skriftlig vid tio eller fler. |
| Pratar ni om arbetsmiljön regelbundet? | Stående punkt på personalmötet | AFS 2023:1: arbetstagare och skyddsombud ska kunna medverka. |
| Följer ni upp arbetsmiljöarbetet en gång om året? | Planera en årlig uppföljning | AFS 2023:1: varje år, skriftlig vid tio eller fler. |
| Får nyanställda en introduktion i hur de arbetar säkert? | Gör en introduktion | AFS 2023:1: kunskaper om arbetet och riskerna. |
| Har ni pratat om arbetsbelastning och stress det senaste året? | Ta upp arbetsbelastningen | AFS 2023:2, 2 kap.: organisatorisk och social arbetsmiljö. |
| Finns utrustning för första hjälpen, och vet alla var? | Se över första hjälpen | AFS 2023:2, 4 kap.: beredskap för första hjälpen och krisstöd på varje arbetsställe. |
| Finns en krisplan: vad ni gör vid brand, olycka och hot, och vem ni ringer? | Gå igenom krisplanen och fastställ den | AFS 2023:2, 4 kap.: rutiner för första hjälpen och krisstöd, som personalen känner till. |

### 3. Risker och olyckor

| Fråga | Åtgärd vid Nej | Källa |
| --- | --- | --- |
| Har ni bedömt riskerna det senaste året, och skrivit ner det? | Gör en skriftlig riskbedömning | AFS 2023:1: regelbundet, och alltid skriftligt. Föreskriften säger inte hur ofta; *det senaste året* är appens val. |
| Gör ni en riskbedömning innan ni ändrar något? | Bestäm att det görs inför ändringar | AFS 2023:1: ändringar i verksamheten. |
| Skriver ni ner det som inte åtgärdas direkt? | Lägg in det i handlingsplanen | AFS 2023:1: skriftlig handlingsplan med ansvarig och datum. |
| Vet personalen hur de rapporterar olyckor, tillbud och risker? | Berätta, och sätt upp QR-koden | AFS 2023:1: rutiner för att rapportera. |
| Utreder ni olyckor och allvarliga tillbud? | Bestäm hur de ska utredas | AFS 2023:1, 12 §: arbetsgivaren ska utreda orsakerna. |
| Vet ni när en händelse ska anmälas till Arbetsmiljöverket? | Ta reda på när | Arbetsmiljölagen (av.se): dödsfall, svårare personskada och allvarligt tillbud anmäls utan dröjsmål, helst samma dag. |

### 4. Brandskyddet

| Fråga | Åtgärd vid Nej | Källa |
| --- | --- | --- |
| Finns släckare och varnare eller larm, och vet personalen var? | Kontrollera, och visa personalen | Lagen om skydd mot olyckor 2 kap. 2 §: utrustning för släckning i skälig omfattning. |
| Kontrollerar ni brandskyddet regelbundet? | Börja kontrollera regelbundet | Samma paragraf: *de åtgärder som behövs för att förebygga brand*. |
| Är utrymningsvägarna fria och skyltade, och finns en återsamlingsplats? | Gå igenom dem och bestäm en plats | Samma paragraf. |
| Vet personalen vad de gör om det börjar brinna? | Planera en utbildning eller övning | Samma paragraf. |
| Har ni regler för det som kan orsaka brand? | Skriv regler | Samma paragraf. |

Lagen säger inte hur brandskyddet ska skötas i detalj, eller hur ofta det ska kontrolleras. Frågorna
följer det som brukar kallas systematiskt brandskyddsarbete. Paketets checklista föreslår var tredje
månad, och företaget ändrar det själv.

### 5. Kvalitet och kunder

Inget av det här är lagkrav. Frågorna följer det ISO 9001 frågar efter: avvikelser och korrigerande
åtgärder (10.2), kundens klagomål (9.1.2), mål (6.2) och ledningens genomgång (9.3).

När modulen Leverantörer är på ställs också frågan *Bedömer ni era viktigaste leverantörer regelbundet,
till exempel en gång om året?* (`kvalitet.leverantorer`, ISO 9001 8.4.1). Appen besvarar den själv
(docs/leverantorer.md).

När modulen Utrustning är på ställs frågan *Håller ni reda på när mätverktyg, maskiner och fordon ska
kalibreras, servas eller besiktas?* (`kvalitet.utrustning`, ISO 9001 7.1.5). Appen besvarar den själv
(docs/utrustning.md).

### 6. Dokument och rutiner

Inget lagkrav. ISO 9001, 7.5: dokumenterad information ska vara tillgänglig, granskad och skyddad mot
att gamla versioner används. Området är gemensamt med paketet Bara dokumenten.

### 7. Kom igång med appen

Fyra frågor om det som gör resten lättare: inloggningar, platser, Året och en första checklista. Appen
besvarar alla fyra själv när det är gjort.

## Paketet Bara dokumenten

Sex frågor: området *Dokument och rutiner*, och frågan om inloggningar. Slår företaget på fler moduler
kommer deras frågor i *Kom igång med appen* till.

## Källorna

Kontrollerade mot källan i december 2026:

- **AFS 2023:1** (av.se), Systematiskt arbetsmiljöarbete – grundläggande skyldigheter för dig med
  arbetsgivaransvar: policy, uppgiftsfördelning (9 §) och årlig uppföljning är skriftliga vid tio eller
  fler arbetstagare. Riskbedömningar är alltid skriftliga, och görs också inför ändringar. Åtgärder som
  inte görs omedelbart står i en skriftlig handlingsplan med när och vem. Ohälsa, olycksfall och
  allvarliga tillbud utreds (12 §). Arbetstagarna ska ha tillräckliga kunskaper om arbetet och riskerna.
- **AFS 2023:2** (av.se), Planering och organisering av arbetsmiljöarbete: 2 kap. om organisatorisk och
  social arbetsmiljö (arbetsbelastning) och 4 kap. om första hjälpen och krisstöd.
- **Arbetsmiljölagen 6 kap. 2 §** (riksdagen.se): skyddsombud där minst fem arbetstagare regelbundet
  sysselsätts.
- **Anmälan av allvarliga händelser** (av.se, Anmäl svåra personskador, dödsfall och allvarliga
  tillbud): utan dröjsmål, helst samma dag.
- **Lagen om skydd mot olyckor 2 kap. 2 §** (riksdagen.se): ägare och nyttjanderättshavare ska i skälig
  omfattning hålla utrustning för släckning och vidta de åtgärder som behövs för att förebygga brand.

Inte lagkrav, och därför inte kontrollerade mot en lagtext: frågorna om kvalitet och dokument (de följer
ISO 9001:s rubriker), och punkterna i paketets tre checklistor, som är vanliga punkter hämtade från
förskoleappens och kök-appens kontroller. Standardens text har inte lästs. Avsnittens nummer och rubriker
i 2026 års utgåva är kontrollerade för kravlistan ISO 9001:2026 (docs/revision.md), och avsnitten som
guiden hänvisar till (6.2, 7.1.5, 8.4.1, 9.1.2, 9.3 och 10.2) har samma nummer där.
