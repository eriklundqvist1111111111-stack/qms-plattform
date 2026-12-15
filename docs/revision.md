# Revision och tillsyn

Modulen **Revision och tillsyn** (`compliance`) är steg 9 i planen. Den lägger **kravlistor** ovanpå
modulerna: en lag eller standard som en lista med krav, där varje krav visar underlaget som redan finns i
appen och läget för det. Idén kommer från förskoleappens Tillsynsklar, och att varje krav visar sitt
underlag från AeroClean.

Steget byggs i delar. Den här delen (9a) är kravlistorna med den första listan. Kvar: ISO 9001 som lista
och val av listor (9b), läslänken till revisorn och revisionsmappen (9c) och ledningens genomgång (9d).

## Så fungerar det

Sidan `/compliance` visar företagets kravlistor, med hur många krav som är i ordning. En lista
(`/compliance/<lista>`) visar kraven i grupper. Varje krav har:

- **Var det står** (till exempel *7 §*) och **vad som krävs**, skrivet med egna ord.
- **Läget**, alltid med ord: *I ordning*, *Se över*, *Brist*, *Gäller inte* eller *Inte bedömt*.
- **Underlag i appen:** det modulerna kan visa för kravet, med läge, en mening och en länk dit.
- **Egen bedömning,** om företaget har gjort en.

| Läge | När |
| --- | --- |
| **I ordning** | Allt underlag är i ordning, eller företaget har bedömt det så. |
| **Se över** | Något underlag behöver ses över (något är försenat), eller en egen bedömning är äldre än ett år. |
| **Brist** | Något underlag saknas, eller företaget har bedömt det så. |
| **Gäller inte** | Företaget har bedömt att kravet inte gäller dem. Räknas inte i summan. |
| **Inte bedömt** | Appen har inget underlag (modulen är av, eller kravet går inte att se i appen), och ingen egen bedömning är gjord. |

Ett krav med flera underlag får det sämsta läget av dem.

## Underlaget från modulerna

En modul säger i `module.ts` vilket underlag den kan visa (`evidence`), och kroken `evidence` svarar med
läget just nu, en mening och var i appen det finns (docs/moduler.md). Kravlistorna pekar på underlaget med
dess nyckel. Modulerna känner inte till kravlistorna, och kravlistorna importerar inga moduler.

**Underlag från en avstängd modul syns inte.** Kravet är då *Inte bedömt* i stället för en brist: företaget
kan ha det på annat sätt, och bedömer det självt.

| Underlag | Modul | Vad det visar |
| --- | --- | --- |
| `workenv.policy`, `workenv.tasks`, `workenv.rep`, `workenv.review` | Arbetsmiljö | Policyn är fastställd, uppgifter är fördelade, skyddsombudet står, och den årliga uppföljningen är gjord det senaste året. |
| `risks.assessment` | Risker | Riskbedömningen är gjord och inte äldre än ett år. Påbörjad eller för gammal: se över. |
| `checks.done` | Kontroller | Det finns kontroller, och ingen är försenad. |
| `reports.handling` | Avvikelser | Ärenden rapporteras och tas om hand. Nya som ingen har tagit: se över. Allvarligt som inte är anmält till Arbetsmiljöverket: brist. |
| `competence.records`, `competence.intro` | Kompetens | Kurser och intyg gäller, och personalen har en klar introduktion. |
| `documents.register` | Dokument | Det finns dokument, och inga granskningar är försenade. |
| `year.activities` | Året | Det som återkommer är inlagt, och inget är försenat. |
| `fire.responsibility`, `fire.rules`, `fire.practice` | Brandskydd | Ansvaret, reglerna, och övning eller utbildning de senaste tre åren. |
| `suppliers.reviewed` | Leverantörer | De viktiga leverantörerna är bedömda det senaste året. |
| `equipment.checked` | Utrustning | Kalibrering, service och besiktning är i ordning, och inget är spärrat. |
| `compliance.plan` | (grunden) | Handlingsplanen: öppna åtgärder, och om någon är försenad. Grunden har inga krokar, så modulen svarar för den. |

Allt underlag finns från början, även det som ingen lista frågar efter än.

## Egen bedömning

Det appen inte kan se bedömer företaget självt, och den som har något på annat sätt (policyn i en pärm)
kan säga det. Bara den ansvariga gör bedömningar.

- Läget: *I ordning*, *Se över*, *Brist* eller *Gäller inte*, och en mening om **var underlaget finns
  eller varför**. Meningen krävs för allt utom *I ordning*.
- **Den egna bedömningen gäller före appens underlag.** Det är företaget som svarar för den, med namn och
  datum. Säger appens underlag något annat står det under bedömningen.
- **Den gäller i ett år.** Sedan visas kravet som *Se över* tills bedömningen görs om. *Gäller inte*
  behöver inte göras om. Ett år är appens val.
- En bedömning är en rad per krav. Görs den om ändras raden, och den förra står i ändringsloggen. Den
  går att ta bort, och då gäller appens underlag igen.

## Till handlingsplanen

Ett krav som är *Brist* eller *Se över* har knappen *Lägg i handlingsplanen*. Den som trycker blir
ansvarig, med 30 dagar på sig, och åtgärden säger vilken lista och var kravet står. Ett krav kan ha en
öppen åtgärd i taget.

Kravlistorna lägger inget i handlingsplanen av sig själva, och larmar inte på översikten eller i menyn.
Guiden och modulerna säger redan vad som ska göras; kravlistan är till för att se läget inför en revision
eller ett besök.

## Utskriften

`/compliance/<lista>/print` är listan som ett dokument: företaget och dagen, källan, summan, och krav för
krav med läge, underlag och egna bedömningar. Det är det en revisor eller inspektör får.

## Listan Systematiskt arbetsmiljöarbete

Modulens första lista (`sam`), som gäller alla med anställda. Tolv krav ur **AFS 2023:1**, Systematiskt
arbetsmiljöarbete – grundläggande skyldigheter för dig med arbetsgivaransvar. Kontrollerad mot
föreskriften på av.se i december 2026. Kraven är skrivna med egna ord; föreskriftens text gäller.

| Var | Krav | Underlag |
| --- | --- | --- |
| 6 § | Arbetstagarna och skyddsombudet får vara med i arbetsmiljöarbetet. | Arbetsmiljö (skyddsombudet) |
| 7 § | Det finns en arbetsmiljöpolicy. Skriftlig vid tio eller fler. | Arbetsmiljö (policyn) |
| 8 § | Rutiner för arbetsmiljöarbetet: när, hur, vem och vilka som är med. Skriftliga vid tio eller fler. | Året, Dokument |
| 9 § | Uppgifterna är fördelade på personer med befogenheter, resurser och kunskaper. Skriftlig vid tio eller fler. | Arbetsmiljö (uppgiftsfördelningen) |
| 10 § | Alla har kunskaper om arbetet och riskerna, och nya får en introduktion. | Kompetens |
| 10 § | Skriftliga instruktioner för arbeten med allvarliga risker. | Dokument |
| 11 § | Arbetsmiljön undersöks regelbundet. | Kontroller |
| 11 § | Riskerna bedöms skriftligt, med vilka som är allvarliga, också inför ändringar. | Risker |
| 12 § | Ohälsa, olyckor och allvarliga tillbud utreds. | Avvikelser |
| 13 § | Åtgärder görs direkt eller står i en skriftlig handlingsplan med när och vem, och kontrolleras. | Handlingsplanen |
| 14 § | Arbetsmiljöarbetet följs upp varje år. Skriftlig vid tio eller fler. | Arbetsmiljö (årlig uppföljning) |
| 15 § | Företagshälsovård eller annan sakkunnig hjälp anlitas när kunskapen inte räcker. | Inget: bedöms av företaget |

Inte med: 5 § (arbetsmiljöarbetet som en del av den dagliga verksamheten) och 16 § (information till
företagshälsovården), som inte går att visa med ett underlag, och bilaga 1.

Underlaget visar att något finns i appen, inte att det är bra nog. Att det finns kontroller betyder inte
att just skyddsronden görs. Därför heter läget *I ordning* och inte *Uppfyllt*, och företaget kan alltid
göra en egen bedömning.

## Innehållet

Listorna är modulens eget innehåll (`src/modules/compliance/defaults.ts`). Ett branschpaket kan lägga
till egna listor (`content.compliance`), till exempel det kommunen frågar efter i en förskola. En lista i
paketet med samma nyckel ersätter modulens. Nycklarna på listor och krav byts aldrig när de är i bruk:
bedömningarna sparas med dem. Ett test kontrollerar att varje krav bara pekar på underlag som finns.

## Demon

Demon visar läget från det som är gjort i de andra modulerna, och har tre egna bedömningar: företagshälsovården
och medverkan (i ordning), och de skriftliga instruktionerna (se över).

## Tester

`src/modules/compliance/__tests__/rules.test.ts` (listornas form, underlagets nycklar, läget, den egna
bedömningen, ändringsloggens meningar), `src/core/__tests__/compliance.db.test.ts` (underlaget från
modulerna mot databasen, avstängda moduler, egna bedömningar, åtgärden och spärren) och
`e2e/compliance.spec.ts` (hela vägen i ett eget företag, utskriften, modulerna av och på, demon och rollerna).
