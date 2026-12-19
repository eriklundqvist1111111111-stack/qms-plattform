# Kunderna

Hur den som driver tjänsten sköter sina kunder. Vilka kunder som finns, och om de är på eller pausade,
sköts i appen på ägarsidan (`/owner`). Fakturor och betalningar sköts utanför appen, i ett vanligt
bokföringsprogram.

## Kundens läge

Varje företag har ett läge, som ägaren byter på ägarsidan under *Företag → Ändra läge*.

| Läge | Vad kunden kan göra |
| --- | --- |
| **Prov** | Allt. Med en sista dag pausas företaget av sig självt när dagen har gått. |
| **Aktiv** | Allt. Med ett datum får den ansvariga en varning, och företaget pausas när dagen har gått. |
| **Pausad** | Logga in, läsa och hämta ut sina uppgifter. Inget går att lägga till eller ändra. |
| **Avslutad** | Inget. Ingen kommer in. |

Ett nytt företag är aktivt. Demoföretagen är alltid aktiva.

### Pausad

- **Alla är läsare** tills ägaren slår på företaget igen. En rad överst på varje sida förklarar varför.
- **Uppgifterna går att hämta ut.** Den ansvariga når *Hämta ut allt* från raden överst, och revisionsmappen
  (docs/revision.md) om den delen är påslagen.
  Kundens uppgifter är kundens, och mycket av det ska enligt lag gå att visa upp: riskbedömningar,
  olycksrapporter, kontroller.
- **QR-sidorna fungerar som vanligt.** En olycka eller ett tillbud ska gå att rapportera fast en faktura är
  obetald. Det som rapporteras hamnar i listorna, och kan läsas, men inte handläggas förrän företaget är på.
- **Påminnelserna i e-post** går som vanligt.

### Varna före paus

Sätt läget **Aktiv** med ett datum. Den ansvariga ser då en rad överst: *Företagets konto pausas efter
2027-01-31 om inget ändras.* När dagen har gått är företaget pausat, utan att ägaren behöver göra något.
Betalar kunden: ta bort datumet. Sista dagen gäller hela dagen, med en dags marginal åt kundens håll.

### Avslutad

- Den som är inloggad loggas ut, och inloggningen svarar *Företagets konto är avslutat.*
- QR-sidorna, allergenlistan och länkarna för den som åtgärdar finns inte.
- Påminnelserna slutar.
- **Uppgifterna ligger kvar** tills ägaren tar bort företaget (se *Ta bort ett företag*). Hur länge de ska
  sparas efter att en kund har slutat ska stå i avtalet med kunden.

### Ägarens anteckning

Under *Ändra läge* finns ett fält för en egen anteckning, till exempel *faktura 1042 förfallen*. Den visas
bara på ägarsidan.

### Ändringsloggen

Byte av läge står i kundens ändringslogg, i namnet *Ägaren av tjänsten*: *Företagets konto pausades*, med
läget före och efter. Anteckningen ligger i en egen tabell (`OwnerNote`) just för att inte hamna där.

## Avtalet: vilka moduler som ingår

Appen säljs i moduler. **Ägaren bestämmer vad som ingår** för varje kund, och **kundens ansvariga slår av och på**
bland de modulerna. (Bestämt av användaren den 19 december 2026.)

### På ägarsidan

På kundens sida finns rutan **Ingår i avtalet**:

- **Allt ingår** är förvalet, och gäller alla kunder som fanns innan avtalet fanns. Då ingår också moduler som
  byggs senare, och nivån Utökad.
- Annars kryssas modulerna i en och en. *Markera alla* och *Avmarkera alla* gör det snabbt. Vid varje modul står
  om den är påslagen hos kunden just nu.
- **Nivån Utökad** (docs/moduler.md) tilldelas för sig, för de moduler som har den: den kan säljas som tillägg.
- **Tas en modul bort ur avtalet stängs den av hos kunden**, i samma ändring. Nivån Utökad går tillbaka till
  Enkel där den inte längre ingår. Det som är sparat ligger kvar och kommer tillbaka om modulen läggs till igen.
- Läggs en modul till slås den inte på av sig själv: det gör kunden.
- Ändringen står i kundens ändringslogg, i ägarens namn: *Ägaren ändrade vad som ingår i avtalet*.
- Demoföretagen har alltid allt, och går inte att ändra. Priser står inte i appen.

### Hos kunden

- **I arbetet syns bara det som är påslaget:** menyn, översikten och allt annat är som förut.
- **Inställningar → Moduler** (bara ansvariga) visar två delar när inte allt ingår:
  - **Era moduler:** det som ingår, med reglaget för av och på.
  - **Fler moduler:** det som inte ingår, med en kort beskrivning och märkningen *Ingår inte*. Inget reglage.
    Knappen *Fråga om …* skickar en fråga till ägaren.
- En modul som ingår men saknar nivån Utökad visar vad Utökad ger, märkt *Ingår inte*, med samma slags knapp.
- Ingår allt ser sidan ut som förut, utan uppdelning.

### Frågan om en modul

När den ansvariga trycker på *Fråga om …*:

- Frågan sparas (`ModuleRequest`) och syns för ägaren på två ställen: **Översikt → Frågor om fler moduler**, och
  på kundens sida under **Kunden har frågat efter**, med vem som frågade och när.
- Ägaren får också ett mejl, om e-posten är uppsatt och leverantörens adress är ifylld (se nedan). Mejlet säger
  bara vilket företag, vilken modul och vem som frågade.
- En fråga per modul och kund. Knappen försvinner när frågan är ställd.
- Frågan tas bort när modulen läggs till i avtalet, eller när ägaren trycker på *Klar*.
- I demon går det inte att fråga: där ingår allt.

### Så hålls det

- Avtalet sparas på företaget (`Company.included`): tomt betyder att allt ingår. Reglerna är rena funktioner i
  `src/core/plan.ts`.
- `availableModules` (`src/core/modules.ts`) ger bara det som ingår, och `toggled`, `enabledModules` och
  `isModuleOn` bygger på den. En modul som inte ingår går därför inte att slå på, och räknas inte som på, även
  om någon skickar nyckeln själv. Servern kontrollerar också nivån Utökad.
- När avtalet sparas rensas listan över påslagna moduler och nivåer (`setCompanyPlan`), så att det som är sparat
  alltid stämmer med avtalet, också för sidor utan inloggning.

### Inte gjort

- **Färdiga paket för försäljning** (till exempel *Bas* med fem moduler) som går att välja när en kund läggs upp.
  I dag kryssas modulerna i per kund.
- Priser och betalning i appen.

## Hämta ut allt

En zip-fil med allt ett företag har i appen, för en egen kopia eller en flytt till ett annat system. Det är
också kundens rätt enligt artikel 20 i dataskyddsförordningen (dataportabilitet).

**Vem:** den ansvariga, under *Inställningar → Hämta ut allt*, också när företaget är pausat. Filen gäller
enheterna där personen är ansvarig. Ägaren hämtar samma fil för alla enheter från ägarsidan, under företagets
rad, till exempel innan ett företag tas bort.

**Vad som är med,** i en mapp per enhet:

| Mapp | Innehåll |
| --- | --- |
| `Excel` | En fil för varje del av appen, som i revisionsmappen (docs/revision.md) men utan gräns i tid. |
| `Data` | Samma uppgifter som text för datorer (JSON), en fil per tabell i databasen. |
| `Filer` | Uppladdade filer till dokumenten, i en mapp per dokument och version. |
| `Bilder` | Bilderna till avvikelserna, i en mapp per avvikelse. |
| `Ändringslogg` | Loggen som Excel, 5 000 rader per fil. |

I företagets mapp ligger dessutom `Företaget.json` (namn, inställningar, enheter och inloggningarnas
e-postadresser), logotypen, ändringsloggen som den är sparad med fingeravtrycken i kedjan
(`andringslogg N.json`), och `LÄS MIG.txt` som förklarar innehållet.

**Vad som inte är med:** lösenord, nycklar till länkar och koder till tvåstegsinloggningen. Alla fält som
slutar på *hash*, heter *secret* eller innehåller *token* tas bort (`src/core/export-rows.ts`). Filer som
företaget förvarar själva är inte heller med: registret säger var de finns.

- **Det står i ändringsloggen** vem som hämtade: *Hämtade ut alla uppgifter för Förskolan Eken*.
- **Filen skickas medan den byggs,** en fil i taget, så att den får bli hur stor som helst. En körning får
  ta högst fem minuter.
- Filen innehåller allt, även namn på personal. Den ska förvaras lika säkert som pärmarna på kontoret.
- Inte i demon.

I koden: `src/modules/export-all.ts` (innehållet), `src/modules/export-units.ts`, `zipStream` i
`src/core/zip.ts`, sidan `src/app/(app)/settings/export` och `src/app/owner/export`. Fältet
`Unit.lastExportAt` finns för raden i ändringsloggen. Tester: `export-rows.test.ts`, `zip-stream.test.ts`,
`export-all.db.test.ts` och `e2e/export-all.spec.ts`.

**En ny tabell kommer med av sig själv** i `Data`, om den står i `src/core/scoped-models.ts`. Ett nytt
hemligt fält ska heta något som slutar på *hash*, eller *secret*, så att det aldrig följer med.

## Ta bort ett företag

En kund som har slutat har rätt att få sina uppgifter raderade (artikel 17 i dataskyddsförordningen). Ägaren
gör det på ägarsidan, under företagets rad: *Ta bort företaget och alla uppgifter*.

- **Bara ett avslutat företag** går att ta bort, och företagets namn ska skrivas av för att bekräfta.
- **Allt försvinner:** enheter, personer och inloggningar, allt i modulerna, bilder, uppladdade filer i
  fillagringen, ägarens anteckning och ändringsloggen. Det går inte att ångra.
- **Kvar blir en rad** under *Borttagna företag*: namnet, när det lades upp, när det togs bort och hur många
  enheter och personer det hade. Inga uppgifter om personer.
- **Se till att kunden har fått ut sina uppgifter först:** hämta *Hämta ut allt* från företagets rad innan
  du tar bort. Pausa i stället för att avsluta om kunden behöver tid: då kan den ansvariga hämta filen själv.
- Det som finns i Neons historik (docs/sakerhet.md) försvinner när historiken har gått ut.

Ändringsloggen är annars låst i databasen (docs/andringslogg.md). Borttagningen är ett uttalat undantag:
databasen släpper bara igenom den för det företag som appen pekar ut i samma ändring, och appen kontrollerar
först att företaget är avslutat.

I koden: `eraseCompany` i `src/core/company-store.ts`, tabellen `ErasedCompany`, och undantaget i
`prisma/migrations/20261231150000_ta_bort_foretag`. Tester: `erase-company.db.test.ts` och
`e2e/account-end.spec.ts`.

## Byta sitt eget lösenord

Under *Inställningar → Ditt konto → Byt lösenord*. Det gamla lösenordet krävs, och fel gamla lösenord räknas
som ett misslyckat inloggningsförsök. När lösenordet är bytt loggas personen ut på alla andra ställen. Inte i
demon och inte för den som är inne med en läslänk.

## Nytt lösenord

Den som har glömt sitt lösenord får en länk av någon som känner personen, och väljer ett nytt lösenord där.
Länken gäller en gång, i sju dagar. Det är samma sorts länk som inbjudan.

- **Den ansvariga hjälper sin personal:** *Inställningar → Användare → Ny lösenordslänk*. Länken visas på
  skärmen, och den ansvariga skickar den vidare. Det går inte att skapa en länk åt sig själv.
- **Ägaren hjälper den ansvariga:** på ägarsidan, under *Nytt lösenord åt en kund*, med personens e-post.
  Det behövs när företagets enda ansvariga har glömt sitt lösenord.
- **Gamla inloggningar loggas ut** när lösenordet byts, och webbläsare som slapp frågan om kod glöms.
- **Länken tar ingen förbi tvåstegsinloggningen.** Har personen den påslagen återstår koden från mobilen
  efter att lösenordet är valt (docs/sakerhet.md).
- **Ändringsloggen:** *Skapade en lösenordslänk till Kim Kollega*, och sedan att personen valde ett lösenord.
- Den som har länken kan välja lösenordet. Skicka den därför bara till personen själv, och kontrollera först
  att det verkligen är personen som ber om den.
- I ett avslutat företag fungerar inga länkar.

I koden: `createPasswordLink` i `src/core/invitations.ts` (fältet `Invitation.reset`), `passwordLink` i
inställningarna och `passwordLinkByOwner` på ägarsidan. Test: `e2e/password-link.spec.ts`.

### Glömt lösenord? på inloggningssidan

Den som har glömt sitt lösenord kan också be om länken själv: *Glömt lösenord?* på inloggningssidan, sin
e-post, och länken kommer med mejl.

- **Svaret är alltid detsamma,** och kommer direkt: *Om adressen finns hos oss har vi skickat en länk dit.*
  Arbetet görs efter att svaret har gått iväg, så det syns varken på svaret eller på tiden om adressen finns.
- **Länken gäller en timme,** inte sju dagar, och fungerar en gång. Den som inte har valt något lösenord än
  får en vanlig inbjudan.
- **Högst ett mejl per konto och kvart.** Fler försök ger ingen ny länk, så den första gäller kvar.
- **Länken byggs bara från `APP_URL`,** aldrig från adressen i förfrågan: annars kunde någon få mejlets länk
  att peka på en annan sajt. Utan `APP_URL` och e-post (docs/drift.md) skickas inget, och sidan säger då att
  personen ska be sin ansvariga om en länk.
- **Inget skickas** till demon, ett avslutat företag, en avstängd användare eller den som är inne med en läslänk.
- Mejlet har bara länken, företagets namn och hur länge länken gäller. Det står i enhetens logg över
  skickade mejl, utan länken, och länken står inte i ändringsloggen.
- Tvåstegsinloggningen gäller som vanligt efteråt.

I koden: `src/core/password-reset.ts` och `src/app/login/forgot`. Tester:
`src/core/__tests__/password-reset.db.test.ts` och `e2e/public-pages.spec.ts`.

## Leverantörens uppgifter, villkor och integritet

- **Leverantörens uppgifter** fylls i på ägarsidan, under *Uppgifter om leverantören*: namn,
  organisationsnummer, e-post till supporten, telefon och adress. En enda rad, gemensam för alla företag
  (`ProviderInfo`, `src/core/provider.ts`). De går att ändra när som helst, till exempel när företaget har
  fått sitt namn och sin domän.
- **Sidorna Integritet (`/privacy`) och Villkor (`/terms`)** är öppna för alla, utan inloggning. Länkar finns
  på startsidan, inloggningssidan och hjälpsidan. Texterna står i `src/core/legal-text.ts`, på båda språken,
  och är skrivna utifrån vad appen faktiskt gör: vad som sparas, att det ligger i Frankfurt, vilka
  underleverantörer som används (Vercel, Neon, Resend), vilka kakor som finns, och hur man får ut eller
  bort sina uppgifter. **Ändras något av det ändras texten.**
- **Utkast tills ägaren fastställer.** Sidorna är märkta *Utkast* tills rutan *Villkoren och integritetssidan
  är fastställda* är ibockad på ägarsidan. Den går inte att bocka i utan namn och e-post. **En jurist ska ha
  läst texterna först:** de är skrivna av Claude och är inte juridiskt granskade. Pris, ansvar och
  uppsägningstid står inte i villkoren, utan i avtalet med varje kund.
- **Hjälpsidan (`/help`)** finns i menyn för alla som är inloggade: korta svar på det vanligaste
  (`src/core/help-text.ts`), bara om de moduler företaget har på, och den ansvarigas frågor bara för den
  ansvariga. Kontakten är leverantörens e-post och telefon. Inget kontaktformulär.

## Inte med än

- **Betalning i appen** (kort, automatisk paus). Lägena är desamma då, så inget behöver göras om.
- **Att läsa in en export** i appen igen. Exporten är till för en egen kopia och för andra system.
- **Ett kontaktformulär** på hjälpsidan, och ett personuppgiftsbiträdesavtal att ladda ner.

## I koden

`src/core/company-status.ts` (reglerna), `src/core/company-store.ts` (`setCompanyStatus`), `src/core/auth.ts`
(i ett pausat företag är rollen läsare, `paused` och `pausedAdmin`), `src/app/owner` (formuläret) och raderna
överst i `src/app/(app)/layout.tsx`. Fält: `Company.status` och `Company.activeUntil`. Tester:
`src/core/__tests__/company-status.test.ts`, `company-status.db.test.ts` och `e2e/customers.spec.ts`.
