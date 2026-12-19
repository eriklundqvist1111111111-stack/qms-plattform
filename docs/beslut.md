# Beslut

Nyaste överst.

## December 2026 – avtalet: vilka moduler som ingår

- **Två nivåer** (användarens val): ägaren bestämmer vad som ingår i kundens avtal, och kundens ansvariga slår av
  och på bland de modulerna (docs/kunder.md).
- **I arbetet syns bara det som är påslaget. Under Inställningar → Moduler syns allt,** också det som inte
  ingår, märkt *Ingår inte* (användarens val). Det ändrar den gamla regeln att avstängt aldrig syns: den som
  sköter modulerna ska se vad som finns, och det hjälper försäljningen.
- **Frågan om en modul sparas och mejlas till ägaren.** Den sparas för att ägaren ska se den även när e-posten
  inte är uppsatt.
- **Nivån Utökad tilldelas för sig,** så att den kan säljas som tillägg.
- **Allt ingår är förvalet,** så att inget ändras för kunder som redan finns, och så att en kund som har köpt
  hela systemet får nya moduler utan att ägaren gör något.
- **Väntar:** färdiga paket för försäljning.

## December 2026 – fillagringen, steg 1

Efter byggspecen från användaren (docs/fillagring.md).

- **Lagret ligger bakom en söm** (`StorageProvider`). Vercel Blob är kvar som lager i steg 1: ett byte till
  Cloudflare R2 eller AWS S3 kräver ett konto och nycklar som användaren lägger in, och görs i steg 2.
- **Ett register över filerna** (`StoredFile`) med kontrollsumma, vid sidan av raderna som säger vad filen hör
  till. Det är en tabell att gå igenom vid kontroll, kopiering och återläsning.
- **Filerna hämtas genom appen, inte med signerade adresser.** Avsteg från byggspecen: appens väg är säkrare
  och fanns redan. Gränssnittet har `getSignedUrl` för det lager som behöver det.
- **Appen tar inte bort sparade filer ur lagret,** med ett undantag: när ägaren raderar ett avslutat företag.
  Avsteg från byggspecens "aldrig", eftersom kunden har rätt att bli raderad.
- **Nycklarnas mönster byts inte nu.** De börjar redan med kundens enhet. Ett byte kräver att filerna flyttas.
- **Bilderna till ärenden ligger i lagret** (tillagt efter steg 1). Äldre bilder flyttas av morgonens körning,
  några åt gången, och tas ur databasen först när de har lästs tillbaka ur lagret. Demons bilder och logotypen
  ligger kvar i databasen: demon återställs vid varje bygge, och logotypen är en liten inställning.

## December 2026 – utrustningen efter önskemål från ett labb

- **Byggs ut i modulen som finns,** inte som en ny modul: instrument i ett labb är samma sak som mätverktyg i
  en verkstad (docs/utrustning.md).
- **Intervall i dagar, veckor eller månader.** Fältet i databasen heter fortfarande `months` och är antalet;
  sorten står i `every`. En pushad migrering ändras inte.
- **Snart dags varnar högst halva intervallet i förväg,** så att korta intervall inte alltid står som snart.
- **Protokollet som fil använder samma val som dokumentens filer** (uppladdning av filer, per företag), och
  samma kontroller. En fil per tillfälle.
- **Översikten ligger överst i registret,** inte på en egen sida: rutorna räknar varje sak en gång.
- **Historiken läses in från Excel, en rad per tillfälle** (docs/utrustning.md). Det som läggs upp av
  inläsningen spärrar inte, tillfällen som redan finns hoppas över, och datum med bara siffror i oklar ordning
  läses inte in hellre än att gissas.
- **Väntar:** att välja vem som utförde när ett tillfälle registreras i appen.

## December 2026 – säkerhetschecklistan

- **Filens innehåll avgör, inte namnet.** Dokumentens filer kontrolleras nu på sina första byte, som bilderna
  och Excel-filerna redan gjorde. En fil som inte stämmer tas bort ur lagringen.
- **Glömt lösenord har ett tak för hela appen** (30 mejl i timmen), utöver gränsen per konto. Nås taket går
  ett larm, så att ägaren ser om någon försöker använda appen för att skicka skräp.
- **Kund-isoleringen prövas tabell för tabell av ett eget test,** så att en ny tabell inte kan glömmas.
- **Dependabot föreslår bara små uppdateringar.** Stora versionsbyten görs för sig.
- **Inloggningen rördes inte** i den här genomgången. Det som hittades om lösenordslänkar mellan enheter i
  samma företag står i docs/sakerhet.md och bestäms för sig.
- **Papperskorg i 30 dagar** (användarens val): ärenden, dokument och åtgärder som tas bort ligger kvar i 30
  dagar och kan återställas av en ansvarig. Villkoret ligger i spärren, så att ingen sida kan glömma det
  (docs/papperskorg.md).

## December 2026 – en lättarbetad ägarsida

- **Flikar i stället för en lång sida** (användarens val): Översikt, Kunder, Demo, Drift och Inställningar.
  Det dagliga för sig, och det som sällan rörs under Inställningar.
- **En lägesrad överst** säger om något behöver ägaren: nya anmälningar, larm, kunder som går ut inom 30 dagar
  och morgonkörningen.
- **Kundlistan är kompakt, med sök och val av läge.** Sökningen går också på användarnas e-post, så att en
  kund hittas när någon hör av sig.
- **Allt om en kund ligger på kundens egen sida.** Nytt lösenord och att stänga av tvåstegsinloggningen görs
  vid rätt person, i stället för att skriva in en e-postadress för hand. Åtgärderna på servern är desamma.
- **Flikarna är en del av adressen** (`?tab=`), inte något som bara finns i webbläsaren: då går det att länka
  till en flik, och sidan laddar bara det som visas.

## December 2026 – en informativ startsida

- **Startsidan är en bred hemsida,** med Logga in uppe till höger (användarens önskemål), exempel på vad appen
  gör, delarna, branschpaketen och säkerheten.
- **Bara det som är sant om appen.** Inga påhittade kunder, omdömen, siffror eller priser. De läggs till när
  de finns på riktigt.
- **Delarna och paketen läses ur registren,** så att sidan inte blir gammal när något läggs till.
- **Bilden av översikten är byggd av appens egna delar,** inte en skärmbild: den följer utseendet och språket.
- **Knappen överst heter Anmäl dig till demon,** inte Prova demon: demon är inte öppen, och knappen leder till
  anmälan.

## December 2026 – villkor, integritet, hjälp och glömt lösenord

- **Leverantörens uppgifter fylls i på ägarsidan** (användarens val), inte i Vercel: namnet och domänen är
  inte bestämda än, och ska gå att ändra utan en ny utrullning.
- **Villkoren och integritetssidan är utkast tills ägaren fastställer dem** (användarens val). Claude har
  skrivit dem utifrån vad appen gör, men de är inte juridiskt granskade.
- **Villkoren säger inget om pris, ansvar och uppsägningstid.** Det står i avtalet med varje kund.
- **Hjälpsidan har korta svar och kontaktuppgifter, inget formulär** (användarens val). Ett formulär kräver
  att e-posten är igång på riktigt.
- **Glömt lösenord: samma svar för alla adresser, och arbetet görs efter svaret,** så att det inte går att
  ta reda på vilka adresser som finns, varken på texten eller på tiden.
- **Länken för glömt lösenord gäller en timme** och byggs bara från `APP_URL`. En inbjudan gäller sju dagar som
  förut.
- **Hjälp står i menyn,** bredvid Inställningar, så att den alltid syns.

## December 2026 – rättningar efter testet den 17 december

- **Guidens åtgärder följer språket.** Texten sparas när åtgärden skapas, men visas på det språk som är valt
  nu, så länge ingen har skrivit om titeln för hand. Annars stod de kvar på engelska hos ett företag som hade
  provat engelska.
- **Menyn är hopfälld bakom en knapp på smal skärm,** och fälls ihop igen vid varje sidbyte. Sidans innehåll
  ska synas direkt.
- **Dokument och Året står först bland modulerna i menyn, och Inställningar står alltid kvar längst ner.**
  Bara menyn ändras: modulernas ordning i registret (sidan Moduler, revisionsmappen, översikten) är som förut.
- **Webbläsartesterna på mobil kör med menyn utfälld** (kakan `qms_menu`), eftersom de klickar i menyn på
  nästan varje sida. Menyknappen har ett eget test.
- **Ett fullt fält säger till.** Webbläsaren stoppar tyst vid fältets gräns, också vid inklistring. Nu visas
  en rad om det, för alla fält i appen, i stället för att ändra varje formulär.
- **En åtgärd får inte ett datum mer än trettio dagar bakåt.** Det är oftast fel år. Några veckor bakåt
  går bra: en åtgärd från ett möte kan läggas in i efterhand. En försenad åtgärd får behålla sitt datum när
  något annat ändras. Andra datumfält (signerad, gjord, kalibrerad) ska kunna ligga bakåt i tiden och är som förut.
- **Felet står vid fältet** i utrustningens formulär och på handlingsplanens datum (`FieldError`). Övriga
  formulär har felet vid knappen som förut, och görs om modul för modul.
- **Excel-filer kontrolleras innan de packas upp:** att det är en zip, och att den inte packar upp till mer
  än 40 MB. Bilder kontrollerades redan på innehållet, inte på namnet.

## December 2026 – ändringshantering

- **En egen modul,** inte en utbyggnad av avvikelserna eller riskerna: en ändring är något som planeras, och
  ska bedömas innan den görs.
- **Ändringshantering byggs före Internrevision** (användarens val).
- **En annan ansvarig än den som föreslog godkänner,** med sitt lösenord (användarens val). Samma tänk som
  fyra ögon på dokumenten.
- **Bedömningen har fasta frågor** (användarens val), som branschpaketet kan byta ut. Ett Ja kräver en rad om
  vad som ska göras, så att inget glöms.
- **All personal får föreslå** (användarens val). En ansvarig bedömer.
- **Uppföljning efter en tid** (användarens val): trettio dagar är förvalt och går att ändra för varje ändring.
  Blev det inte som tänkt går ändringen tillbaka till bedömning och ska godkännas på nytt.
- **Genomförd går bara att markera när åtgärderna är klara.** Annars skulle en ändring kunna stängas med
  saker ogjorda.
- **Den som håller i ändringen markerar och följer upp,** inte bara ansvariga: det är hen som vet.
- **ISO-listans krav 6.3 får sitt underlag från modulen.**
- **Åtgärderna läggs i handlingsplanen först vid godkännandet.** Ingen ska kunna börja genomföra en ändring
  som inte är godkänd.
- **Ändras förslaget efter bedömningen bedöms det om.** Det som godkänns ska vara det som bedömdes.
- **Modulen är inte med från början i något paket,** men är på i verkstadens demo så att den går att visa.

## December 2026 – dra in, spartid, externa dokument och okontrollerad kopia (Utökad)

- **En ansvarig drar in ett dokument,** med orsak och lösenord (användarens val). Fyra ögon vore tungt för
  något som sällan händer, och det går att ta tillbaka.
- **Indraget är inte borttaget.** Dokumentet finns kvar och går att läsa tills det rensas.
- **Inget rensas av sig självt** (användarens val). Appen visar vad som har passerat sin tid, och en ansvarig
  rensar. Förvalet är att spara tills vidare.
- **Spartiden väljs bland 3, 5 och 10 år,** inte fritt. Det räcker för små företag och går inte att skriva fel.
- **Externa dokument går inte genom fyra ögon** (användarens val), men bara en ansvarig får lägga in och ändra
  dem. Annars kunde fyra ögon kringgås genom att kalla ett eget dokument externt.
- **Okontrollerad kopia står på utskrifter av appens sidor,** inte i kundens filer. Appen ändrar aldrig i en
  uppladdad fil.

## December 2026 – dokument som gäller från ett datum, och vem som ska läsa (Utökad)

- **Den som skriver väljer dagen versionen ska gälla från** (användarens val). Den står i utkastet, så att
  granskaren godkänner dagen tillsammans med innehållet. Aldrig före dagen versionen godkänns.
- **Versionen börjar gälla på dagen även om alla inte har läst** (användarens val). Appen påminner på
  översikten och visar vilka som saknas.
- **Vem som ska läsa: alla, eller utvalda personer per dokument** (användarens val). Inga grupper: ett
  register till att hålla aktuellt, och företagen har 5–50 anställda.
- **En godkänd version som väntar har ett eget läge,** så att *den gällande versionen* fortfarande är en enkel
  fråga (godkänd och inte ersatt). Den börjar gälla genom morgonens körning, och när någon öppnar dokumenten
  som reserv, så att ett missat morgonjobb inte lämnar en gammal version som gällande.
- **Den nya versionen är den som kvitteras medan den väntar.** Att läsa den gamla några dagar innan den
  ersätts hjälper ingen, och kvittensen följer med när versionen börjar gälla.
- **Ingen egen e-post om att läsa före dagen** i den här delen. Översikten räcker till att börja med.

## December 2026 – fyra ögon på dokumenten (Utökad)

- **En ny version är en egen rad med läget utkast,** bredvid den gällande. Den gällande versionen ändras inte
  förrän utkastet är godkänt, så registret, kvittenserna och påminnelserna märker inget under tiden.
- **Dagen då versionen börjar gälla är dagen då den godkänns.** *Gäller från ett senare datum* kommer i nästa del.
- **Den som skrev får inte godkänna, och bara en ansvarig får.** Personal får skriva och lämna in. Det
  kontrolleras på servern.
- **Underskriften är lösenordet,** inte koden från tvåstegsinloggningen: alla har ett lösenord, men
  tvåstegsinloggning är frivilligt. Fel lösenord räknas som ett misslyckat inloggningsförsök.
- **Underskrifterna sparas i en egen tabell,** en rad per person, i stället för som fält på versionen. Då står
  de också i ändringsloggen, som inte går att ändra.
- **Ingen fil krävs** (användarens val). Finns uppladdning läggs filen på utkastet, och låses när det lämnas in.
- **Ett nytt dokument börjar också som ett utkast** med Utökad. Annars kunde fyra ögon kringgås genom att
  lägga in dokumentet på nytt.
- **Excel-inläsningen är kvar utan fyra ögon.** Den lägger in dokument som redan är godkända på papper, och
  bara en ansvarig får läsa in. Det står i ändringsloggen vem som gjorde det.
- **Högst ett utkast per dokument.** Två utkast samtidigt ger frågor om vilket som gäller, och små företag
  behöver det inte.
- **Appen påstår inte att den uppfyller 21 CFR Part 11.** Målgruppen är små nystartade företag som senare byter
  till ett större system.

## December 2026 – två nivåer, Enkel och Utökad

- **Ett flöde med två nivåer, inte två olika delar** (användarens val, före reglage per del). En kund som
  växer byter nivå och behåller sina ärenden. Två fasta lägen är lätta att förklara, sälja och testa.
- **Nivån är en byggkloss för alla delar,** vald per företag under *Inställningar → Moduler*.
- **QR-rapporten är lika enkel i båda nivåerna** (användarens val): det är den som gör att folk rapporterar.
  Skillnaden ligger i handläggningen.
- **Utökade avvikelser följer AeroClean:** rapport, utredning med fem varför, åtgärd och uppföljning, till
  exempel två veckor senare. Det täcker vad flygkunderna vill se (användarens besked). Bara idéerna är
  hämtade, ingen kod.
- **Utökade avvikelser kräver inte modulen Risker.** Kopplingen till riskerna visas när Risker är på. Ett kök
  kan vilja ha ordentlig utredning utan riskregister, och delarna ska fungera var för sig.
- **Utökade dokument: vilken ansvarig som helst utom den som skrev får godkänna** (användarens val), före
  utsedda godkännare per område.
- **Underskrift med lösenord i Utökad** (användarens val): den som godkänner skriver sitt lösenord igen.
- **Utökade dokument kräver ingen uppladdad fil** (användarens val): vissa kunder vill inte ladda upp sina
  dokument. Den som skriver under ansvarar för att ha läst det fysiska dokumentet.
- **Målgruppen för utökade dokument är små nystartade företag,** inte stora läkemedelsföretag. Appen sägs
  inte uppfylla regelverk som 21 CFR Part 11: det kräver validering hos kunden och är inte kontrollerat.
- **Internrevision och Ändringshantering är nya moduler,** inte nivåer. De står i planen.

Från bygget av utökade avvikelser, del 1:

- **Klassningen ersätter Ta hand om** i Utökad, i stället för att bli ett steg till. Samma lägen som i Enkel
  (Ny, Pågår, Väntar på kontroll, Klar), så att listor, siffror och gamla ärenden fungerar i båda nivåerna.
- **Typerna och dagarna per allvarlighet är fasta** i första versionen: 30, 14, 7 och 1 dag, som i AeroClean.
  De kan bli inställbara, eller komma från paketet, när en kund ber om det.
- **Bara den ansvariga avfärdar.** Ett avfärdat ärende stängs utan orsak och åtgärd, så det ska inte kunna
  användas för att slippa en utredning.
- **Demoföretagen är kvar på Enkel.** Många tester bygger på dem, och ett flygpaket med egen demo är rätt
  ställe att visa Utökad.

Från del 2:

- **Det sista svaret på Varför? är grundorsaken,** och sparas i samma fält som i Enkel. Då fungerar listor,
  revisionsmappen och ett byte av nivå utan särfall.
- **Uppföljningen är samma läge som *Väntar på kontroll*,** med ett annat namn och en dag. Inga nya lägen.
- **14 dagar som förval, inställbart per enhet** (användarens besked: "till exempel två veckor senare").
- **Nej vid uppföljningen skickar ärendet tillbaka till utredning** och räknas, i stället för att ärendet
  öppnas på nytt utan spår. Det ska synas när en åtgärd inte hjälpte.
- **Kopplingen till riskerna är en hänvisning, skild från det ärendet gäller.** Ett ärende kan gälla en
  leverantör och samtidigt höra till en risk. Den går genom en egen krok (`references`), så att avvikelserna
  inte känner till riskerna.
- **Återkommande är tre liknande på 90 dagar.** AeroClean har tre på 30 dagar, men där kommer avvikelserna
  dagligen. Ett litet företag har färre ärenden, och ska ändå få veta när samma sak händer igen.
- **Liknande räknas på det som redan finns på ärendet** (typ, plats, sorts orsak, det ärendet gäller och
  risken), inte på texten. Det går att förklara för den som undrar varför två ärenden hör ihop.
- **Sorterna av orsak är sju och fasta.** AeroClean har fyra (kunskap, färdighet, attityd, organisatoriskt),
  som passar personal i en drift. Här ska de passa en verkstad, ett kök och ett flygbolag.

## December 2026 – hämta ut allt

- **En egen export, utöver revisionsmappen.** Revisionsmappen är till för en revisor: en period, Excel, och
  bara om delen är påslagen. En egen kopia eller en flytt behöver allt, också filer och bilder, och ett
  format som en dator kan läsa.
- **Både Excel och JSON.** Excel för den som vill läsa, JSON för den som ska läsa in. JSON-filerna är
  tabellerna som de är, så att inget tappas på vägen.
- **Hemligheter väljs bort på fältets namn,** inte med en lista per tabell: ett nytt hemligt fält som heter
  som de andra följer då aldrig med av misstag.
- **Filen skickas medan den byggs.** Vercel tar annars inte emot svar över 4,5 MB, och uppladdade filer gör
  snabbt exporten större än så.
- **Den ansvariga får sina enheter, ägaren alla.** Rollen gäller per enhet, så den som inte är ansvarig på
  en enhet ska inte få ut den.
- **Det loggas vem som hämtade,** eftersom filen innehåller allt.

## December 2026 – ta bort ett företag

- **Ett företag går att ta bort, med ändringsloggen.** Loggen var låst helt, så att ett riktigt företag inte
  kunde tas bort. Men en kund som har slutat har rätt att få sina uppgifter raderade, och loggen innehåller
  namn. Låset finns kvar: undantaget gäller bara företaget som pekas ut i samma ändring.
- **Bara avslutade företag, och namnet ska skrivas av.** Två steg gör det svårt att ta bort fel företag.
- **En rad blir kvar** om att företaget fanns och togs bort, utan uppgifter om personer, så att det går att
  svara på vad som har hänt.
- **Ingen karenstid byggs in.** När uppgifterna ska bort bestäms av avtalet, och ägaren trycker själv.

## December 2026 – nytt lösenord

- **En länk från någon som känner personen,** inte en länk på mejl: e-posten går bara i provläge än, och den
  ansvariga på ett litet företag vet vem som frågar. "Glömt lösenord?" med mejl kommer när domänen finns.
- **Samma länk som inbjudan,** med ett fält som säger att den gäller ett nytt lösenord. Då finns det en väg
  att välja lösenord, med samma regler.
- **Länken tar ingen förbi tvåstegsinloggningen.** Annars vore en lösenordslänk ett sätt runt koden.
- **Ingen länk åt sig själv:** den som är inloggad och ansvarig ska inte kunna byta lösenord utan att kunna
  det gamla. Att byta sitt eget lösenord blir en egen sak.

## December 2026 – kundens läge

- **Läget sköts i appen, fakturorna utanför** (användarens val). Det är appen som släpper in folk, så en paus
  kan bara gälla där. Fakturering med moms och påminnelser gör ett bokföringsprogram bättre, så länge
  kunderna är få.
- **En pausad kund kan läsa och hämta ut sina uppgifter** (användarens val), i stället för att stängas ute.
  Uppgifterna är kundens, och mycket ska enligt lag gå att visa upp.
- **QR-sidorna fungerar för en pausad kund** (användarens val): en obetald faktura ska inte göra att en olycka
  inte rapporteras.
- **Pausen är att alla blir läsare.** Då gäller samma kontroller som redan finns för läsare på varje sida,
  i stället för en ny spärr på varje ställe.
- **Ägarens anteckning ligger i en egen tabell,** så att den inte hamnar i kundens ändringslogg.
- **Ett datum som har gått pausar av sig självt,** både för prov och som varning. Ägaren behöver inte komma
  ihåg dagen.

## December 2026 – migreringarna vid bygget

- **Migreringarna körs över den direkta anslutningen,** inte genom anslutningspoolen. Prismas lås hör till
  anslutningen, och poolen lämnar inte tillbaka den. Appen själv fortsätter använda poolen.
- **Ett kvarglömt lås släpps av bygget självt,** i stället för att någon ska gå in i Neon och göra det för
  hand. Bara anslutningar som har stått stilla i 30 sekunder avslutas, så en migrering som pågår rörs inte.

## December 2026 – larm

- **Inbyggt i appen** (användarens val), inte en färdig tjänst som Sentry. Inga uppgifter lämnar oss, ingen
  ny underleverantör och inget konto att sköta. Priset är färre finesser.
- **Inget som pekar ut en kund sparas:** inte vem som råkade ut för felet, och e-postadresser, id:n och långa
  nummer tas bort ur texten. Ett fel går nästan alltid att hitta med platsen och texten ändå.
- **Mejlet säger bara var och hur ofta.** Felets text kan komma från databasen, så den stannar på ägarsidan
  (samma regel som att e-post aldrig innehåller fritext).
- **Larmen visas bara för ägaren,** inte för kundens ansvariga: felen är våra att rätta.

## December 2026 – säkerhetskopior

- **Neons historik är säkerhetskopian,** och den ska vara minst 7 dagar innan riktiga kunder börjar (Neons
  egen rekommendation för drift). Gratisplanen sparar 6 timmar, vilket inte räcker för ett misstag som
  upptäcks dagen efter.
- **Återläsningen provas på en gren,** aldrig på den riktiga databasen, en gång nu och sedan en gång om året.
- **Ingen egen nattlig kopia byggs nu.** Den skulle innehålla alla kunders uppgifter och behöva skyddas lika
  väl som databasen. Tas upp igen om en kund kräver kopior hos en annan leverantör.

## December 2026 – tvåstegsinloggning

- **En kod från en app** (användarens val), inte kod via e-post eller passkey. Det är gratis, fungerar utan
  täckning och är det kunder och revisorer känner igen. Passkey kan läggas till senare.
- **Frivilligt, och företaget kan kräva det av sina ansvariga** (användarens val). De ansvariga kan ändra
  allt, så det är deras inloggning som är värd mest. Personal och läsare väljer själva.
- **Egen kod för räkningen i stället för ett paket.** Standarden (RFC 6238) är kort, och testerna räknar mot
  standardens egna exempel. Det håller beroendena få.
- **Hemligheten krypteras med en egen nyckel** (`TWO_STEP_KEY`), inte med någon av de andra nycklarna: de
  ska gå att byta utan att tvåstegsinloggningen slutar fungera.
- **Återställning görs av en människa som känner personen:** en annan ansvarig, eller ägaren av tjänsten.
  Ingen återställning via e-post, eftersom den som har kommit över mejlen då har båda stegen.
- **Ägarsidan fick sitt andra steg i en egen ändring** (samma månad): hemligheten ligger i en egen rad,
  eftersom ägarsidan inte har någon användare. Frivilligt, så att ingen blir utelåst av själva ändringen.
  Nödvägen om både mobilen och reservkoderna är borta är att ta bort raden i databasen.

## December 2026 – reglerna för skript

- **Skript körs bara med en nyckel som är ny för varje sidvisning** (nonce), inte med den enklare regeln
  som tillåter alla inbäddade skript. Den enklare skyddar inte mot det reglerna är till för. Priset är att
  ingen sida kan ligga färdig i förväg, men det kunde de inte ändå: varje sida läser vem som är inloggad.
- **Stil direkt på ett element är tillåten.** Kundens färger sätts så, och det går inte att köra kod med stil.
- **Reglerna gäller direkt,** inte först i ett läge som bara rapporterar: testerna går igenom sidorna, och
  appen hämtar inget utifrån utom uppladdningen av filer.

## December 2026 – säkerheten och paketen

- **Kända sårbarheter i paketen rättas genom att tvinga lagade versioner** (`overrides` i `package.json`),
  inte genom att byta till Prisma 7 eller en äldre fillagring, som `npm audit` föreslog. Det ena är ett
  stort byte och det andra ett steg bakåt.
- **Kontrollen körs varje måndag** i stället för på varje PR: en ny varning i någon annans paket ska inte
  stoppa en ändring som inte har med saken att göra.
- **Läget och det som saknas står i docs/sakerhet.md,** så att det finns en sida att visa kunder och en
  ordning att arbeta efter.

## December 2026 – kvittens på lästa dokument

- **Ett val per dokument, avstängt från början.** De flesta dokument i ett register behöver inte kvitteras,
  och en lista där allt ska kvitteras blir inte läst.
- **Kvittensen gäller versionen.** En ny version ska kvitteras på nytt: det är just ändringen personalen
  ska ha sett. De gamla kvittenserna sparas.
- **Var och en kvitterar med sin egen inloggning,** och det går inte att ångra. Den som saknar inloggning
  skrivs in med namn av någon som arbetar i appen, och raden märks *inskriven* så att det syns att personen
  inte gjorde det själv. Det är samma tänk som för introduktionen (docs/kompetens.md).
- **Läsare kvitterar inte.** De är oftast utomstående (revisor, kund) och ska inte räknas som personal.
- **Att kvittera kräver inte rätt att ändra i dokumenten.** Den som bara får se delen kan kvittera.
- **Ingen QR-kod och ingen e-post i den här versionen.** En QR-kod utan inloggning visar inte vem som
  kvitterade, och e-posten är inte igång än. Påminnelsen är raden på översikten.

## December 2026 – uppladdning av filer till dokument

- **Filerna ligger i Vercel Blob, privat och i Frankfurt** (användarens val, före *i databasen*). Det klarar
  stora filer och håller databasen liten. Ett filförråd, `qms-dokument`, för alla företag: platsen i
  förrådet börjar med enheten, och appen lämnar aldrig ut den.
- **Ett val per företag, avstängt från början,** som bestämdes när registret byggdes. Den ansvariga slår på
  det själv: det är företagets beslut var deras dokument ska ligga.
- **En fil per version,** inte lösa bilagor: poängen med registret är att veta vilken fil som gäller.
- **Högst 25 MB, och bara dokument och bilder.** Inget som går att köra, och inga webbsidor: en uppladdad
  sida som öppnas i appens namn hade kunnat göra saker som den inloggade.
- **Filen laddas alltid ner, genom appen.** Ingen direkt länk till lagringen, så att behörigheten gäller
  varje gång och en länk som sprids inte fungerar.
- **Demon kan inte ladda upp.** Den delas av alla besökare.
- **Filerna är inte med i revisionsmappen.** Den ska gå att göra på en gång, och filerna kan vara stora.

## December 2026 – demoföretag för köket och förskolan

- **Tre demoföretag, ett per paket.** Verkstaden är kvar som den är: testerna räknar på den.
- **Samma länk öppnar alla tre,** och den som är inne byter själv med en rad högst upp. Då behöver ägaren
  inte veta i förväg vilken bransch besökaren vill se, och ingenting ändras i anmälan eller på ägarsidan.
- **Bytet är ingen öppen väg in:** det fungerar bara för den som redan är inne i en demo.
- **Köket och förskolan visar ett företag som är på god väg,** inte ett som är färdigt: ett par saker
  brådskar, guiden är halvvägs och riskbedömningen är inte gjord. Det är så appen ser ut för en ny kund.
- **Förskolans exempel har inga namn på barn,** och ett test kontrollerar det mot spärren.

## December 2026 – behörighet per roll (steg 12d)

- **Tre nivåer per roll och modul:** Ser inte, Ser, Arbetar (användarens val, före *bara synlig eller dold*
  och *egna roller*).
- **Från början som förut.** Inget ändras för någon kund förrän den ansvariga väljer något.
- **Per företag, inte per enhet,** som modulerna: en roll betyder samma sak på alla enheter.
- **Kontrollen sitter på ett ställe** (`requireModule`). Den som bara får se en modul blir en läsare inne i
  den modulen. Då behövde ingen av modulernas sidor ändras, och en ny modul följer reglerna av sig själv.
- **Den ansvariga har alltid allt, och en läsare kan aldrig få arbeta.** Annars kunde en läslänk till en
  revisor börja ändra.
- **Grunden omfattas inte** (översikten, handlingsplanen, guiden): alla behöver dem.
- **Sammanfattningar på andra sidor kan nämna en dold modul.** Att sålla varje rad i handlingsplanen och
  kravlistorna efter roll hade gjort listorna olika för olika personer, och svåra att prata om. Sidan med
  behörigheten säger det. Ärenden om kränkande behandling är redan bara för den ansvariga.
- **Det som görs via QR-kod utan inloggning påverkas inte:** där finns ingen roll.

## December 2026 – gemensamma underlag (steg 12c)

- **En kopia, inte en koppling.** Underlaget kopieras till den andra enheten, som sedan äger sitt eget. En
  koppling där en ändring slår igenom överallt hade krävt regler för vem som får ändra vad, och gjort att
  en enhets fastställda policy kunde ändras utifrån.
- **Inget skrivs över.** Det som redan finns på den andra enheten lämnas som det är. Det gör att det
  alltid är ofarligt att kopiera, också en gång till.
- **Policyn fastställs av varje enhet.** Texten kopieras, men ingen del markeras som klar: arbetsgivaren på
  platsen ska ha gått igenom den.
- **Tre saker från början:** checklistor, dokumentregistret och arbetsmiljöpolicyn (de planen nämner).
  Fler moduler kan lägga till sitt med kroken `share`, till exempel krisplanens rutiner.
- **Från enheten man står på, till enheter där man är ansvarig.** Ingen kan lägga in något på en enhet
  där hen inte redan får ändra.

## December 2026 – alla enheter på en sida (steg 12b)

- **Ingen ny roll för hela företaget.** Sidan visar enheterna där personen har en roll, räknade med rollen
  där. Den som ska se alla enheter har en roll på alla, vilket den som lade till dem redan har. En roll
  över enheterna hade varit en väg förbi spärren mellan enheter.
- **Samma mått som enhetens egen översikt,** så att sidan och enheten aldrig säger olika saker.
- **Behöver hjälp = något brådskar.** Många öppna åtgärder är inget fel: det kan vara en enhet som arbetar.
- **Raderna är inte länkar.** Man arbetar på en enhet i taget, och en länk till en annan enhets sida hade
  öppnat den egna enhetens.
- **Lägesrapporten skrivs ut,** och skickas inte med e-post än: e-posten är inte uppsatt, och vem som ska
  få den bestäms då.

## December 2026 – flera enheter (steg 12a)

- **Steg 12 delas i fyra,** och enheterna byggs före behörigheten per roll (användarens val).
- **Modulerna, paketet, språket och utseendet är företagets,** inte enhetens. Alla enheter har samma
  moduler. Det är enklast att förstå, och det är så priset är tänkt. Behöver en kund olika moduler på olika
  enheter får det bli en egen fråga.
- **En ny enhet börjar tom.** Att kopiera underlag mellan enheter är en egen del (12c), där den ansvariga
  väljer vad som ska med.
- **Den som lägger till enheten blir ansvarig där.** Annars finns ingen som kan bjuda in de andra.
- **Byta enhet flyttar sessionen** till personens rad på den andra enheten. Ingen ny inloggning, och
  rollen på den enheten gäller direkt.
- **Enheten man senast valde ligger i en kaka i webbläsaren,** inte i databasen: inloggningen är en loggad
  tabell, och varje byte skulle annars bli en rad i ändringsloggen.
- **En enhet går inte att ta bort i appen.** Allt som är sparat där skulle försvinna, också det en revisor
  frågar efter.
- **En ansvarig på en enhet ser inte de andra enheternas uppgifter** utan en roll där. Sidan med alla
  enheter (12b) visar bara antal, inte innehåll.

## December 2026 – rapportens sorter

- **Sorterna är innehåll i paketet, inte kod i modulen.** Förskolan har tre. Ett annat paket kan få egna
  utan att rapporterna byggs om.
- **Varje sort har en lista över det som ska göras efteråt, och ärendet går inte att stänga förrän den är
  avbockad.** Det är poängen med sorten: att vårdnadshavarna har fått veta ska inte gå att glömma.
- **Inga val i rapporten** (vilken skada, vad ni gjorde) som i förskoleappen. En rapport ska ta under 20
  sekunder, och det står ändå i texten.
- **Ett barns olycka har inga bilder och ingen fråga om Arbetsmiljöverket.**
- **Via QR-koden måste sorten väljas, i appen är Något annat förvalt.** Den som skannar koden ska tänka
  efter vad det gäller. I appen läggs ofta annat in.
- **Kränkande behandling är ingen sort.** Den har egna steg och egna regler om vem som ser vad.
- **Spärren mot namn finns nu också** när ett ärende åtgärdas och stängs, och i handlingsplanen.
  Åtgärdernas titlar står i påminnelserna via e-post, så där är den viktigast.

## December 2026 – listan för vikarier och nya

- **En utbyggnad av Kompetens, inte en egen modul.** Introduktionens punkter finns redan där, per paket.
  Det nya är bara att den som är ny kan bocka av dem själv via en QR-kod. Därför fungerar det också för
  köket (Första passet) och för vilket företag som helst.
- **Platsens QR-kod, inte en egen länk och skylt** som i förskoleappen: det finns redan en kod på väggen.
- **Avstängd från början.** Annars hade varje företag med Kompetens fått ett nytt val på sina QR-koder
  utan att ha bett om det. Guiden leder förskolan dit.
- **Raden blir inte en person i personalregistret.** En sida utan inloggning ska inte kunna lägga in
  personal eller ändra någons introduktion. Namnet och dagen sparas för sig.
- **Hela namnet, inte bara förnamnet** som i förskoleappen: det gäller en vuxen som arbetar där, och
  arbetsplatsen behöver veta vem.
- **Förskolans egna texter vid punkterna (återsamlingsplatsen, reglerna för ljus) är inte med.** Punkterna
  gås igenom tillsammans med någon i personalen, och sidan säger det.

## December 2026 – utflykter

- **Egen modul, inte en checklista under Kontroller.** En kontroll kan bocka av en lista, men inte räkna
  barnen vid hemkomst eller visa att en utflykt pågår. Det är räkningen som är poängen.
- **Allt går att göra via platsens QR-kod, utan inloggning.** Personalen har oftast ingen egen inloggning,
  och då hade modulen inte använts.
- **Sidan utan inloggning visar aldrig vilka utflykter som pågår.** Var en barngrupp är just nu ska inte gå
  att läsa för den som skannar en kod i hallen. Mobilen som startade utflykten har en nyckel, och bara den
  kan räkna in barnen. Servern sparar bara en hash av nyckeln. Den som är inloggad kan alltid avsluta.
- **QR-sidan kräver nät.** Utflykten startas och avslutas på förskolan. En kö i mobilen hade gjort det
  svårt att veta om utflykten verkligen är sparad.
- **Ingen gräns för barn per vuxen.** Det finns ingen sådan regel. Appen visar talet.
- **Stämmer inte antalet vid hemkomst måste det förklaras,** annars sparas inget. Det blir ingen åtgärd i
  handlingsplanen: saknas ett barn gäller krisplanens rutin och 112, inte appen.
- **En utflykt som inte är avslutad dagen efter brådskar** på översikten, och kravlistan säger *se över*.
- **Nytt krav i listan Inför tillsyn:** *Utflykterna är trygga* (skollagen 8 kap. 2 §, trygg omsorg).
  Listan har nu 20 krav.
- **Riskerna och kontrollens punkter ligger i modulen,** inte i paketet Förskola: de är desamma för alla
  som går iväg med barn. Ett paket kan ha egna.

## December 2026 – kränkande behandling

- **Steg 11c delas i fyra:** kränkande behandling först, sedan utflykter, listan för vikarier och nya, och
  sist rapportens sorter. Det är olika saker, och var och en ska gå att granska för sig.
- **Modulen följer skollagen som den lyder från den 1 augusti 2026,** inte förskoleappen. Bara det som är
  allvarligt eller upprepat, eller där personal är inblandad, anmäls till huvudmannen och utreds. Annat
  tas om hand i vardagen och avslutas med en rad om vad ni gjorde.
- **Den som rapporterar kryssar i om det är allvarligt, upprepat eller rör personalen,** och den ansvariga
  kan ändra bedömningen efteråt. Personalen ser händelsen, rektorn ser mönstret.
- **Tiderna är appens förslag,** och sidan säger det. Lagen säger skyndsamt. Utan tider påminner appen
  aldrig.
- **Utredningen och åtgärderna är ett steg,** inte två som i förskoleappen: det är samma samtal.
  Uppföljningen avslutar ärendet.
- **Bara den ansvariga ser ärendena.** De handlar om barn, även utan namn. Av samma skäl står texterna
  varken i ändringsloggens sidor eller i revisionsmappen, och ärendena aldrig i ett mejl.
- **Egen modul, inte en sort av avvikelse.** Stegen, vem som ser vad och reglerna är andra än för en
  avvikelse. Modulen har en egen rad på platsens QR-kod.
- **Planen görs om ett år efter att den fastställdes,** som policyn och krisplanen, i stället för per
  kalenderår med 15 januari som sista dag (förskoleappens egen regel, som inte står i lagen).
- **De två formuleringarna i förskolepaketet som sa att rektorn alltid ska få veta är rättade.** Nycklarna
  är desamma.

## December 2026 – paketet Förskola

- **Paketet är bara innehåll.** Det som förskoleappen hade som egna sidor (gården, brandskyddskontrollen,
  tillsynsklar) blir checklistor under Kontroller och en kravlista under Revision. Ingen ny modul behövdes.
- **Spärren mot namn ligger i grunden, och paketet slår på den.** Den är inte förskolans: ett annat paket
  med känsliga uppgifter kan använda samma. Paketet säger vilket ord som skrivs i stället (*barn A*).
- **Reglerna om personuppgifter står på paketet, inte i en modul** (`privacy`). De gäller flera moduler,
  och en modul ska inte fråga vilken bransch det är.
- **Frågorna om kränkningar följer skollagens nya lydelse** (6 kap. 10 och 10 a §§): personalen berättar
  för rektorn, rektorn anmäler till huvudmannen, och huvudmannen utreder skyndsamt. Förskoleappen sa
  *samma dag*, vilket lagen inte säger.
- **Det som inte är kontrollerat mot en källa står utan siffror:** radon, hur ofta första hjälpen
  repeteras, och besiktningen av lekredskapen (som står som en rekommendation).
- **Förskolans nycklar börjar med `forskola-`,** som kökets börjar med `kok-`. En krisrutin med samma
  nyckel som i modulens eget innehåll (brand, olycka, hot) har samma rubrik. Ett test kontrollerar det.
- **Raden om bilder på barn står vid texten,** eftersom QR-rapporten har en knapp för bilder. Knappen är
  kvar: det som är trasigt eller farligt ska gå att fotografera.
- **Barnolycka som egen sort av rapport, och spärren på fler ställen, väntar** till steg 11c, tillsammans
  med kränkande behandling som har egna steg.

## December 2026 – krisplanen

- **Steg 11 delas i tre:** krisplanen först (11a), sedan paketet Förskola (11b), och sist det som bara
  förskolan har (11c). Krisplanen går först eftersom köket redan har sitt paket och får nytta av den direkt.
- **Krisplanen är en modul, och rutinerna är innehåll.** Förskoleappen och kök-appen hade var sin
  krisplan med samma kod och olika rutiner. Nu byter ett paket bara rutinerna.
- **Krisplan är med från början i Allmänt företag och Kök.** Varje arbetsplats ska ha rutiner för första
  hjälpen och krisstöd (AFS 2023:2, 4 kap.), och utan modulen säger inget i appen till om det.
- **Planen gås igenom varje år, som policyn.** Det syns i Året och i påminnelserna, i stället för som en
  åtgärd ett år fram (så gjorde de gamla apparna). Handlingsplanen är för det som ska göras nu.
- **Bara den ansvariga ändrar rutinerna och numren.** I de gamla apparna fick alla inloggade ändra. En
  krisplan som vem som helst kan skriva om är inte fastställd.
- **Sidan sparas i mobilen, med det den behöver för att se ut som vanligt.** En krisplan behövs just när
  nätet kan vara borta. Kopian tas bort när man loggar ut.
- **En rutin med annan rubrik får en egen nyckel** (kökets `hot-ran`, inte `hot`): ändringsloggen vet inte
  vilket paket ett företag hade när raden skrevs.
- **Inga uppgifter om gäster, kunder eller barns anhöriga i telefonlistan.** Paketet har en rad som säger
  det på sidan.

## December 2026 – leveranser

- **Leveranser är en egen modul, med innehållet i paketet.** Mottagningskontrollen är samma sak i ett kök
  och i en verkstad (ankomstkontroll): det som skiljer är vad som mäts och frågas. Köket har temperaturer,
  modulens eget innehåll har inga.
- **Frysvaror får vara −15 °C vid leveransen, men frysen har kvar −18 °C.** Undantaget i LIVSFS 2006:12,
  5 §, gäller transporten. Kök-appen hade samma gräns, men hänvisade till kommuners vägledningar. Nu står
  föreskriften som källa.
- **En anmärkning blir en avvikelse, inte en egen lista att följa upp.** En röd tråd: det som ska åtgärdas
  ligger hos Avvikelser (eller i handlingsplanen om den modulen är av), och leveransen pekar dit.
- **Tre saker ger en anmärkning:** ett värde utanför gränsen, ett nej, eller något som skickas tillbaka.
  Också den som tar emot allt trots att kylvarorna var för varma får en avvikelse: det ska gå att se
  efteråt.
- **Leverantören skrivs som text, och kopplas om namnet finns i registret.** Det ska gå att ta emot en
  leverans utan att först lägga upp leverantören, särskilt via QR-koden. Namnet sparas som det står i
  registret, så att samma leverantör inte står på flera sätt.
- **QR-sidan föreslår leverantörernas namn.** Det är namn på företag, inte personer, och koden går inte att
  gissa. Utan förslagen tar det för lång tid att fylla i.
- **Leveranser tas emot på alla platser tills några väljs.** Då fungerar QR-koden direkt, och den som har
  flera platser kan ta bort knappen där den inte hör hemma.
- **Alla frågor ska besvaras, och inget är förvalt.** Ett förvalt ja skulle bli ett ja som ingen har tänkt.
- **Mätvärden skrivs med vanligt tangentbord, inte sifferknapparna.** Sifferknapparna på en iPhone har
  inget minustecken, och frysvaror har minusgrader. Det gäller nu även loggarna.
- **Talen och det som läses ur mobilens kö flyttades till grunden** (`numbers.ts`, `offline-input.ts`), när
  en andra modul behövde dem. Moduler importerar inte varandra.
- **Inga bilder vid leveransen än.** Kön i mobilen för leveranser skickar bara text. Det går att bygga på.

## December 2026 – allergener

- **Steg 10d delades:** allergener först, leveranser som 10e, och krisplanen i steg 11 där förskolan
  behöver samma sak. Det är tre olika saker, och varje del ska gå att granska för sig.
- **De 14 allergenerna är lag, inte innehåll i ett paket.** Listan är densamma för alla, och står i
  modulen i förordningens ordning.
- **En rätt sparas bara när någon har tänkt efter:** minst en allergen, eller Inga av de 14. En rätt utan
  kryss skulle se ut som en rätt utan allergener.
- **Gästernas kod är en egen kod, inte platsens.** Platsens QR-kod är för personalen och leder till att
  rapportera och logga. Gästerna ska bara se rätterna.
- **Koden går inte att byta.** Listan är inte hemlig, och en skylt som sitter uppe ska fortsätta fungera.
- **Kontrollen blir en påminnelse, inte en åtgärd i handlingsplanen** (kök-appen lade in åtgärder). Den
  står på översikten och i Året, som de andra återkommande genomgångarna.
- **Tre månader, och en vecka efter en ändring, är appens val** från kök-appen. Det finns ingen regel om
  hur ofta listan ska ses över.
- **Alla som kan skriva sköter listan och kontrollen.** Det är ofta kocken som vet, och namnet sparas.
- **Demon har ingen allergenlista.** Demoföretaget är en verkstad: modulen är inte på där.
- **Förordningens undantag står inte i appen** (till exempel glukossirap av vete). Den som är osäker
  kryssar i allergenen.

## December 2026 – loggar utan täckning

- **Kön i mobilen blev en byggkloss** (`src/core/offline-queue.ts`) i stället för en kopia i varje modul.
  Rapporterna använder den med samma namn i mobilens databas som förut, så att det som väntar i en mobil
  inte går förlorat.
- **Bara bakom QR-koden.** I appen finns ingen kö, som för rapporterna: den som är inloggad har oftast nät,
  och sidan säger till om det inte gick att skicka.
- **Det som måste fyllas i kontrolleras i mobilen innan värdena sparas.** Ett fel som upptäcks först när
  nätet är tillbaka kan ingen rätta.
- **Värdet räknas från när det mättes,** högst tre dygn bakåt, som i kök-appen. En mobil med fel klocka
  ska inte kunna skriva värden långt bak eller i framtiden.
- **Ett värde som kommer in i efterhand styr inte åtgärden** när det redan finns ett nyare. Annars skulle
  gårdagens värde kunna öppna eller stänga en åtgärd som inte längre stämmer.
- **Utskriften visar trettio dagar.** Det är vad en inspektör brukar vilja se på plats. Längre perioder
  finns i revisionsmappen.

## December 2026 – paketet Kök

- **Kök är ett paket, inte en egen app.** Allt kökets innehåll (guidens frågor, riskerna, checklistorna,
  gränserna och kravlistan) ligger i `src/packs/kitchen`. Ingen modul vet att det finns ett kök.
- **Livsmedelsverkets riktvärden är regler i appen,** fast vägledningen inte är bindande. En kyl ska inte
  kunna få gränsen +12 °C av misstag. Den som har ett annat upplägg väljer sorten Temperatur eller Egen.
- **Kontroller kan göras varje dag, och blir då aldrig försenade.** Att öppna och stänga köket är
  vardag, och appen vet inte vilka dagar ett kök har stängt. Det som missades i går ska göras i dag.
  De står inte i Året och påminner inte via e-post.
- **Checklistorna är förslag, inga regler.** Egenkontrollen ska ha rutiner för rengöring, men vilka
  punkter bestämmer företaget.
- **Kravlistan för livsmedelskontrollen är med från början** i ett kök, som arbetsmiljölistan: den
  bygger på en lag, inte på en standard man väljer.
- **Guidens och riskernas nycklar börjar med kok-,** så att de inte krockar med andra pakets frågor.
- **Alkohol väntar.** Guidens område för serveringstillstånd behöver kunna gälla eller inte gälla ett
  företag, och det kan guiden inte än.
- **Loggar utan täckning blev en egen del (10c),** i stället för att följa med paketet: paketet är
  mycket innehåll att granska, och det andra är ny teknik i mobilen.
- **Demon är kvar som verkstad.** Ett demokafé kan komma senare.

## December 2026 – loggar

- **Loggar är en egen modul för vilka mätvärden som helst,** inte bara temperaturer. Sorterna och
  gränserna är innehåll, så att paketet Kök kan ha livsmedelsreglernas gränser utan ny kod.
- **Loggarna delar på platsens QR-kod,** som avvikelserna och kontrollerna (docs/platser.md). Sidan visar
  alla platsens mätpunkter i ett formulär: en runda i köket är en skanning, inte en per kyl. Den som
  vill ha en kod per kyl gör kylen till en egen plats.
- **Utanför gränsen blir en åtgärd, inte en avvikelse.** En kyl som står på nio grader varannan dag ska
  inte ge ett ärende varje gång. En mätpunkt har högst en öppen åtgärd, och den bockas av när nästa
  värde är inom gränsen (som i kök-appen).
- **Mätpunkten som är utanför gränsen står överst på översikten,** och åtgärden visas då inte en gång
  till. Översikten hoppar över en åtgärd som en modul redan lyfter fram.
- **Det som inte är mätt i tid brådskar inte och ger ingen åtgärd.** Appen vet inte vilka dagar ett
  företag har stängt.
- **Mätvärdena skrivs inte i ändringsloggen när de loggas,** bara när ett tas bort eller ändras. De är
  själva en logg som inte går att ändra, och skulle annars dränka ändringsloggen.
- **Värdet sparas med gränsen det mättes mot,** så att en ändrad gräns inte skriver om historien.
- **En sort kan vara en regel:** gränsen får göras strängare men inte mildare. Det behövs för
  livsmedelsreglerna i paketet Kök.
- **Utan täckning och utskrift väntar** till steg 10c.
- Modulen slås på för sig: den är inte med från början i Allmänt företag.

## December 2026 – ledningens genomgång

- **Genomgången hör till modulen Revision,** inte en egen modul. Den använder samma underlag som
  kravlistorna, och är själv underlag för ett krav (ISO 9001, 9.3).
- **Siffrorna är samma underlag som kravlistorna visar** (kroken `evidence`), inte en ny krok. Då säger
  appen samma sak till ledningen som till revisorn, och en ny modul kommer med av sig själv.
- **Dagordningen är innehåll, inte kod.** Ett branschpaket kan ha en egen. Den följer underlaget i ISO
  9001:2026, avsnitt 9.3.2, med de två nyheterna mot 2015 som egna punkter. Arbetsmiljön och brandskyddet
  är med, så att ett litet företag kan ha en genomgång för allt.
- **Besluten skrivs ett per rad och blir åtgärder,** med den som skrev protokollet som ansvarig. Det är
  snabbt under ett möte. Ansvarig och datum ändras i handlingsplanen, som redan kan det.
- **Protokollet ändras aldrig,** som riskgenomgången och den årliga uppföljningen. Det sparar siffrorna
  från den dagen, så att det går att se vad ledningen hade framför sig.
- **Protokollet läses av den ansvariga och läsaren,** som ändringsloggen. Det kan stå saker om personal
  och resurser i det. Personalen ser att genomgången är gjord. Behörighet per roll kommer i steg 12.
- **Ett år till nästa genomgång.** Standarden säger med planerade mellanrum. Appen tjatar inte om den
  första: den som inte arbetar mot ISO 9001 behöver inte göra någon.
- **Genomgången kan skrivas in i efterhand,** högst ett år tillbaka: många håller mötet först och skriver
  protokollet sedan.
- **Demons Året har inte längre aktiviteten Ledningens genomgång.** Nästa genomgång kommer från Revision,
  så att den inte står två gånger.

## December 2026 – revisionsmappen

- **Varje modul lämnar sina egna filer** (kroken `exports`), och modulen Revision packar dem. Revision
  känner inte till de andra modulernas tabeller, och en ny modul kommer med av sig själv. En avstängd
  modul lämnar inget.
- **En Excel-fil för varje del, inte en PDF.** En revisor vill kunna sortera och söka, och Excel finns
  redan i grunden. Kravlistorna blir sidor (HTML) som går att öppna och skriva ut utan appen.
- **Registren visar läget i dag, händelserna gäller perioden.** Ett register har inget datum att välja
  på. Appen sparar inte hur ett register såg ut en viss dag: det som har ändrats står i ändringsloggen,
  som är med för perioden.
- **Bara den ansvariga laddar ner mappen.** Den innehåller namn på personal och hela ändringsloggen. En
  revisor med läslänk läser i appen, och får mappen av den ansvariga.
- **Inget sparas på servern.** Mappen görs när den hämtas, så det finns ingen kopia att hålla reda på
  eller rensa.
- **Kundens egna filer är inte med.** De ligger hos kunden (beslutet om filerna), och registret säger var.
- **Högst fem år åt gången.** Det håller mappen liten nog att göra på en gång.
- **En lång ändringslogg delas i flera filer, i stället för att kortas av.** Först togs bara de 5 000
  äldsta raderna med, och det stod i textfilen i efterhand. Det var lätt att missa, och det var de
  nyaste raderna som föll bort. Nu är det 5 000 rader i varje fil och så många filer som behövs. En
  spärr finns kvar vid 20 filer (100 000 rader), så att mappen alltid går att göra på en gång.
- **Att mappen laddas ner står inte i ändringsloggen.** Loggen visar ändringar, och att läsa ändrar
  inget. Läslänken loggas för att den släpper in någon utifrån.

## December 2026 – läslänken till revisorn

- **Revisionsmappen blir en egen del (9d).** Läslänken och mappen är två olika saker, och varje del ska
  gå att granska för sig. Ledningens genomgång blir 9e.
- **Läslänken hör till grunden,** inte till modulen Revision. Den skapar en användare och en inloggning,
  och det är grundens sak. Den finns därför även för företaget som bara har dokumenten.
- **Länken är en inloggning som läsare,** inte en egen sida för revisorn. Rollen Läsare fanns redan för
  det (bestämt i steg 1). Revisorn ser allt, också ändringsloggen, och appen behöver inte bygga varje
  sida en gång till.
- **Länken har en egen användare, som är avstängd som vanlig användare.** Då syns den inte bland dem
  som kan få ansvar för något, får ingen e-post och går inte att logga in med på annat sätt. Den
  hanteras bara på sidan Läslänkar.
- **Länken visas en gång och sparas bara som hash,** som inbjudningarna. En läckt databas ger inga
  giltiga länkar. Nyckeln loggas inte heller: databasens funktion för ändringsloggen fick läslänken
  tillagd, eftersom den bara dolde nyckeln för inbjudningar.
- **Högst 90 dagar, 14 från början.** En revision tar dagar, inte månader. Den som behöver längre är en
  användare med rollen Läsare.
- **Varje öppning loggas,** med namnet länken är till. Det är samma spårbarhet som för allt annat: det
  ska gå att se vem som har varit inne.
- **Inga läslänkar i demon.** Demon är inte öppen för alla, och en läslänk dit vore en väg runt det.
- **Läslänken kostar inget** (står redan under Pris i planen).

## December 2026 – ISO 9001 som kravlista

- **Listan följer 2026 års utgåva,** som kom den 16 september 2026. Certifikat mot 2015 års utgåva gäller
  till 30 september 2029, men den som börjar nu ska börja mot den nya. Någon lista för 2015 görs inte.
- **Kraven är sammanfattningar, inte standardens text.** Texten är upphovsrättsskyddad och får inte
  återges, och den har inte lästs. Avsnittens nummer och rubriker är kontrollerade mot SIS. Det står
  tydligt i listan, i utskriften och i docs/revision.md att listan inte ersätter standarden.
- **Ett krav per avsnitt på andra nivån,** med några undantag där en modul handlar om just en
  underrubrik (7.1.5 mätverktyg, 7.1.6 kunskap, 8.2.1 kundens reklamationer, 9.1.2 kundnöjdhet). Fler
  nivåer hade gett en lista på över sextio rader, som ingen i ett litet företag går igenom.
- **Underlag bara där modulen handlar om kravet.** Hellre *Inte bedömt* än ett *I ordning* som inte
  betyder något. Riskbedömningen (arbetsmiljö) är inte underlag för 6.1, och dokumentregistret är inte
  underlag för att en viss policy finns.
- **En standard är ett val, en lag är med från början.** Företaget väljer listorna själv, och kan även
  välja bort en lag (ett enmansföretag utan anställda). Bedömningarna ligger kvar när en lista väljs bort.
- **Demoföretaget arbetar mot ISO 9001.** Det är den tänkta kunden: verkstaden inför en certifiering.

## December 2026 – kravlistor

- **Steg 9 byggs i fyra delar:** kravlistorna, ISO 9001 och val av listor, läslänken och revisionsmappen,
  och ledningens genomgång.
- **Underlaget är en egen krok** (`evidence`), skild från det guiden frågar efter (`facts`). Guiden
  behöver ett ja eller nej. Ett krav behöver tre lägen, en mening att visa för en revisor och en länk.
- **Alla moduler visar underlag från början,** även det som ingen lista frågar efter än. Då är nästa lista
  bara innehåll.
- **Den egna bedömningen gäller före appens underlag.** Företaget kan ha sin policy i en pärm, och det är
  företaget som svarar för kraven. Säger appen något annat står det bredvid, så att det inte glöms.
- **En egen bedömning gäller i ett år,** sedan ska den ses över. Annars blir en bedömning från första
  dagen sann för alltid. Ett år är appens val.
- **Underlag från en avstängd modul syns inte,** och kravet blir inte en brist utan *Inte bedömt*. En
  avstängd modul betyder att företaget gör det på annat sätt, inte att det saknas.
- **Kravlistorna larmar inte** på översikten eller i menyn, och lägger inget i handlingsplanen av sig
  själva. Guiden och modulerna säger redan vad som ska göras: samma brist ska inte tjata från tre håll.
  En brist läggs i handlingsplanen med en knapp.
- **Modulen är med från början i Allmänt företag,** med listan för arbetsmiljöarbetet. De reglerna gäller
  alla med anställda.
- **Kraven är skrivna med egna ord,** med var de står. Föreskriftens text gäller, och källan står överst
  i listan och i utskriften.
- **Läget heter I ordning, inte Uppfyllt.** Appen ser att något finns, inte att det är bra nog.

## December 2026 – utrustning och kalibrering

- **Utrustning är inte med från början i Allmänt företag,** av samma skäl som Leverantörer. Den slås på
  under Inställningar, och kommer med i paketet för verkstad.
- **En utrustning kan ha flera saker som återkommer,** var och en med eget intervall, i stället för två
  fasta fält för service och kalibrering. En truck har både besiktning och service.
- **Appen föreslår inget intervall.** Det beror på utrustningen, tillverkaren och reglerna, och ett
  förslag som är fel vore värre än inget. Förslagen fyller bara i namnet och om det spärrar.
- **Spärren är ett val per sak.** Kalibrering och besiktning spärrar från början, service gör det inte.
  En försenad service ska synas, men stoppar inte arbetet.
- **Det som spärrar och aldrig är gjort spärrar direkt.** Ett mätverktyg som ingen vet när det
  kalibrerades ska inte användas. Därför frågar formuläret när det gjordes senast.
- **Ett underkännande gäller tills det är gjort om.** Det får inget nästa datum, och kan bli en åtgärd
  med hög prioritet. Formuläret påminner om att tidigare mätningar kan behöva kontrolleras (ISO 9001).
- **Spärren syns via platsens QR-kod,** utan inloggning. Det är där den gör nytta: hos den som ska använda
  utrustningen. Sidan visar bara läget, och inga namn. Den använder platsernas QR-koder som redan finns,
  i stället för en egen kod per utrustning: en skylt per plats räcker, och den behöver aldrig bytas.
- **Appen stoppar ingen.** Spärren är ett besked. Att låsa något på riktigt ligger utanför appen.
- **På en avvikelse är det ett enda fält för vad ärendet gäller,** med grupper när både leverantörer och
  utrustning finns. Två fält bredvid varandra hade kunnat fyllas i båda två, och bara ett hade sparats.
- **Steg 8 är klart** med de tre modulerna Kompetens, Leverantörer och Utrustning.

## December 2026 – leverantörer

- **Leverantörer är inte med från början i Allmänt företag.** Bedömning av leverantörer är inget lagkrav,
  och en byrå med sex anställda behöver den inte. Modulen slås på under Inställningar, och kommer med i
  paketen för verkstad och kök. Guidens fråga om leverantörer ställs bara när modulen är på.
- **Viktiga och övriga leverantörer.** Bara de som är märkta som viktiga för kvaliteten har ett datum att
  hålla. Annars skulle appen tjata om städfirman och kontorsvarorna.
- **En gång om året är appens val.** ISO 9001 säger att leverantörer ska bedömas och bedömas på nytt, inte
  hur ofta. Intervallet går inte att ändra per leverantör än: det kommer om någon frågar efter det.
- **En bedömning är en rad som aldrig ändras,** som en utrymningsövning. Ett intyg däremot förnyas på
  samma rad: det är samma intyg med ett nytt datum, och det gamla står i ändringsloggen.
- **En anmärkning behöver en kommentar.** Ett omdöme utan förklaring går inte att följa upp.
- **Ett ärende kan gälla något i en annan modul,** genom två nya krokar (`subjects` och `linked`), inte
  genom en egen kolumn för leverantör. Utrustningen i 8c använder samma väg, och ingen av modulerna
  känner till den andra. Ett ärende gäller en sak: antingen en leverantör eller (senare) en utrustning.
- **Fältet finns inte på QR-sidan.** En rapport via QR-kod ska ta under 20 sekunder. Leverantören väljs
  i efterhand av den som tar hand om ärendet.
- **Det som har gått ut hos en leverantör brådskar inte** på översikten, till skillnad från ett intyg hos
  den egna personalen. Det syns, men går inte före det som är försenat.
- **En viktig leverantör som aldrig har bedömts larmar inte på översikten.** Den syns i listan och i
  guiden. Annars skulle översikten fyllas direkt när registret läggs in.
- **`Fold` blev en gemensam komponent** (`src/components/app/fold.tsx`), när en andra modul behövde den.

## December 2026 – kompetens

- **Steg 8 byggs i tre delar:** Kompetens, Leverantörer och Utrustning, en modul och en PR i taget.
- **Register med datum är en byggkloss i grunden** (`src/core/expiry.ts`), inte kod i varje modul. Alla
  tre modulerna visar läget på samma sätt och med samma ord: Gäller, Går ut snart, Har gått ut.
  Varningstiden är enhetens egen, samma som för åtgärder och kontroller.
- **Personalen är en egen lista, skild från appens användare.** I ett litet företag har de flesta ingen
  inloggning, men alla har kurser och intyg. En person kan kopplas till sin inloggning, och får då
  påminnelserna själv.
- **Ingen tas bort ur registret.** Den som har slutat göms, och en kompetens som inte används stängs av.
  Det som är sparat ligger kvar, så att det går att visa vem som hade vad.
- **Ett tillfälle är en rad per person,** och det senaste gäller. De äldre ligger kvar som historik.
  Namnen på personen och kompetensen sparas på raden, så att ändringsloggen går att läsa.
- **Kompetenserna är förslag, inte förval.** Inget läggs in när modulen slås på: en lista med kurser som
  företaget inte har skulle bara visa en massa som *Saknas*.
- **Bara det som har gått ut larmar på översikten.** Det som saknas eller går ut snart syns på modulens
  sida. Översikten ska visa det som brådskar, inte allt som inte är perfekt.
- **Ingen spärr i den här modulen.** Appen vet inte vem som gör vilket arbete, så den kan inte stoppa
  någon. Spärren kommer med utrustningen (8c), där appen vet vad som används.
- **Giltighetstiderna i förslagen är kontrollerade** mot källan där det finns en (heta arbeten fem år,
  HLR varje år). Där reglerna inte säger något är förslaget *tills vidare* (docs/kompetens.md).
- **Formulären för ny person och ny kompetens står kvar öppna efter en sparning,** så att flera kan
  läggas in i rad.

## December 2026 – brandskydd och Arbetsmiljöverket

- **Brandskyddsmodulen har ingen egen kontroll.** Kontrollen av släckare och utrymningsvägar är en
  checklista i Kontroller, som redan finns. Modulen har det som inte är en checklista: vem som ansvarar,
  var saker finns, reglerna, utbildningen och övningarna. Den länkar till Kontroller när den är på.
- **Fem delar som sparas var för sig,** inte ett långt formulär. Det går att fylla i det man vet nu.
- **En övning är en rad som aldrig ändras,** som en genomförd kontroll.
- **Guiden besvarar bara det appen verkligen kan se.** Att det står var släckarna finns betyder inte
  att de finns, så de frågorna besvarar företaget själv.
- **Tre år mellan utbildningarna och ett år mellan övningarna är förval,** inte krav. Lagen säger inte
  hur ofta. Datumet för nästa övning går att välja.
- **Anmälan till Arbetsmiljöverket ligger på avvikelsen, men syns bara när Arbetsmiljö är på.** Ett
  företag som bara använder avvikelserna för kvalitet ska inte få frågan på varje ärende.
- **Appen gör inte anmälan.** Den görs hos Arbetsmiljöverket. Appen frågar om det var allvarligt, säger
  till att det brådskar och håller reda på dag och ärendenummer.
- **Frågan om allvarligt står kvar tills den är besvarad,** men brådskar inte förrän svaret är Ja.

## December 2026 – arbetsmiljö

- **Policyn skrivs i appen, med förslag på text,** som i förskoleappen. Den är kort, och det viktiga är
  att den blir skriven och fastställd. Dokumentregistret är för dokument som ligger hos kunden.
- **Innehållet är modulens eget, inte paketets.** Reglerna om systematiskt arbetsmiljöarbete gäller
  alla. Ett paket kan byta ut texterna, men behöver inte.
- **Den årliga uppföljningen är en egen frågelista i modulen,** inte en checklista i Kontroller. En
  modul får inte kräva en annan för att fungera.
- **Kvittens i appen är underskriften** för den som har en inloggning. Den står i ändringsloggen med
  vem och när. Den som inte finns i appen skriver under på papper.
- **Bara den som fick uppgifterna kan kvittera dem,** inte den ansvariga åt någon annan.
- **En fördelning avslutas, tas aldrig bort.** Det ska gå att visa vem som hade uppgifterna förra året.
- **En fastställd policy är låst.** Den öppnas för ändring och fastställs igen, så att det alltid syns
  när den text som gäller blev fastställd.
- **Policyns text står inte i ändringsloggen,** bara att den ändrades, vilka delar som är klara och
  när den fastställdes.
- **En brist i uppföljningen ger högst en öppen åtgärd per punkt.** Samma brist två år i rad ska inte
  ge två åtgärder.
- **Policyn ses över och uppföljningen görs varje år,** och det visas i Året, inte som åtgärder.
- **Skyddsombudet är ett namn, inte en inloggning.** Ett regionalt skyddsombud finns inte i appen.
  Rollen Skyddsombud i appen räknas också.
- **Anmälan till Arbetsmiljöverket på en avvikelse görs i steg 7c,** tillsammans med brandskyddet.

## December 2026 – risker

- **Steg 7 byggs i tre delar:** Risker, Arbetsmiljö och Brandskydd, en modul och en PR i taget.
- **Frågelistan från förskoleappen och matrisen från avvikelse-appen.** Frågorna gör att ingen börjar
  med ett tomt blad, och sannolikhet gånger konsekvens visar hur nivån kom till.
- **Två val i stället för att välja nivån direkt.** Det är ett tryck mer, men då går det att visa för
  en inspektör varför en risk blev hög, och två personer landar oftare på samma nivå.
- **En hög risk går inte att spara utan åtgärd, ansvarig och datum.** Det är det föreskrifterna kräver
  av en allvarlig risk, och det ska inte gå att skjuta på.
- **Varje åtgärd från en risk har vad, vem och när,** även för låga risker. En åtgärd utan ansvarig
  eller datum blir inte gjord.
- **Alla som kan skriva får bedöma. Bara den ansvariga markerar genomgången.** Riskbedömningen ska
  göras tillsammans, men någon ska stå för att den är klar.
- **Genomgången är en rad per gång som aldrig ändras,** med antalet risker just då. Det är den som
  visas vid en inspektion.
- **Ett år till nästa genomgång.** Föreskrifterna säger regelbundet. Ett år är lätt att minnas och
  följer den årliga uppföljningen.
- **Nästa genomgång visas i Året och på översikten, inte som en åtgärd i handlingsplanen** (som i
  förskoleappen). Det som återkommer hör hemma i Året.
- **Frågor som guiden redan ställer frågas inte igen** i riskbedömningen.
- **Modulen fungerar utan paket,** med bara egna risker.
- **Ett paket listar sina moduler i menyns ordning,** och ett test kontrollerar det. Annars sparas
  listan olika beroende på om företaget lades upp med paketet eller slog på modulerna själv.
- **Demons riskbedömning har ingen hög risk.** En hög risk kräver en åtgärd, och demons handlingsplan
  ska vara densamma som förut.

## December 2026 – branschpaket och Kom igång-guiden

- **Guiden hör till grunden, inte till en modul.** Den ska finnas även för företaget som bara har
  dokumenten, och den är det första ett nytt företag gör.
- **Frågorna ligger i paketet, svaren i databasen.** Grunden känner inte till något paket: sidorna
  skickar in frågorna.
- **Bara den ansvariga svarar.** Ett Nej lägger en åtgärd i handlingsplanen med en ansvarig, och det ska
  inte hända av misstag. Alla andra ser frågorna och svaren.
- **Appens eget Ja går före det sparade svaret,** och går inte att ändra. Appen svarar aldrig Nej: finns
  inget dokument i registret kan företaget ändå ha ordning på sina dokument på annat håll.
- **Appen bockar av åtgärden när den ser att det är gjort,** när guiden öppnas och varje morgon. Det står
  i ändringsloggen som gjort av *Guiden*, så att ingen person får stå för det.
- **Ett område som inte är färdigbesvarat heter *Påbörjat*.** Orden *Lite kvar* och *Jobba med* säger
  något om läget, och det vet man först när alla frågor i området är besvarade.
- **Åtgärder från guiden går inte att ta bort i handlingsplanen,** som för modulernas åtgärder. De
  bockas av, eller så ändras svaret till Ja.
- **Paketet väljs när företaget läggs upp och byts inte i appen.** Svaren hör ihop med paketets frågor.
  Modulerna slår den ansvariga på och av som förut.
- **Paketets innehåll läggs inte in av sig självt, utom dokumentens områden och typer.** Aktiviteter och
  checklistor med datum som ingen har bestämt blir försenade av sig själva. De är förslag att välja.
- **Företag som fanns före paketen får Allmänt företag.**
- **Ägarsidan lägger upp nya företag.** Det gick förut bara med ett skript. Länken till den ansvariga
  visas en gång, som demolänken, och skickas av ägaren själv.
- **Bara dokumenten har ingen egen demo.** Det är Allmänt företag med färre moduler. Paket med eget
  innehåll (Kök, Förskola) får egna demoföretag.
- **Demon har guiden halvvägs och utan Nej,** så att demons handlingsplan är densamma som förut.
- **Kvalitetsfrågorna är inte lagkrav,** och det står i guiden. De följer ISO 9001 utan att kräva den.
- **Demon återställs i en enda ändring.** Förut togs den gamla bort först, och när ett bygge på Vercel
  sedan tog för lång tid mot databasen blev en tom demo kvar. Nu ligger den gamla kvar orörd om något
  går fel, och ändringen får ta upp till två minuter.

## December 2026 – e-post

- **Resend skickar e-posten,** som i de andra apparna. Gratisplanen (3 000 mejl i månaden, 100 per dag)
  räcker länge, och domänen går att lägga i EU (Irland).
- **Inget extra paket:** appen anropar Resend direkt.
- **Mejlen är ren text.** De ska gå att läsa överallt och inte se ut som reklam.
- **Mejlet om en ny avvikelse innehåller aldrig rapportens text,** bara nummer, plats och länk. Texten
  kan innehålla personuppgifter, och e-post är inte rätt plats för dem.
- **Allt är på från början, och var och en väljer bort själv.** En påminnelse som ingen har slagit på
  hjälper ingen.
- **Den dagliga påminnelsen kommer två gånger per sak:** tre dagar före och dagen efter. Det som är
  försenat längre än så kommer i veckans sammanfattning, inte varje dag.
- **Måndag: sammanfattningen i stället för den dagliga,** så att ingen får två mejl samma morgon.
- **Demoföretag får aldrig e-post.** Adresserna där är påhittade.
- **Grunden kör morgonkörningen, och modulerna lämnar sina datum genom en krok** (`due`). Grunden känner
  fortfarande inte till någon modul.
- **Morgonkörningen anropas av Vercel på en adress som skyddas av `CRON_SECRET`.** Vercel har ett nyare
  sätt, en privat funktion utan nyckel, men paketet för det är i version 0.0.4. Vi byter när det är
  stabilt.
- **Mejlens text sparas inte.** Loggen har mottagare, ämnesrad och om mejlet skickades.

## December 2026 – kontroller och ronder

- **En modul lämnar över en brist utan att känna till mottagaren.** Kontrollerna frågar efter *den
  påslagna modul som tar emot brister* (kroken `receiveIssue`). I dag är det avvikelserna. Finns ingen
  blir bristen en åtgärd. Moduler beror fortfarande aldrig på varandra.
- **Kontrollerna har sitt eget datum och syns i Året,** de läggs inte in som aktiviteter där. Annars
  hade kontrollerna slutat påminna för den som stänger av Året. Året visar dem under sina egna
  aktiviteter när båda är på (kroken `scheduled`).
- **QR-koden visar bara det som finns på platsen.** *Gör en kontroll* visas bara när platsen har en
  kontroll som är upplagd för QR. Annars leder koden rakt till rapporten, så att rapporten fortfarande
  tar under 20 sekunder.
- **Punkterna ligger som en lista på checklistan, och protokollet som en rad.** Då blir en ändring av
  punkterna en rad i ändringsloggen i stället för en per punkt, och ett protokoll en rad i stället för
  en per svar.
- **Protokollet har punkterna som de löd då,** inte en hänvisning till checklistan. Ändras checklistan
  ska gamla protokoll se ut som när kontrollen gjordes.
- **Svaren är OK, Brist och Gäller inte.** Mätvärden hör till loggarna (steg 10).
- **En checklista stängs av, den tas inte bort,** som platserna. Protokollen ska finnas kvar.
- **Protokollet skrivs ut från webbläsaren.** En egen PDF, som i avvikelse-appen, väntar tills någon
  behöver den.
- **Bara den ansvariga lägger upp checklistor.** Alla som får skriva gör kontroller.
- **Demons checklistor är aldrig försenade.** Annars trängs handlingsplanens försenade åtgärd undan på
  översikten, och demon ser olika ut beroende på vilka moduler som är på.
- **Engelskt namn: *Checks*.** På svenska *Kontroller*.

## December 2026 – resten av steg 3

- **Kön utan täckning är förskoleappens,** med samma regler: rapporten räknas som inte skickad när den
  inte kom fram, kön ligger i IndexedDB (som rymmer bilder), och mobilens id på rapporten gör att en
  omsändning aldrig blir två ärenden.
- **En kundreklamation läggs in i appen,** av någon som är inloggad. Kunden ringer eller mejlar, och
  ska inte behöva skanna något. En länk till kunden kan komma senare.
- **Kundreklamationen är en sort av ärende,** inte en egen modul. Den går i samma steg och syns i samma
  lista.
- **Engångslänken fungerar en gång och bara medan ärendet är öppet,** i 14 dagar. Den som åtgärdar
  behöver inte skriva grundorsaken: den krävs i stället när någon på företaget stänger ärendet.
- **Länkens nyckel finns aldrig i ändringsloggen,** inte heller som hash. Loggen visar bara att ärendet
  har en länk.
- **Att en annan person ska stänga är ett val per enhet, avstängt från början.** I ett företag med två
  eller tre personer går det ofta inte att följa.
- **Ärendets nummer kommer från ett räkneverk per enhet och återanvänds aldrig.** Först var numret
  nästa lediga, men då fick ett nytt ärende samma nummer som ett som just tagits bort, och i
  ändringsloggen såg de ut som samma ärende. Räkneverket ligger i en egen tabell som inte loggas.

## December 2026 – avvikelser och platser

- **Uppladdning av dokument väntar.** Registret fungerar utan filer, och de flesta kunder väntas behålla
  dem själva. Steg 3 går före.
- **Platserna hör till grunden,** inte till avvikelsemodulen. Kontroller (steg 4) och loggar (steg 10)
  ska använda samma skyltar, och moduler får inte bero på varandra.
- **QR-kodens adress är `/p/<kod>` och ändras aldrig.** Den leder till det de påslagna modulerna har på
  platsen. En skylt som sitter uppe ska aldrig behöva bytas för att en modul slås på.
- **Koden är slumpad och går inte att välja eller byta.** I avvikelse-appen skrivs koden för hand och
  går att gissa. Här ska ingen kunna rapportera till en plats utan att ha sett skylten.
- **En plats stängs av, den tas inte bort.** Ärendena som hör till den ska inte tappa sin plats.
- **Stegen är ny, pågår, väntar på kontroll och klar.** Grundorsak och åtgärd krävs när ärendet lämnas
  till kontroll, inte när det rapporteras: den som rapporterar ska bara behöva en mening.
- **Nya ärenden brådskar inte på översikten.** De visas, men något som är försenat går före. Annars
  trängs handlingsplanens försenade åtgärder undan så fort flera moduler är på.
- **Löpnumret är nästa lediga i enheten,** räknat när ärendet sparas. Ett räkneverk på enheten hade
  gett en rad i ändringsloggen för varje rapport.
- **Bilderna ligger i databasen tills vidare,** förminskade i mobilen, som i de andra apparna. De flyttas
  om de växer. De loggas inte i ändringsloggen.
- **Ärendets åtgärder i handlingsplanen följer med om ärendet tas bort.** De går inte att ta bort från
  handlingsplanen, och ska inte bli kvar utan sitt ärende.
- **Steg 3 byggs i två delar.** Kön utan täckning, kundreklamation, engångslänken och kravet på en
  annan person vid stängning kommer i 3b.
- **Engelskt namn: *Deviations*.** På svenska *Avvikelser*.

## December 2026 – logotypen

- **Logotypen ligger i databasen,** inte i en fillagring. Den är liten (förminskas till högst 512
  punkter), och då behövs ingen tjänst till. Det säger inget om var kundernas dokument ska ligga om
  uppladdning slås på: det är större filer och ett annat beslut.
- **Ingen SVG.** En SVG kan innehålla skript. PNG, JPG och WebP räcker.
- **Bilden loggas inte, men bytet gör det.** Annars hade varje byte lagt hela bilden i ändringsloggen,
  som aldrig går att rensa.
- **Logotypen visas i menyn, i märkets ruta.** Appens namn står kvar bredvid. En bred ordbild blir
  liten där, så rådet till kunden är en kvadratisk symbol.

## December 2026 – Excel

- **Förhandsvisning före inläsning.** Kunden ser vad som kommer in och vad som är fel innan något
  sparas. En lista från verkligheten har alltid någon rad som inte stämmer.
- **Inläsningen ändrar aldrig något som finns.** Ett ID-nummer som redan finns hoppas över. Att
  uppdatera från en fil är en annan sak, med större risk, och får vänta tills någon ber om det.
- **Förlåtande om rubriker, strikt om innehåll.** Många rubriker känns igen (*Dok.nr*, *Rev*,
  *Ansvarig*), och det som saknas får förval (*Övrigt*, version 1, 12 månader). Men ett datum som inte
  går att läsa stoppar raden.
- **Bara den ansvariga läser in,** eftersom inläsningen kan lägga till områden och typer. Alla som får
  se registret får ta ut det.
- **Bara `.xlsx`.** Äldre `.xls` och CSV sparas om i Excel. Det håller nere antalet paket och fel.
- **Ett paket för att läsa (`read-excel-file`), och utmatningen skriver vi själva.** Paketet för att
  skriva drog in en säkerhetsvarning, och det vi skriver är enkelt. AeroClean använder `exceljs`, som
  är stort och inte har uppdaterats på länge.
- **Excel går genom `src/core/excel.ts`,** så att modulerna inte beror på paketet.

## December 2026 – demon är inte öppen för alla

- **Demoknappen är borta från hemsidan.** Den som vill prova anmäler sig med namn, företag och e-post
  (docs/demo.md). Demofunktionen finns kvar.
- **Ägaren godkänner först.** Anmälan hamnar i en lista, och ägaren skapar en personlig länk som gäller
  i 14 dagar och skickar den själv. Ingen ser demon utan att ha blivit insläppt. (Alternativen var att
  släppa in direkt efter anmälan, eller en enda hemlig länk att dela ut.)
- **Ägarsidan (`/owner`) öppnas med en nyckel i Vercel** (`OWNER_KEY`), inte med ett konto i appen. Det
  finns ännu inget sätt att ha ett konto som inte hör till ett företag, och nyckeln räcker för en person.
  Fler ägare eller mer att göra där kan kräva riktiga konton senare.
- **Appen skickar ingen e-post än.** Ägarsidan öppnar ett färdigt brev i ägarens eget e-postprogram.
  När e-post finns (steg 5) kan länken skickas direkt.
- **Testerna går in med en personlig länk,** som en riktig besökare. Det finns inget läge där demon är
  öppen, så det som testas är det som körs på nätet.

## December 2026 – Året

- **Året är en egen modul** (`year`), inte en del av Dokument och rutiner. Ett företag som bara vill ha
  ordning på dokumenten slipper den, och den fungerar utan dokumenten.
- **Nästa gång räknas från dagen då aktiviteten gjordes,** som i qms-appen. En rond som blev tre veckor
  sen ger då ett helt intervall till nästa, i stället för en för kort tid.
- **Historiken sparas en rad per gång,** med vem som registrerade det och en anteckning. Det är den som
  visas vid en revision.
- **Sju intervall att välja bland** (en månad till tre år), inte ett fritt antal månader: färre fel, och
  det räcker för det som återkommer i ett litet företag.
- **Inga aktiviteter läggs in av sig själva** när modulen slås på. Fältet föreslår vanliga namn, men
  vad som gäller för just det företaget ska komma från branschpaketet (steg 6), inte gissas.
- **Personalen får lägga in aktiviteter och markera dem som gjorda.** Att ta bort en aktivitet med dess
  historik är den ansvarigas sak.
- **Varningstiden är en inställning för hela enheten** och står under *Inställningar*, inte i en modul.
  Den gäller åtgärderna (*Snart* på översikten), dokumenten och Året, så att *snart* betyder samma sak
  överallt. Tidigare stod den under dokumentens inställningar och gällde bara dem.
- **Engelskt namn: *Annual plan*.** På svenska heter modulen *Året*.

## December 2026 – dokumentregistret, filerna och testmiljön

- **Filerna ligger kvar hos kunden.** Registret säger vilken version som gäller och var filen finns.
  De flesta kunder med känsliga uppgifter vill behålla filerna själva, och appen slipper då ansvaret
  för att lagra dem.
- **Uppladdning av filer blir ett val per kund,** avstängt från början (steg 2d). Var filerna då lagras
  är inte bestämt. Förslaget är en privat fillagring i EU (Frankfurt), där bara inloggade i företaget
  kommer åt filen.
- **Labbet behåller qms-appen tills vidare.** Inget ändras i den, och ingen flytt planeras nu.
- **Testmiljön ligger på Vercel med en Neon-databas i Frankfurt,** som de andra apparna
  (docs/drift.md).
- **Steg 2 byggs i delar:** dokumentregistret först (2a), sedan Året, Excel och till sist filer och
  logotyp. Varje del blir en egen PR.
- **Ordet är *granskning*,** som i designens skiss (*Kommande granskningar*), inte *översyn* som i
  qms-appen. Datumet heter *Granskas senast*.
- **Granskningsdatumet räknas ut** ur signeringsdatumet och giltighetstiden (6 månader till 5 år). Det
  skrivs inte in för hand, så det kan inte bli fel.
- **Ett dokument har en ägare** (en användare), som i skissen. Ägaren är frivillig.
- **Områden och typer är företagets egna listor.** Förslag läggs in när modulen slås på första gången,
  på företagets språk. Senare kommer förslagen från branschpaketet.
- **Varningstiden sparas på enheten** (`Unit.warnDays`, 30 dagar), inte i modulen: Året och andra
  moduler med datum ska använda samma.
- **Personalen får lägga in dokument och versioner.** Att ta bort ett dokument och sköta områden, typer
  och varningstid är den ansvarigas sak.
- **Modulerna hakar in i grunden med krokar** (`src/modules/hooks.ts`): överst på översikten, en egen
  del på översikten, siffran i menyn, sökfältet, meningarna i ändringsloggen, exemplen i demon och det
  som ska läggas in när modulen slås på. Grunden importerar fortfarande aldrig från en modul.
- **Exempelmodulen är borttagen.** Dokument och rutiner är nu modulen som testerna stänger av och slår
  på.
- **Modulens saker står först på översikten,** före försenade åtgärder, men högst tre saker visas
  totalt.
- **Tabeller ryms på mobilen:** kolumner som inte får plats flyttas in under titeln, så att datum och
  läge alltid syns utan att dra i sidled.

## December 2026 – designuppdateringen

Bakgrunden: en ny design från designen (*QMS – Översikt*, designsystemet Skyld app workshop), som
ersätter Linje.

- **Skyld app workshop är appens utseende**, med lila som standard. Linje används inte längre.
- **Designen gäller alla sidor**, inte bara översikten som skissen visade: glasmenyn, formerna i
  bakgrunden, rubrikfältet med toning, korten och plattorna.
- **Skissens innehåll byggs inte nu.** Den visade granskningar av dokument och återkommande
  aktiviteter, som hör till steg 2. Översikten visar samma saker som förut (*Gör det här först* och
  *Snart*) i den nya formen: listan i huvudkortet och datumrutorna i den ljusa sidoplattan.
- **Sökfältet i menyn väntar till steg 2**, när det finns dokument att söka i. Ett fält som inte gör
  något är sämre än inget.
- **Kundens val följer designens roller:** huvudfärg, toning (början och slut), accent och typsnitt.
  Det ersätter de två färgerna (huvudfärg och menyns färg) från tidigare samma dag: menyn är nu av
  glas och har ingen egen färg.
- **Vit text på huvudfärgen och hela toningen**, som i designen. En för ljus färg stoppas. Ett företag
  med en ljus profilfärg (gult, orange) väljer en mörkare ton som huvudfärg och den ljusa som accent.
- **Övriga roller räknas fram** ur huvudfärgen: ytor, text, linjer och länkfärg. Designen angav dem
  för hand per kund; formeln hamnar nära de värdena, och ingen kan välja något oläsligt.
- **Kundens värden ligger i databasen**, inte i ett block per kund i CSS-filen som i skissen. Samma
  princip, men en ny kund kräver ingen ny version av appen.
- **Valen sparas som en uppsättning på företaget** (`Company.theme`) i stället för en kolumn per val,
  så att en ny roll inte kräver en ändring av databasen. Ny migrering; de två kolumnerna från tidigare
  samma dag togs bort (de hann aldrig användas).
- **Två typsnitt att välja mellan:** Space Grotesk (standard) och Poppins, som i designen.
- **Knappar är 48 px höga** även där skissen hade 44, enligt regeln för appen.
- **Menyn fälls ihop på datorn**, och valet sparas i en kaka så att sidan ritas rätt direkt. På smal
  skärm ligger menyn överst med menyvalen i rader, i stället för en hel kolumn som i skissen, så att
  innehållet inte hamnar en hel skärm ner.
- **Siffran vid handlingsplanen** i menyn visar det som är försenat.
- **Rubrikfältet finns på alla sidor**, med en mening om läget där det finns något att säga.
- **Utskrift:** toningen skrivs inte ut, och menyn och formerna är dolda.
- **Appen heter QMS i menyn**, som i designen, med företagets namn under.

## December 2026 – kundens färger

Bakgrunden: önskemålet att kunna anpassa appen efter kunden, enklast med kundens egna färger, och ett
råd från designen om att bygga med färgroller från början.

- **Sidorna pekar på roller, inte på färger** (`brand`, `nav` med flera, docs/utseende.md). Standarden
  är Linje. Ett test stoppar färgkoder i sidor och komponenter.
- **Ett företag väljer två färger**, huvudfärgen och menyns färg, och appen räknar fram resten. Designens
  råd var en kontrollerad uppsättning på fyra–fem värden per kund; med två val och resten framräknat
  kan ingen välja en kombination där texten inte går att läsa.
- **Färgerna sparas på företaget i databasen**, inte som en fil per kund i koden. En ny kund behöver då
  ingen ny version av appen.
- **Den ansvariga ändrar färgerna själv** under Inställningar, med förhandsvisning. Det går också att
  sätta dem när kunden läggs upp.
- **Färger som inte går att läsa på sparas inte**: för lika varandra, eller mitt emellan ljust och mörkt.
- **Statusfärgerna och de neutrala färgerna är desamma för alla.** Med en grön kund står *Klar* ändå
  alltid som ett ord.
- **Menyn får vara ljus.** Då blir texten i den mörk av sig själv. Det gör att förslag som *Gröna
  nyanser* och *Lila* (från designens exempel) fungerar utan egen kod.
- **Rollerna sätts av servern på hela sidan**, så att sidan aldrig visas i fel färg först.
- **Startsidan och inloggningen har alltid standarden**, eftersom ingen kund är känd där. En inbjudan
  visas i företagets färger.
- **Det valda filtret i handlingsplanen är neutralt mörkt**, inte i menyns färg, så att det syns lika
  bra med en ljus meny.
- **Fem färdiga förslag** till att börja med. Ett nytt läggs till som en rad i koden.
- **Inte nu:** kundens logotyp (steg 2), ljusa tonplattor i kundens färg, och olika färger per enhet.
- Ersatt samma dag av designuppdateringen (ovan): menyn blev av glas och valen följer designens roller.

## December 2026 – steg 1, grunden

- **Samma paket som förskoleappen**, i samma versioner. Inget nytt beroende för språken: texterna är
  vanliga filer (`src/core/i18n`), och TypeScript stoppar bygget om en text saknas på engelska.
- **Adresserna är på engelska** (`/overview`, `/plan`, `/settings`, `/log`), eftersom appen har två språk.
- **Inloggning och roll är skilda åt från början** (`Account` och `User`), så att en person senare kan ha
  roller på flera enheter utan att databasen byggs om. Förskoleappen fick göra den ändringen i efterhand.
- **Modulerna sparas som en lista på företaget** (`Company.modules`), inte i en egen tabell. Det räcker
  så länge en modul bara är på eller av, och ändringen hamnar i ändringsloggen med företaget.
- **En moduls adress är dess nyckel** (`/example`), och dess sidor ligger i en egen mapp bland sidorna
  (`src/app/(app)/(example)/example`). Varje sida börjar med `requireModule`; ett test kontrollerar det.
- **En avstängd moduls sida svarar som en sida som inte finns** (404), inte med en text om att modulen
  är avstängd.
- **Exempelmodulen finns bara i demon.** Utan den går det inte att visa eller testa hur moduler slås på
  och av. Den tas bort när Dokument och rutiner är byggd.
- **Åtgärdens källa är en text** (`manual` eller modulens nyckel), inte en fast lista i databasen som i
  förskoleappen. En ny modul behöver då ingen ändring av databasen för att lägga åtgärder i planen.
- **Ändringsloggen har en kedja per företag**, och varje rad säger vilken enhet den gäller. En enhet ser
  sina egna rader och företagets. Bara den ansvariga och läsaren läser loggen.
- **En enhet i ett riktigt företag kan inte tas bort**, av samma skäl som företaget: det som hör till den
  skulle försvinna utan att loggas.
- **Det som redan står i loggens mening upprepas inte** bland fälten, och förvalda värden visas inte när
  något läggs till.
- **Läsaren kan inte bocka av eller lägga till något.** Servern stoppar det; att knapparna inte visas är
  inte skyddet.
- **Demon känns igen på sina inloggningar** när den återställs, så att den hittas även om någon har bytt
  namn på företaget i demon.
- **Demoföretaget är en verkstad** (*Lindqvist Mekaniska*), eftersom det är den bransch planen bygger för
  först.
- **På smal skärm ligger menyn överst** och valen radbryts, som Linje beskriver. Det får ses över när
  modulerna blir fler än vad som ryms.
- **Inte i steg 1:** fler enheter och att byta enhet, e-post och kundens logotyp.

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
