/**
 * Guidens frågor i paketet Kök (docs/kok.md, där källorna står). Hämtade från kök-appen. Nycklarna byts
 * aldrig när frågorna är i bruk. Texterna ska vara enkla och inte låta som en jurist.
 */
import type { GuideArea } from "@/core/guide";
import { appArea, documentsArea } from "../shared/guide";
import { t } from "../types";

const responsibility: GuideArea = {
  slug: "ansvar",
  name: t("Ansvar och registrering", "Responsibility and registration"),
  intro: t("Vem ansvarar för vad, och vet kommunen om er? Det är grunden för allt annat.", "Who is responsible for what, and does the municipality know about you? Everything else builds on that."),
  questions: [
    {
      key: "kok-ansvar.registrerad", priority: 1,
      text: t("Är verksamheten registrerad som livsmedelsanläggning hos kommunen?", "Is the business registered as a food establishment with the municipality?"),
      action: t("Anmäl verksamheten för registrering hos kommunen", "Notify the municipality to register the business"),
      why: t("En livsmedelsanläggning ska vara registrerad hos kommunen innan den startar.", "A food establishment must be registered with the municipality before it starts."),
    },
    {
      key: "kok-ansvar.andringar", priority: 2,
      text: t("Har ni anmält större ändringar till kommunen, till exempel en ny sorts verksamhet eller nya lokaler?", "Have you notified the municipality of major changes, such as a new kind of business or new premises?"),
      action: t("Kontrollera att kommunen har rätt uppgifter om verksamheten", "Check that the municipality has the right details about the business"),
      why: t("Större ändringar i verksamheten ska anmälas till kommunen.", "Major changes to the business must be notified to the municipality."),
    },
    {
      key: "kok-ansvar.egenkontroll", priority: 1,
      text: t("Är det bestämt vem som ansvarar för egenkontrollen i köket?", "Has it been decided who is responsible for the self-checks in the kitchen?"),
      action: t("Bestäm vem som ansvarar för egenkontrollen", "Decide who is responsible for the self-checks"),
      why: t("Någon ska se till att rutinerna följs och att fel rättas till.", "Someone has to see that the routines are followed and that faults are put right."),
    },
    {
      key: "kok-ansvar.uppgiftsfordelning", priority: 2,
      text: t("Är arbetsmiljöuppgifterna fördelade skriftligt, så att det står vem som gör vad?", "Have the work environment tasks been allocated in writing, so that it says who does what?"),
      action: t("Gör en skriftlig fördelning av arbetsmiljöuppgifterna", "Allocate the work environment tasks in writing"),
      why: t("Är ni tio eller fler ska fördelningen vara skriftlig. Det är bra för alla att det står vem som gör vad.", "With ten or more employees the allocation must be in writing. It helps everyone to have it written down who does what."),
      auto: { fact: "workenv.tasks", text: t("Appen ser att det finns en uppgiftsfördelning.", "The app can see that there is an allocation of tasks.") },
      link: { href: "/workenv/tasks", label: t("Gör fördelningen i appen", "Make the allocation in the app"), needs: "workenv" },
    },
    {
      key: "kok-ansvar.skyddsombud", priority: 3,
      text: t("Har ni ett skyddsombud, eller vet ni vilket regionalt skyddsombud ni kan vända er till?", "Do you have a safety representative, or do you know which regional safety representative you can turn to?"),
      action: t("Ta reda på vem som är ert skyddsombud", "Find out who your safety representative is"),
      why: t("Där minst fem arbetar regelbundet ska personalen utse ett skyddsombud.", "Where at least five people work regularly, the staff are to appoint a safety representative."),
      auto: { fact: "workenv.rep", text: t("Appen ser att skyddsombudet är ifyllt.", "The app can see that the safety representative has been filled in.") },
      link: { href: "/workenv#rep", label: t("Fyll i skyddsombudet i appen", "Fill in the safety representative in the app"), needs: "workenv" },
    },
    {
      key: "kok-ansvar.brand", priority: 2,
      text: t("Är det bestämt vem som ansvarar för brandskyddet, ni eller hyresvärden?", "Has it been decided who is responsible for fire safety, you or the landlord?"),
      action: t("Skriv ner vem som ansvarar för vad i brandskyddet, tillsammans med hyresvärden", "Write down who is responsible for what in fire safety, together with the landlord"),
      why: t("Både den som äger lokalen och den som använder den har ansvar för brandskyddet.", "Both the owner of the premises and the one using them are responsible for fire safety."),
      auto: { fact: "fire.responsibility", text: t("Appen ser att ansvaret är ifyllt under Brandskydd.", "The app can see that the responsibility has been filled in under Fire safety.") },
      link: { href: "/fire", label: t("Fyll i ansvaret under Brandskydd", "Fill in the responsibility under Fire safety"), needs: "fire" },
    },
  ],
};

const selfChecks: GuideArea = {
  slug: "egenkontroll",
  name: t("Egenkontrollen", "The self-checks"),
  intro: t("Rutinerna som gör maten säker. Det är det kommunens inspektör tittar mest på.", "The routines that keep the food safe. This is what the municipal inspector looks at most."),
  questions: [
    {
      key: "kok-egen.temperatur", priority: 1,
      text: t("Mäter ni temperaturen i kylar, frysar och varmhållning, och skriver upp den?", "Do you measure the temperature in fridges, freezers and hot holding, and write it down?"),
      action: t("Börja mäta och logga temperaturerna", "Start measuring and logging the temperatures"),
      why: t("Rätt temperatur hindrar bakterier från att växa.", "The right temperature stops bacteria from growing."),
      auto: { fact: "logs.any", text: t("Appen ser att ni har mätpunkter under Loggar.", "The app can see that you have measuring points under Logs.") },
      link: { href: "/logs", label: t("Lägg in kylar och frysar under Loggar", "Add fridges and freezers under Logs"), needs: "logs" },
    },
    {
      key: "kok-egen.nedkylning", priority: 1,
      text: t("Finns en rutin för nedkylning och återuppvärmning av mat?", "Is there a routine for cooling and reheating food?"),
      action: t("Skriv en rutin för nedkylning och återuppvärmning", "Write a routine for cooling and reheating"),
      why: t("Mat som kyls ner för långsamt är en vanlig orsak till matförgiftning.", "Food that is cooled too slowly is a common cause of food poisoning."),
    },
    {
      key: "kok-egen.mottagning", priority: 2,
      text: t("Kontrollerar ni varorna när de levereras: temperatur, förpackning och datum?", "Do you check the goods when they are delivered: temperature, packaging and date?"),
      action: t("Skriv en rutin för kontroll av leveranser", "Write a routine for checking deliveries"),
      why: t("Fel på varorna ska upptäckas innan de kommer in i köket.", "Faulty goods should be found before they get into the kitchen."),
      auto: { fact: "deliveries.checked", text: t("Appen ser att leveranserna kontrolleras när de kommer.", "The app can see that the deliveries are checked when they arrive.") },
      link: { href: "/deliveries", label: t("Kontrollera leveranserna under Leveranser", "Check the deliveries under Deliveries"), needs: "deliveries" },
    },
    {
      key: "kok-egen.rengoring", priority: 2,
      text: t("Finns ett rengöringsschema för köket?", "Is there a cleaning schedule for the kitchen?"),
      action: t("Gör ett rengöringsschema", "Make a cleaning schedule"),
      why: t("Smuts och bakterier ska inte föras över till maten.", "Dirt and bacteria must not be carried over to the food."),
      link: { href: "/checks", label: t("Lägg in städningen under Kontroller", "Add the cleaning under Checks"), needs: "checks" },
    },
    {
      key: "kok-egen.allergener", priority: 1,
      text: t("Vet ni vilka allergener som finns i varje rätt, och kan personalen svara gästerna?", "Do you know which allergens are in each dish, and can the staff answer the guests?"),
      action: t("Gör en lista över allergenerna i rätterna", "Make a list of the allergens in the dishes"),
      why: t("Gästen har rätt att få veta. Fel svar kan vara livsfarligt för en allergiker.", "The guest has a right to know. A wrong answer can be life-threatening for someone with an allergy."),
      auto: { fact: "allergens.reviewed", text: t("Appen ser att allergenlistan är kontrollerad och stämmer med menyn.", "The app can see that the allergen list has been checked and matches the menu.") },
      link: { href: "/allergens", label: t("Lägg in rätterna under Allergener", "Add the dishes under Allergens"), needs: "allergens" },
    },
    {
      key: "kok-egen.sparbarhet", priority: 2,
      text: t("Sparar ni uppgifter om vad ni köper och från vilka leverantörer?", "Do you keep records of what you buy and from which suppliers?"),
      action: t("Gör en lista över leverantörerna och vad ni köper av dem", "Make a list of the suppliers and what you buy from them"),
      why: t("Om en vara återkallas ska ni snabbt kunna se om ni har den.", "If a product is recalled you must be able to see quickly whether you have it."),
      link: { href: "/suppliers", label: t("Lägg in leverantörerna i appen", "Add the suppliers in the app"), needs: "suppliers" },
    },
    {
      key: "kok-egen.skadedjur", priority: 2,
      text: t("Finns en rutin mot skadedjur, till exempel ett avtal med en saneringsfirma?", "Is there a routine against pests, such as a contract with a pest control company?"),
      action: t("Skriv en rutin mot skadedjur", "Write a routine against pests"),
      why: t("Skadedjur kan sprida smitta och förstöra varor.", "Pests can spread infection and ruin goods."),
    },
    {
      key: "kok-egen.hygien", priority: 1,
      text: t("Finns regler för personalens hygien, och för när någon är sjuk och inte får hantera mat?", "Are there rules for staff hygiene, and for when someone is ill and must not handle food?"),
      action: t("Skriv regler för personalens hygien och sjukdom", "Write rules for staff hygiene and illness"),
      why: t("Den som har magsjuka eller sår på händerna kan smitta gästerna.", "Someone with a stomach bug or sores on their hands can infect the guests."),
    },
    {
      key: "kok-egen.vatten", priority: 3,
      text: t("Vet ni varifrån ert vatten kommer, och vad ni gör om det blir fel på det?", "Do you know where your water comes from, and what you do if something goes wrong with it?"),
      action: t("Ta reda på varifrån vattnet kommer och vad ni gör vid fel", "Find out where the water comes from and what you do if it fails"),
      why: t("Kommunalt vatten är oftast säkert, men vatten från egen brunn ska kontrolleras.", "Municipal water is usually safe, but water from your own well has to be checked."),
    },
    {
      key: "kok-egen.faroanalys", priority: 2,
      text: t("Har ni gått igenom vad som kan göra maten farlig i det ni lagar (en faroanalys enligt HACCP)?", "Have you gone through what could make the food dangerous in what you cook (a hazard analysis according to HACCP)?"),
      action: t("Gör en faroanalys av det ni lagar", "Do a hazard analysis of what you cook"),
      why: t("Ni ska känna till riskerna i just er matlagning och hur ni håller koll på dem.", "You need to know the risks in your own cooking and how you keep them under control."),
    },
    {
      key: "kok-egen.utbildning", priority: 2,
      text: t("Har alla som hanterar mat fått utbildning eller instruktioner i livsmedelshygien?", "Has everyone who handles food had training or instructions in food hygiene?"),
      action: t("Ordna utbildning i livsmedelshygien", "Arrange training in food hygiene"),
      why: t("Den som hanterar mat ska ha de kunskaper som arbetet kräver.", "Those who handle food must have the knowledge the work requires."),
      link: { href: "/competence", label: t("Skriv in utbildningarna under Kompetens", "Record the training under Competence"), needs: "competence" },
    },
  ],
};

const workEnvironment: GuideArea = {
  slug: "arbetsmiljo",
  name: t("Arbetsmiljön", "The work environment"),
  intro: t("Risker i arbetet och hur ni har det på jobbet.", "Risks in the work and how things are at work."),
  questions: [
    {
      key: "kok-miljo.riskbedomning", priority: 1,
      text: t("Har ni gjort en riskbedömning av arbetet det senaste året?", "Have you done a risk assessment of the work in the past year?"),
      action: t("Gör en riskbedömning av arbetet i köket", "Do a risk assessment of the work in the kitchen"),
      why: t("Risker som brännskador, skärsår, halka och tunga lyft ska undersökas och bedömas regelbundet.", "Risks such as burns, cuts, slipping and heavy lifting are to be investigated and assessed regularly."),
      auto: { fact: "risks.done", text: t("Appen ser att riskbedömningen är genomgången det senaste året.", "The app can see that the risk assessment has been reviewed in the past year.") },
      link: { href: "/risks", label: t("Gör riskbedömningen i appen", "Do the risk assessment in the app"), needs: "risks" },
    },
    {
      key: "kok-miljo.policy", priority: 3,
      text: t("Finns en arbetsmiljöpolicy?", "Is there a work environment policy?"),
      action: t("Skriv en arbetsmiljöpolicy", "Write a work environment policy"),
      why: t("Policyn säger hur ni vill ha det på jobbet. Den ska vara skriftlig när ni är tio eller fler.", "The policy says how you want things to be at work. It must be in writing when there are ten or more of you."),
      auto: { fact: "workenv.policy", text: t("Appen ser att policyn är fastställd.", "The app can see that the policy has been adopted.") },
      link: { href: "/workenv/policy", label: t("Skriv policyn med förslaget i appen", "Write the policy with the suggestion in the app"), needs: "workenv" },
    },
    {
      key: "kok-miljo.introduktion", priority: 2,
      text: t("Får nyanställda och extrapersonal en introduktion första passet?", "Do new employees and extra staff get an introduction on their first shift?"),
      action: t("Gör en introduktion för nyanställda och extrapersonal", "Make an introduction for new employees and extra staff"),
      why: t("Den som är ny löper större risk att skadas, särskilt i ett kök.", "Someone who is new runs a greater risk of getting hurt, especially in a kitchen."),
      auto: { fact: "competence.intro", text: t("Appen ser en klar introduktion under Kompetens.", "The app can see a completed introduction under Competence.") },
      link: { href: "/competence", label: t("Bocka av introduktionen under Kompetens", "Tick off the introduction under Competence"), needs: "competence" },
    },
    {
      key: "kok-miljo.unga", priority: 2,
      text: t("Vet ni vilka arbetsuppgifter, maskiner och arbetstider som inte är tillåtna för anställda under 18 år? (Svara Ja om ni inte har några.)", "Do you know which tasks, machines and working hours are not allowed for employees under 18? (Answer Yes if you have none.)"),
      action: t("Ta reda på vad unga under 18 år inte får göra i köket", "Find out what those under 18 may not do in the kitchen"),
      why: t("Det finns särskilda regler för minderåriga, till exempel om vissa maskiner och sena kvällar.", "There are special rules for minors, for example about certain machines and late evenings."),
    },
    {
      key: "kok-miljo.ensamarbete", priority: 2,
      text: t("Har ni bedömt ensamarbete, till exempel vid öppning och stängning?", "Have you assessed working alone, for example when opening and closing?"),
      action: t("Bedöm riskerna med ensamarbete", "Assess the risks of working alone"),
      why: t("Ensamarbete ska bedömas särskilt.", "Working alone is to be assessed specifically."),
    },
    {
      key: "kok-miljo.hot", priority: 2,
      text: t("Finns en rutin för hot och våld från gäster?", "Is there a routine for threats and violence from guests?"),
      action: t("Skriv en rutin för hot och våld", "Write a routine for threats and violence"),
      why: t("Hot och våld ska förebyggas, och personalen ska veta vad de gör.", "Threats and violence are to be prevented, and the staff need to know what to do."),
      auto: { fact: "crisis.adopted", text: t("Appen ser att krisplanen är fastställd. Rutinen för hot, våld och rån finns i den.", "The app can see that the crisis plan is adopted. The routine for threats, violence and robbery is in it.") },
      link: { href: "/crisis", label: t("Gå igenom rutinen under Krisplan", "Go through the routine under Crisis plan"), needs: "crisis" },
    },
    {
      key: "kok-miljo.stress", priority: 2,
      text: t("Har ni pratat om arbetsbelastning, stress och arbetstider det senaste året?", "Have you talked about workload, stress and working hours in the past year?"),
      action: t("Ta upp arbetsbelastningen på ett personalmöte", "Raise the workload at a staff meeting"),
      why: t("Arbetsbelastning och stress hör till arbetsmiljön och ska ses över.", "Workload and stress are part of the work environment and are to be looked over."),
    },
    {
      key: "kok-miljo.rapportering", priority: 2,
      text: t("Vet personalen hur man rapporterar olyckor och tillbud, och när de ska anmälas till Arbetsmiljöverket?", "Do the staff know how to report accidents and near misses, and when they are to be reported to the Work Environment Authority?"),
      action: t("Gå igenom hur man rapporterar olyckor och tillbud", "Go through how to report accidents and near misses"),
      why: t("Tillbud visar risker innan någon skadas. Allvarliga olyckor ska anmälas direkt.", "Near misses show risks before anyone is hurt. Serious accidents are to be reported at once."),
    },
    {
      key: "kok-miljo.uppfoljning", priority: 2,
      text: t("Följer ni upp arbetsmiljöarbetet en gång om året?", "Do you follow up the work environment management once a year?"),
      action: t("Planera en årlig uppföljning av arbetsmiljöarbetet", "Plan a yearly follow-up of the work environment management"),
      why: t("Arbetet ska följas upp varje år, så att det inte glöms bort.", "The work is to be followed up every year, so that it is not forgotten."),
      auto: { fact: "workenv.review", text: t("Appen ser att uppföljningen är gjord det senaste året.", "The app can see that the review has been done in the past year.") },
      link: { href: "/workenv/review", label: t("Gör uppföljningen i appen", "Do the review in the app"), needs: "workenv" },
    },
  ],
};

const fire: GuideArea = {
  slug: "brandskydd",
  name: t("Brandskyddet", "Fire safety"),
  intro: t("Utrustning, kontroller och vad ni gör med gästerna om det brinner.", "Equipment, checks and what you do with the guests if there is a fire."),
  questions: [
    {
      key: "kok-brand.slackare", priority: 1,
      text: t("Finns brandsläckare och brandfilt nära spisen, och vet personalen var de finns?", "Are there a fire extinguisher and a fire blanket near the cooker, and do the staff know where they are?"),
      action: t("Kontrollera brandsläckare och brandfilt vid spisen", "Check the fire extinguisher and fire blanket by the cooker"),
      why: t("Det är grunden i ett bra brandskydd.", "It is the foundation of good fire safety."),
      link: { href: "/fire", label: t("Skriv var utrustningen finns", "Write where the equipment is"), needs: "fire" },
    },
    {
      key: "kok-brand.kontroll", priority: 2,
      text: t("Kontrolleras brandvarnare, släckare och nödutgångar regelbundet?", "Are the smoke detectors, extinguishers and emergency exits checked regularly?"),
      action: t("Börja kontrollera brandvarnare, släckare och nödutgångar varje månad", "Start checking smoke detectors, extinguishers and emergency exits every month"),
      why: t("Fel upptäcks innan det brinner.", "Faults are found before there is a fire."),
      link: { href: "/checks/new?template=brandskydd", label: t("Använd checklistan i appen", "Use the checklist in the app"), needs: "checks" },
    },
    {
      key: "kok-brand.fritos", priority: 1,
      text: t("Vet personalen hur man släcker en brand i fritösen: med lock eller brandfilt, aldrig vatten? (Svara Ja om ni inte har någon fritös.)", "Do the staff know how to put out a fire in the deep fryer: with a lid or a fire blanket, never water? (Answer Yes if you have no deep fryer.)"),
      action: t("Gå igenom hur man släcker en brand i fritösen", "Go through how to put out a fire in the deep fryer"),
      why: t("Vatten i het olja ger en explosionsartad brand.", "Water in hot oil causes an explosive fire."),
    },
    {
      key: "kok-brand.imkanal", priority: 1,
      text: t("Rengörs imkanalen så ofta som kommunen har bestämt, och sparar ni intyget?", "Is the kitchen exhaust duct cleaned as often as the municipality has decided, and do you keep the certificate?"),
      action: t("Ta reda på när imkanalen ska rengöras och boka rengöring", "Find out when the exhaust duct is to be cleaned and book the cleaning"),
      why: t("Fett i imkanalen brinner lätt. Hur ofta den ska rengöras bestämmer kommunen.", "Grease in the exhaust duct burns easily. How often it is to be cleaned is decided by the municipality."),
      link: { href: "/year/new", label: t("Lägg in rengöringen i Året", "Add the cleaning to the annual plan"), needs: "year" },
    },
    {
      key: "kok-brand.utrymning", priority: 1,
      text: t("Vet personalen hur gästerna ska ta sig ut, och var ni samlas?", "Do the staff know how the guests are to get out, and where you assemble?"),
      action: t("Gör en plan för utrymning med gästerna", "Make a plan for evacuation with the guests"),
      why: t("Gästerna känner inte till lokalen och följer personalen.", "The guests do not know the premises and follow the staff."),
      link: { href: "/fire", label: t("Skriv in återsamlingsplatsen", "Write in the assembly point"), needs: "fire" },
    },
    {
      key: "kok-brand.utbildning", priority: 2,
      text: t("Har personalen gått en brandskyddsutbildning eller övat utrymning de senaste tre åren?", "Have the staff had fire safety training or practised evacuation in the last three years?"),
      action: t("Boka en brandskyddsutbildning", "Book fire safety training"),
      why: t("Alla ska veta vad de gör om det brinner.", "Everyone needs to know what to do if there is a fire."),
      auto: { fact: "fire.practice", text: t("Appen ser en övning eller utbildning de senaste tre åren.", "The app can see a drill or training in the last three years.") },
      link: { href: "/fire/drills", label: t("Registrera en övning", "Record a drill"), needs: "fire" },
    },
  ],
};

export const kitchenGuide: GuideArea[] = [responsibility, selfChecks, workEnvironment, fire, documentsArea, appArea];
