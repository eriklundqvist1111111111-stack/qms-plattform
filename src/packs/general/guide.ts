/**
 * Guidens frågor i paketet Allmänt företag (docs/guiden.md, där källorna står). Nycklarna byts aldrig
 * när frågorna är i bruk. Texterna ska vara enkla och inte låta som en jurist.
 */
import type { GuideArea } from "@/core/guide";
import { appArea, documentsArea } from "../shared/guide";
import { t } from "../types";

const responsibility: GuideArea = {
  slug: "ansvar",
  name: t("Ansvar", "Responsibility"),
  intro: t("Vem ansvarar för vad? Det är grunden för allt annat.", "Who is responsible for what? Everything else builds on that."),
  questions: [
    {
      key: "ansvar.arbetsmiljo", priority: 1,
      text: t("Är det bestämt vem som sköter arbetsmiljöarbetet i vardagen?", "Has it been decided who looks after the work environment from day to day?"),
      action: t("Bestäm vem som sköter arbetsmiljöarbetet i vardagen", "Decide who looks after the work environment from day to day"),
      why: t("Arbetsgivaren har alltid ansvaret, men någon behöver hålla i arbetet.", "The employer is always responsible, but someone needs to keep the work going."),
    },
    {
      key: "ansvar.uppgiftsfordelning", priority: 2,
      text: t("Är arbetsmiljöuppgifterna fördelade skriftligt, så att det står vem som gör vad?", "Have the work environment tasks been allocated in writing, so that it says who does what?"),
      action: t("Gör en skriftlig fördelning av arbetsmiljöuppgifterna", "Allocate the work environment tasks in writing"),
      why: t("Är ni tio eller fler ska fördelningen vara skriftlig. Det är bra för alla att det står vem som gör vad.", "With ten or more employees the allocation must be in writing. It helps everyone to have it written down who does what."),
      auto: { fact: "workenv.tasks", text: t("Appen ser att det finns en uppgiftsfördelning.", "The app can see that there is an allocation of tasks.") },
      link: { href: "/workenv/tasks", label: t("Gör fördelningen i appen", "Make the allocation in the app"), needs: "workenv" },
    },
    {
      key: "ansvar.skyddsombud", priority: 2,
      text: t("Har ni ett skyddsombud, eller vet ni vilket regionalt skyddsombud ni kan vända er till?", "Do you have a safety representative, or do you know which regional safety representative you can turn to?"),
      action: t("Ta reda på vem som är ert skyddsombud", "Find out who your safety representative is"),
      why: t("Där minst fem arbetar regelbundet ska personalen utse ett skyddsombud.", "Where at least five people work regularly, the staff are to appoint a safety representative."),
      auto: { fact: "workenv.rep", text: t("Appen ser att skyddsombudet är ifyllt.", "The app can see that the safety representative has been filled in.") },
      link: { href: "/workenv#rep", label: t("Fyll i skyddsombudet i appen", "Fill in the safety representative in the app"), needs: "workenv" },
    },
    {
      key: "ansvar.brand", priority: 2,
      text: t("Är det bestämt vem som ansvarar för brandskyddet, ni eller hyresvärden?", "Has it been decided who is responsible for fire safety, you or the landlord?"),
      action: t("Skriv ner vem som ansvarar för vad i brandskyddet, tillsammans med hyresvärden", "Write down who is responsible for what in fire safety, together with the landlord"),
      why: t("Både den som äger lokalen och den som använder den har ansvar för brandskyddet.", "Both the owner of the premises and the one using them are responsible for fire safety."),
      auto: { fact: "fire.responsibility", text: t("Appen ser att det står vem som ansvarar för brandskyddet.", "The app can see that it says who is responsible for fire safety.") },
      link: { href: "/fire", label: t("Skriv det under Brandskydd", "Write it under Fire safety"), needs: "fire" },
    },
    {
      key: "ansvar.kvalitet", priority: 2,
      text: t("Är det bestämt vem som ansvarar för kvaliteten och tar hand om avvikelser och reklamationer?", "Has it been decided who is responsible for quality and deals with deviations and complaints?"),
      action: t("Bestäm vem som ansvarar för kvaliteten", "Decide who is responsible for quality"),
      why: t("Avvikelser och reklamationer blir liggande om ingen äger dem.", "Deviations and complaints are left lying if nobody owns them."),
    },
  ],
};

const workEnvironment: GuideArea = {
  slug: "arbetsmiljo",
  name: t("Arbetsmiljön", "The work environment"),
  intro: t("Det systematiska arbetsmiljöarbetet: det Arbetsmiljöverket frågar efter vid en inspektion.", "Systematic work environment management: what the Swedish Work Environment Authority asks for at an inspection."),
  questions: [
    {
      key: "arbetsmiljo.policy", priority: 2,
      text: t("Finns en arbetsmiljöpolicy som säger hur ni vill ha det på jobbet?", "Is there a work environment policy that says how you want things to be at work?"),
      action: t("Skriv en arbetsmiljöpolicy", "Write a work environment policy"),
      why: t("Alla arbetsgivare ska ha en policy. Är ni tio eller fler ska den vara skriftlig.", "Every employer must have a policy. With ten or more employees it must be in writing."),
      auto: { fact: "workenv.policy", text: t("Appen ser att policyn är fastställd.", "The app can see that the policy has been adopted.") },
      link: { href: "/workenv/policy", label: t("Skriv policyn med förslaget i appen", "Write the policy with the suggestion in the app"), needs: "workenv" },
    },
    {
      key: "arbetsmiljo.samverkan", priority: 2,
      text: t("Pratar ni om arbetsmiljön regelbundet, till exempel på personalmötet?", "Do you talk about the work environment regularly, for example at the staff meeting?"),
      action: t("Lägg in arbetsmiljön som en stående punkt på personalmötet", "Make the work environment a standing item at the staff meeting"),
      why: t("Personalen och skyddsombudet ska vara med i arbetsmiljöarbetet.", "The staff and the safety representative are to take part in the work environment management."),
    },
    {
      key: "arbetsmiljo.uppfoljning", priority: 2,
      text: t("Följer ni upp arbetsmiljöarbetet en gång om året?", "Do you review the work environment management once a year?"),
      action: t("Planera en årlig uppföljning av arbetsmiljöarbetet", "Plan an annual review of the work environment management"),
      why: t("Uppföljningen ska göras varje år. Är ni tio eller fler ska den vara skriftlig.", "The review must be done every year. With ten or more employees it must be in writing."),
      auto: { fact: "workenv.review", text: t("Appen ser att uppföljningen är gjord det senaste året.", "The app can see that the review has been done in the past year.") },
      link: { href: "/workenv/review", label: t("Gör uppföljningen i appen", "Do the review in the app"), needs: "workenv" },
    },
    {
      key: "arbetsmiljo.introduktion", priority: 2,
      text: t("Får nyanställda en introduktion i hur de arbetar säkert?", "Do new employees get an introduction to working safely?"),
      action: t("Gör en introduktion för nyanställda", "Make an introduction for new employees"),
      why: t("Den som är ny löper större risk att skadas.", "Someone who is new runs a greater risk of getting hurt."),
      auto: { fact: "competence.intro", text: t("Appen ser en klar introduktion under Kompetens.", "The app can see a completed introduction under Competence.") },
      link: { href: "/competence", label: t("Bocka av introduktionen under Kompetens", "Tick off the introduction under Competence"), needs: "competence" },
    },
    {
      key: "arbetsmiljo.belastning", priority: 3,
      text: t("Har ni pratat om arbetsbelastning och stress det senaste året?", "Have you talked about workload and stress in the past year?"),
      action: t("Ta upp arbetsbelastningen med personalen", "Raise the workload with the staff"),
      why: t("Arbetsgivaren ska se till att arbetet inte leder till ohälsosam arbetsbelastning.", "The employer must make sure that the work does not lead to an unhealthy workload."),
    },
    {
      key: "arbetsmiljo.forstahjalpen", priority: 2,
      text: t("Finns utrustning för första hjälpen, och vet alla var den finns och vem som kan ge första hjälpen?", "Is there first aid equipment, and does everyone know where it is and who can give first aid?"),
      action: t("Se över första hjälpen: utrustning, skyltar och vem som kan", "Go through first aid: equipment, signs and who is trained"),
      why: t("Det ska finnas beredskap för första hjälpen och krisstöd på varje arbetsplats.", "Every workplace must be prepared to give first aid and crisis support."),
    },
    {
      key: "arbetsmiljo.krisplan", priority: 2, needs: "crisis",
      text: t("Finns en krisplan: vad ni gör vid brand, en allvarlig olycka och hot, och vem ni ringer?", "Is there a crisis plan: what you do in a fire, a serious accident and threats, and who you call?"),
      action: t("Gå igenom krisplanen och fastställ den", "Go through the crisis plan and adopt it"),
      why: t("Det ska finnas rutiner för första hjälpen och krisstöd, och personalen ska känna till dem.", "There must be routines for first aid and crisis support, and the staff must know them."),
      auto: { fact: "crisis.adopted", text: t("Appen ser att krisplanen är fastställd det senaste året.", "The app can see that the crisis plan has been adopted in the past year.") },
      link: { href: "/crisis", label: t("Öppna krisplanen", "Open the crisis plan") },
    },
  ],
};

const risks: GuideArea = {
  slug: "risker",
  name: t("Risker och olyckor", "Risks and accidents"),
  intro: t("Att se riskerna innan någon skadas, och att lära av det som händer.", "Seeing the risks before anyone gets hurt, and learning from what happens."),
  questions: [
    {
      key: "risker.bedomning", priority: 1,
      text: t("Har ni undersökt och bedömt riskerna i arbetet det senaste året, och skrivit ner det?", "Have you examined and assessed the risks at work in the past year, and written it down?"),
      action: t("Gör en skriftlig riskbedömning av arbetet", "Make a written risk assessment of the work"),
      why: t("Riskerna ska undersökas regelbundet. Riskbedömningen ska alltid vara skriftlig, hur många ni än är.", "The risks must be examined regularly. The risk assessment must always be in writing, however many you are."),
      auto: { fact: "risks.done", text: t("Appen ser att riskbedömningen är genomgången det senaste året.", "The app can see that the risk assessment has been reviewed in the past year.") },
      link: { href: "/risks", label: t("Gör riskbedömningen i appen", "Do the risk assessment in the app"), needs: "risks" },
    },
    {
      key: "risker.forandring", priority: 2,
      text: t("Gör ni en riskbedömning innan ni ändrar något i verksamheten, till exempel nya maskiner, lokaler eller arbetssätt?", "Do you make a risk assessment before changing something in the business, such as new machines, premises or ways of working?"),
      action: t("Bestäm att en riskbedömning görs inför ändringar", "Decide that a risk assessment is made before changes"),
      why: t("Ändringar kan ge nya risker. De ska bedömas innan ändringen görs.", "Changes can bring new risks. They must be assessed before the change is made."),
    },
    {
      key: "risker.handlingsplan", priority: 2,
      text: t("Skriver ni ner det som inte åtgärdas direkt, med vem som ansvarar och när det ska vara klart?", "Do you write down what is not dealt with at once, with who is responsible and when it is to be done?"),
      action: t("Lägg in det som inte är åtgärdat i handlingsplanen", "Add what has not been dealt with to the action plan"),
      why: t("Åtgärder som inte görs genast ska stå i en skriftlig handlingsplan.", "Measures that are not taken at once must be in a written action plan."),
      link: { href: "/plan", label: t("Öppna handlingsplanen", "Open the action plan") },
    },
    {
      key: "risker.rapportera", priority: 1,
      text: t("Vet personalen hur de rapporterar olyckor, tillbud och risker?", "Do the staff know how to report accidents, near misses and risks?"),
      action: t("Berätta för personalen hur de rapporterar, och sätt upp QR-koden", "Tell the staff how to report, and put up the QR code"),
      why: t("Tillbud visar riskerna innan någon skadas.", "Near misses show the risks before anyone gets hurt."),
      link: { href: "/settings/places", label: t("Skriv ut QR-koder", "Print QR codes"), needs: "reports" },
    },
    {
      key: "risker.utreda", priority: 2,
      text: t("Utreder ni olyckor och allvarliga tillbud, så att det inte händer igen?", "Do you investigate accidents and serious near misses, so that they do not happen again?"),
      action: t("Bestäm hur olyckor och tillbud ska utredas", "Decide how accidents and near misses are to be investigated"),
      why: t("Arbetsgivaren ska utreda orsakerna när någon skadas eller något allvarligt har hänt.", "The employer must investigate the causes when someone is hurt or something serious has happened."),
    },
    {
      key: "risker.anmala", priority: 1,
      text: t("Vet ni när en olycka eller ett tillbud ska anmälas till Arbetsmiljöverket?", "Do you know when an accident or a near miss must be reported to the Swedish Work Environment Authority?"),
      action: t("Ta reda på när en händelse ska anmälas till Arbetsmiljöverket", "Find out when an event must be reported to the Swedish Work Environment Authority"),
      why: t("Dödsfall, svårare personskador och allvarliga tillbud ska anmälas utan dröjsmål, helst samma dag.", "Deaths, serious injuries and serious near misses must be reported without delay, preferably the same day."),
    },
  ],
};

const fire: GuideArea = {
  slug: "brandskydd",
  name: t("Brandskyddet", "Fire safety"),
  intro: t("Det som gör att en brand inte börjar, och att alla kommer ut om den gör det.", "What keeps a fire from starting, and gets everyone out if it does."),
  questions: [
    {
      key: "brand.utrustning", priority: 1,
      text: t("Finns brandsläckare och brandvarnare eller larm, och vet personalen var släckarna finns?", "Are there fire extinguishers and smoke detectors or an alarm, and do the staff know where the extinguishers are?"),
      action: t("Kontrollera att det finns släckare och varnare, och visa personalen", "Check that there are extinguishers and detectors, and show the staff"),
      why: t("Den som äger eller använder en lokal ska ha utrustning för att släcka en brand.", "Whoever owns or uses premises must have equipment for putting out a fire."),
      link: { href: "/fire", label: t("Skriv var utrustningen finns", "Write where the equipment is"), needs: "fire" },
    },
    {
      key: "brand.kontroll", priority: 2,
      text: t("Kontrollerar ni brandskyddet regelbundet: släckare, varnare och utrymningsvägar?", "Do you check fire safety regularly: extinguishers, detectors and escape routes?"),
      action: t("Börja kontrollera brandskyddet regelbundet", "Start checking fire safety regularly"),
      why: t("Fel upptäcks innan det brinner.", "Faults are found before there is a fire."),
      link: { href: "/checks/new?template=brandskydd", label: t("Använd checklistan i appen", "Use the checklist in the app"), needs: "checks" },
    },
    {
      key: "brand.utrymning", priority: 1,
      text: t("Är utrymningsvägarna fria och skyltade, och finns en bestämd återsamlingsplats?", "Are the escape routes clear and signposted, and is there a set assembly point?"),
      action: t("Gå igenom utrymningsvägarna och bestäm en återsamlingsplats", "Go through the escape routes and decide on an assembly point"),
      why: t("Alla ska kunna ta sig ut, och ni ska veta att ingen är kvar inne.", "Everyone must be able to get out, and you need to know that nobody is left inside."),
      link: { href: "/fire", label: t("Skriv in återsamlingsplatsen", "Write in the assembly point"), needs: "fire" },
    },
    {
      key: "brand.utbildning", priority: 2,
      text: t("Vet personalen vad de gör om det börjar brinna, till exempel efter en utbildning eller övning de senaste åren?", "Do the staff know what to do if a fire starts, for example after training or a drill in the last few years?"),
      action: t("Planera en brandutbildning eller utrymningsövning", "Plan fire training or an evacuation drill"),
      why: t("Den som har övat gör rätt när det gäller.", "Those who have practised do the right thing when it counts."),
      auto: { fact: "fire.practice", text: t("Appen ser en övning eller utbildning de senaste tre åren.", "The app can see a drill or training in the last three years.") },
      link: { href: "/fire/drills", label: t("Registrera en övning", "Record a drill"), needs: "fire" },
    },
    {
      key: "brand.heta", priority: 3,
      text: t("Har ni regler för det som kan orsaka brand, till exempel svetsning, laddning av batterier eller levande ljus?", "Do you have rules for what can cause a fire, such as welding, charging batteries or candles?"),
      action: t("Skriv regler för det som kan orsaka brand", "Write rules for what can cause a fire"),
      why: t("De flesta bränder på arbetsplatser börjar med något vardagligt.", "Most workplace fires start with something ordinary."),
      auto: { fact: "fire.rules", text: t("Appen ser att reglerna är skrivna.", "The app can see that the rules have been written.") },
      link: { href: "/fire", label: t("Skriv reglerna med förslaget i appen", "Write the rules with the suggestion in the app"), needs: "fire" },
    },
  ],
};

const quality: GuideArea = {
  slug: "kvalitet",
  name: t("Kvalitet och kunder", "Quality and customers"),
  intro: t("Hur ni tar hand om fel och klagomål, och lär er av dem. Inget av det här är lagkrav, men det är det en kund eller revisor frågar efter.", "How you deal with faults and complaints, and learn from them. None of this is required by law, but it is what a customer or auditor asks for."),
  questions: [
    {
      key: "kvalitet.avvikelser", priority: 2,
      text: t("Skriver ni ner avvikelser, alltså när något har blivit fel, och vad ni gjorde åt det?", "Do you write down deviations, that is when something has gone wrong, and what you did about it?"),
      action: t("Börja skriva ner avvikelser och vad ni gör åt dem", "Start writing down deviations and what you do about them"),
      why: t("Det som inte skrivs ner glöms bort, och samma fel kommer tillbaka.", "What is not written down is forgotten, and the same fault comes back."),
      link: { href: "/reports", label: t("Öppna avvikelserna", "Open the deviations"), needs: "reports" },
    },
    {
      key: "kvalitet.reklamationer", priority: 2,
      text: t("Finns ett bestämt sätt att ta emot och svara på kundernas klagomål och reklamationer?", "Is there a set way of receiving and answering customer complaints?"),
      action: t("Bestäm hur klagomål och reklamationer tas om hand", "Decide how complaints are dealt with"),
      why: t("Kunden ska få svar, och ni ska kunna se vad som återkommer.", "The customer should get an answer, and you should be able to see what keeps coming back."),
    },
    {
      key: "kvalitet.orsak", priority: 3,
      text: t("När något har blivit fel, tar ni reda på orsaken och ändrar något så att det inte händer igen?", "When something has gone wrong, do you find the cause and change something so that it does not happen again?"),
      action: t("Bestäm att orsaken alltid utreds vid större fel", "Decide that the cause is always investigated after larger faults"),
      why: t("Att bara laga felet räcker inte. Orsaken finns kvar.", "Just fixing the fault is not enough. The cause is still there."),
    },
    {
      key: "kvalitet.mal", priority: 3,
      text: t("Har ni mål för kvaliteten som ni följer upp, till exempel antal reklamationer eller leveranser i tid?", "Do you have quality objectives that you follow up, such as the number of complaints or deliveries on time?"),
      action: t("Sätt ett par mål för kvaliteten och bestäm när de följs upp", "Set a couple of quality objectives and decide when they are followed up"),
      why: t("Utan mål vet ni inte om det blir bättre eller sämre.", "Without objectives you do not know whether things are getting better or worse."),
    },
    {
      key: "kvalitet.genomgang", priority: 3,
      text: t("Går ledningen igenom hur verksamheten fungerar minst en gång om året?", "Does the management go through how the business is working at least once a year?"),
      action: t("Planera ledningens genomgång", "Plan the management review"),
      why: t("En genomgång om året fångar det som inte syns i vardagen.", "A review once a year catches what does not show from day to day."),
      auto: { fact: "compliance.reviewed", text: t("Appen ser att ledningens genomgång är gjord det senaste året.", "The app can see that the management review has been done in the past year.") },
      link: { href: "/compliance/review", label: t("Gör genomgången under Revision", "Do the review under Audit"), needs: "compliance" },
    },
    {
      // Ställs bara när modulen Leverantörer är på: den är inte med från början i det här paketet.
      key: "kvalitet.leverantorer", priority: 3, needs: "suppliers",
      text: t("Bedömer ni era viktigaste leverantörer regelbundet, till exempel en gång om året?", "Do you assess your most important suppliers regularly, for example once a year?"),
      action: t("Märk ut de viktigaste leverantörerna och bedöm dem", "Mark the most important suppliers and assess them"),
      why: t("Det ni köper in påverkar kvaliteten på det ni själva levererar.", "What you buy affects the quality of what you deliver yourselves."),
      auto: { fact: "suppliers.reviewed", text: t("Appen ser att era viktiga leverantörer är bedömda det senaste året.", "The app can see that your important suppliers have been assessed in the past year.") },
      link: { href: "/suppliers", label: t("Öppna leverantörerna", "Open the suppliers") },
    },
    {
      // Ställs bara när modulen Utrustning är på: den är inte med från början i det här paketet.
      key: "kvalitet.utrustning", priority: 3, needs: "equipment",
      text: t("Håller ni reda på när mätverktyg, maskiner och fordon ska kalibreras, servas eller besiktas?", "Do you keep track of when measuring tools, machines and vehicles are to be calibrated, serviced or inspected?"),
      action: t("Lägg in utrustningen och när den ska kalibreras, servas eller besiktas", "Add the equipment and when it is to be calibrated, serviced or inspected"),
      why: t("Ett mätverktyg som visar fel ger fel i allt som mäts med det, och en maskin utan service går sönder när den behövs.", "A measuring tool that shows the wrong value gives faults in everything measured with it, and a machine without service breaks down when it is needed."),
      auto: { fact: "equipment.checked", text: t("Appen ser att allt som ska göras med utrustningen är i ordning.", "The app can see that everything to be done with the equipment is in order.") },
      link: { href: "/equipment", label: t("Öppna utrustningen", "Open the equipment") },
    },
  ],
};

export const generalGuide: GuideArea[] = [responsibility, workEnvironment, risks, fire, quality, documentsArea, appArea];
