/**
 * Guidens frågor i paketet Förskola (docs/forskola.md, där källorna står). Hämtade från förskoleappen.
 * Nycklarna börjar med forskola-, så att de inte krockar med andra pakets frågor, och byts aldrig när
 * frågorna är i bruk. Texterna ska vara enkla och inte låta som en jurist.
 */
import type { GuideArea } from "@/core/guide";
import { appArea } from "../shared/guide";
import { t } from "../types";

const responsibility: GuideArea = {
  slug: "ansvar",
  name: t("Ansvar", "Responsibility"),
  intro: t("Vem ansvarar för vad? Det är grunden för allt annat.", "Who is responsible for what? Everything else builds on that."),
  questions: [
    {
      key: "forskola-ansvar.huvudman", priority: 1,
      text: t("Vet ni vem som är huvudman och ytterst ansvarig för arbetsmiljön?", "Do you know who the governing body is, and who is ultimately responsible for the work environment?"),
      action: t("Skriv ner vem som är huvudman och ansvarig", "Write down who the governing body and the person responsible are"),
      why: t("Arbetsgivaren har alltid ansvaret för arbetsmiljön.", "The employer is always responsible for the work environment."),
    },
    {
      key: "forskola-ansvar.uppgiftsfordelning", priority: 2,
      text: t("Är arbetsmiljöuppgifterna fördelade skriftligt, så att det står vem som gör vad?", "Have the work environment tasks been allocated in writing, so that it says who does what?"),
      action: t("Gör en skriftlig fördelning av arbetsmiljöuppgifterna", "Allocate the work environment tasks in writing"),
      why: t("När någon får uppgifter i arbetsmiljön ska det vara tydligt, och skriftligt om ni är tio eller fler.", "When someone is given work environment tasks it must be clear, and in writing if you are ten or more."),
      auto: { fact: "workenv.tasks", text: t("Appen ser att det finns en uppgiftsfördelning.", "The app can see that there is an allocation of tasks.") },
      link: { href: "/workenv/tasks", label: t("Gör fördelningen i appen", "Make the allocation in the app"), needs: "workenv" },
    },
    {
      key: "forskola-ansvar.skyddsombud", priority: 3,
      text: t("Har ni ett skyddsombud, eller vet ni vilket regionalt skyddsombud ni kan vända er till?", "Do you have a safety representative, or do you know which regional safety representative you can turn to?"),
      action: t("Ta reda på vem som är ert skyddsombud", "Find out who your safety representative is"),
      why: t("Personalen ska kunna vända sig till ett skyddsombud.", "The staff should be able to turn to a safety representative."),
      auto: { fact: "workenv.rep", text: t("Appen ser att skyddsombudet är ifyllt.", "The app can see that the safety representative has been filled in.") },
      link: { href: "/workenv#rep", label: t("Fyll i skyddsombudet i appen", "Fill in the safety representative in the app"), needs: "workenv" },
    },
    {
      key: "forskola-ansvar.brand", priority: 2,
      text: t("Är det bestämt vem som ansvarar för brandskyddet, ni eller hyresvärden?", "Has it been decided who is responsible for fire safety, you or the landlord?"),
      action: t("Skriv ner vem som ansvarar för vad i brandskyddet, tillsammans med hyresvärden", "Write down who is responsible for what in fire safety, together with the landlord"),
      why: t("Både den som äger lokalen och den som använder den har ansvar för brandskyddet.", "Both the owner of the premises and the one using them are responsible for fire safety."),
      auto: { fact: "fire.responsibility", text: t("Appen ser att ansvaret är ifyllt under Brandskydd.", "The app can see that the responsibility has been filled in under Fire safety.") },
      link: { href: "/fire", label: t("Fyll i ansvaret under Brandskydd", "Fill in the responsibility under Fire safety"), needs: "fire" },
    },
  ],
};

const workEnvironment: GuideArea = {
  slug: "arbetsmiljo",
  name: t("Arbetsmiljön", "The work environment"),
  intro: t("Hur ni arbetar med arbetsmiljön varje år.", "How you work with the work environment every year."),
  questions: [
    {
      key: "forskola-miljo.policy", priority: 3,
      text: t("Finns en arbetsmiljöpolicy?", "Is there a work environment policy?"),
      action: t("Skriv en arbetsmiljöpolicy", "Write a work environment policy"),
      why: t("Policyn säger hur ni vill ha det på jobbet. Den är en bra grund även när ni är få.", "The policy says how you want things to be at work. It is a good foundation even when you are few."),
      auto: { fact: "workenv.policy", text: t("Appen ser att policyn är fastställd.", "The app can see that the policy has been adopted.") },
      link: { href: "/workenv/policy", label: t("Skriv den med förslaget i appen", "Write it with the proposal in the app"), needs: "workenv" },
    },
    {
      key: "forskola-miljo.moten", priority: 3,
      text: t("Pratar ni om arbetsmiljön regelbundet, till exempel på personalmötet?", "Do you talk about the work environment regularly, for example at the staff meeting?"),
      action: t("Lägg in arbetsmiljön som stående punkt på personalmötet", "Make the work environment a standing item at the staff meeting"),
      why: t("Personalen ska vara med i arbetet med arbetsmiljön.", "The staff are to take part in the work on the work environment."),
    },
    {
      key: "forskola-miljo.uppfoljning", priority: 2,
      text: t("Följer ni upp arbetsmiljöarbetet en gång om året?", "Do you review the work environment management once a year?"),
      action: t("Planera en årlig uppföljning av arbetsmiljöarbetet", "Plan a yearly review of the work environment management"),
      why: t("Arbetet ska följas upp varje år, så att det inte glöms bort.", "The work is to be reviewed every year, so that it is not forgotten."),
      auto: { fact: "workenv.review", text: t("Appen ser att uppföljningen är gjord det senaste året.", "The app can see that the review has been done in the past year.") },
      link: { href: "/workenv/review", label: t("Gör uppföljningen i appen", "Do the review in the app"), needs: "workenv" },
    },
    {
      key: "forskola-miljo.introduktion", priority: 2,
      text: t("Får nyanställda en introduktion i arbetsmiljön och rutinerna?", "Do new employees get an introduction to the work environment and the routines?"),
      action: t("Gör en introduktion för nyanställda", "Make an introduction for new employees"),
      why: t("Den som är ny löper större risk att skadas.", "Someone who is new runs a greater risk of being injured."),
      auto: { fact: "competence.intro", text: t("Appen ser att någon har en klar introduktion.", "The app can see that someone has a completed introduction.") },
      link: { href: "/competence", label: t("Gör introduktionen under Kompetens", "Do the introduction under Competence"), needs: "competence" },
    },
    {
      key: "forskola-miljo.belastning", priority: 2,
      text: t("Har ni pratat om arbetsbelastning och stress det senaste året?", "Have you talked about workload and stress in the past year?"),
      action: t("Ta upp arbetsbelastningen på ett personalmöte", "Raise the workload at a staff meeting"),
      why: t("Arbetsbelastning och stress hör till arbetsmiljön och ska ses över.", "Workload and stress are part of the work environment and are to be looked over."),
    },
  ],
};

const risks: GuideArea = {
  slug: "risker",
  name: t("Risker", "Risks"),
  intro: t("Vad kan gå fel i arbetet, och vad gör ni åt det?", "What can go wrong in the work, and what do you do about it?"),
  questions: [
    {
      key: "forskola-risker.bedomning", priority: 1,
      text: t("Har ni gjort en riskbedömning av arbetet det senaste året?", "Have you done a risk assessment of the work in the past year?"),
      action: t("Gör en riskbedömning av arbetet", "Do a risk assessment of the work"),
      why: t("Risker ska undersökas och bedömas regelbundet.", "Risks are to be examined and assessed regularly."),
      auto: { fact: "risks.done", text: t("Appen ser att riskbedömningen är genomgången det senaste året.", "The app can see that the risk assessment has been gone through in the past year.") },
      link: { href: "/risks", label: t("Gör riskbedömningen i appen", "Do the risk assessment in the app"), needs: "risks" },
    },
    {
      key: "forskola-risker.lyft", priority: 2,
      text: t("Har ni bedömt tunga lyft och arbetsställningar, till exempel att lyfta barn och sitta på låga stolar?", "Have you assessed heavy lifting and working postures, such as lifting children and sitting on low chairs?"),
      action: t("Bedöm riskerna med lyft och arbetsställningar", "Assess the risks of lifting and working postures"),
      why: t("Det är den vanligaste orsaken till belastningsskador i förskolan.", "It is the most common cause of strain injuries in preschools."),
      link: { href: "/risks", label: t("Frågorna finns i riskbedömningen", "The questions are in the risk assessment"), needs: "risks" },
    },
    {
      key: "forskola-risker.ensamarbete", priority: 2,
      text: t("Har ni bedömt ensamarbete vid öppning och stängning?", "Have you assessed working alone when opening and closing?"),
      action: t("Bedöm riskerna med ensamarbete vid öppning och stängning", "Assess the risks of working alone when opening and closing"),
      why: t("Ensamarbete ska bedömas särskilt.", "Working alone is to be assessed specifically."),
      link: { href: "/risks", label: t("Frågan finns i riskbedömningen", "The question is in the risk assessment"), needs: "risks" },
    },
    {
      key: "forskola-risker.buller", priority: 3,
      text: t("Har ni bedömt buller?", "Have you assessed noise?"),
      action: t("Bedöm riskerna med buller", "Assess the risks of noise"),
      why: t("Buller är vanligt i förskolan och tröttar ut.", "Noise is common in preschools and wears people out."),
      link: { href: "/risks", label: t("Frågan finns i riskbedömningen", "The question is in the risk assessment"), needs: "risks" },
    },
  ],
};

const fire: GuideArea = {
  slug: "brandskydd",
  name: t("Brandskydd och utrymning", "Fire safety and evacuation"),
  intro: t("Utrustning, kontroller och regler som förhindrar brand, och att alla vet vad de gör när larmet går.", "Equipment, checks and rules that prevent fire, and everyone knowing what to do when the alarm sounds."),
  questions: [
    {
      key: "forskola-brand.utrustning", priority: 1,
      text: t("Finns brandsläckare och brandfilt, och vet personalen var de finns?", "Are there fire extinguishers and a fire blanket, and do the staff know where they are?"),
      action: t("Kontrollera brandsläckare och brandfilt", "Check the fire extinguishers and the fire blanket"),
      why: t("Det är grunden i ett bra brandskydd.", "It is the foundation of good fire safety."),
      link: { href: "/fire", label: t("Skriv var utrustningen finns", "Write where the equipment is"), needs: "fire" },
    },
    {
      key: "forskola-brand.kontroll", priority: 2,
      text: t("Kontrolleras brandvarnare, släckare och utrymningsvägar regelbundet?", "Are the smoke detectors, extinguishers and escape routes checked regularly?"),
      action: t("Börja kontrollera brandvarnare, släckare och utrymningsvägar varje månad", "Start checking smoke detectors, extinguishers and escape routes every month"),
      why: t("Fel upptäcks innan det brinner.", "Faults are found before there is a fire."),
      link: { href: "/checks/new?template=forskola-brandskydd", label: t("Använd checklistan i appen", "Use the checklist in the app"), needs: "checks" },
    },
    {
      key: "forskola-brand.ljus", priority: 1,
      text: t("Finns det regler för levande ljus?", "Are there rules for candles?"),
      action: t("Skriv regler för levande ljus", "Write rules for candles"),
      why: t("Levande ljus är vanligt i förskolan och en vanlig orsak till bränder.", "Candles are common in preschools and a common cause of fires."),
      auto: { fact: "fire.rules", text: t("Appen ser att reglerna är skrivna under Brandskydd.", "The app can see that the rules have been written under Fire safety.") },
      link: { href: "/fire", label: t("Skriv reglerna med förslaget i appen", "Write the rules with the proposal in the app"), needs: "fire" },
    },
    {
      key: "forskola-brand.utbildning", priority: 2,
      text: t("Har personalen gått en brandskyddsutbildning de senaste tre åren?", "Have the staff had fire safety training in the last three years?"),
      action: t("Boka en brandskyddsutbildning", "Book fire safety training"),
      why: t("Alla ska veta vad de gör om det brinner.", "Everyone needs to know what to do if there is a fire."),
      link: { href: "/competence", label: t("Lägg in utbildningen under Kompetens", "Add the training under Competence"), needs: "competence" },
    },
    {
      key: "forskola-brand.ovning", priority: 1,
      text: t("Har ni övat utrymning med barnen det senaste året?", "Have you practised evacuation with the children in the past year?"),
      action: t("Planera en utrymningsövning med barnen", "Plan an evacuation drill with the children"),
      why: t("Barnen och personalen ska veta vad de gör när larmet går.", "The children and the staff need to know what to do when the alarm sounds."),
      link: { href: "/fire/drills", label: t("Registrera en övning", "Record a drill"), needs: "fire" },
    },
    {
      key: "forskola-brand.atersamling", priority: 1,
      text: t("Finns en bestämd återsamlingsplats?", "Is there a set assembly point?"),
      action: t("Bestäm en återsamlingsplats", "Decide on an assembly point"),
      why: t("Alla ska samlas på samma ställe, så att ni ser att ingen saknas.", "Everyone is to gather in the same place, so that you can see that nobody is missing."),
      link: { href: "/fire", label: t("Skriv in återsamlingsplatsen", "Write in the assembly point"), needs: "fire" },
    },
    {
      key: "forskola-brand.rakna", priority: 1,
      text: t("Finns ett sätt att räkna in alla barn vid utrymning, till exempel med närvarolistan?", "Is there a way of counting all the children at an evacuation, for example with the attendance list?"),
      action: t("Bestäm hur ni räknar in barnen vid utrymning", "Decide how you count the children at an evacuation"),
      why: t("Ni måste veta att ingen är kvar inne.", "You have to know that nobody is left inside."),
    },
  ],
};

const reporting: GuideArea = {
  slug: "avvikelser",
  name: t("Olyckor och tillbud", "Accidents and near misses"),
  intro: t("Att det som händer blir rapporterat och leder till förbättringar.", "That what happens is reported and leads to improvements."),
  questions: [
    {
      key: "forskola-rapport.rutin", priority: 2,
      text: t("Vet personalen hur man rapporterar olyckor och tillbud?", "Do the staff know how to report accidents and near misses?"),
      action: t("Gå igenom hur man rapporterar olyckor och tillbud", "Go through how to report accidents and near misses"),
      why: t("Tillbud visar risker innan någon skadas.", "Near misses show risks before anyone is hurt."),
      link: { href: "/settings/places", label: t("Skriv ut QR-koden för rapporter", "Print the QR code for reports"), needs: "reports" },
    },
    {
      key: "forskola-rapport.anmalan", priority: 2,
      text: t("Vet ni när en olycka eller ett tillbud ska anmälas till Arbetsmiljöverket?", "Do you know when an accident or a near miss is to be reported to the Swedish Work Environment Authority?"),
      action: t("Ta reda på när olyckor ska anmälas till Arbetsmiljöverket", "Find out when accidents are to be reported to the Swedish Work Environment Authority"),
      why: t("Allvarliga olyckor och tillbud i arbetet ska anmälas utan dröjsmål.", "Serious accidents and near misses at work are to be reported without delay."),
    },
    {
      key: "forskola-rapport.barn", priority: 1,
      text: t("Vet personalen att barns namn och personnummer aldrig skrivs i appen?", "Do the staff know that children's names and personal identity numbers are never written in the app?"),
      action: t("Gå igenom med personalen att barn skrivs som barn A och barn B", "Go through with the staff that children are written as child A and child B"),
      why: t("Appen sparar aldrig uppgifter om barn. Namnen hör hemma på papper, inlåst på förskolan.", "The app never stores details about children. The names belong on paper, locked away at the preschool."),
    },
    {
      key: "forskola-rapport.forsakring", priority: 3,
      text: t("Vet ni hur ni gör med försäkringen när ett barn skadar sig?", "Do you know what to do about the insurance when a child is injured?"),
      action: t("Ta reda på hur förskolans försäkring fungerar när ett barn skadar sig", "Find out how the preschool's insurance works when a child is injured"),
      why: t("Vårdnadshavarna frågar ofta, och då är det bra att veta direkt.", "The guardians often ask, and then it is good to know straight away."),
    },
  ],
};

const children: GuideArea = {
  slug: "barnens-trygghet",
  name: t("Barnens trygghet", "The children's safety"),
  intro: t("Planer och rutiner som skyddar barnen.", "Plans and routines that protect the children."),
  questions: [
    {
      key: "forskola-trygghet.plan", priority: 1,
      text: t("Finns en plan mot kränkande behandling för i år?", "Is there a plan against degrading treatment for this year?"),
      action: t("Gör årets plan mot kränkande behandling", "Make this year's plan against degrading treatment"),
      why: t("Huvudmannen ska se till att en ny plan görs varje år.", "The governing body must make sure that a new plan is made every year."),
      auto: { fact: "abuse.plan", text: t("Appen ser att årets plan är fastställd.", "The app can see that this year's plan has been adopted.") },
      link: { href: "/abuse/plan", label: t("Gör planen med förslaget i appen", "Make the plan with the proposal in the app"), needs: "abuse" },
    },
    {
      key: "forskola-trygghet.anmalan", priority: 1,
      text: t("Vet personalen vad de gör när ett barn kan ha blivit kränkt, och när rektorn ska få veta?", "Do the staff know what to do when a child may have been subjected to degrading treatment, and when the head teacher is to be told?"),
      action: t("Gå igenom rutinen för kränkande behandling med personalen", "Go through the routine for degrading treatment with the staff"),
      why: t("All personal ska motverka kränkningar och se till att de tas om hand. Rektorn ska få veta när det är allvarligt, har hänt flera gånger eller när någon i personalen är inblandad.", "All staff must counteract degrading treatment and make sure it is dealt with. The head teacher is to be told when it is serious, has happened several times or when a member of staff is involved."),
      link: { href: "/abuse", label: t("Så gör ni, och rapporten, finns under Kränkningar", "What to do, and the report, are under Degrading treatment"), needs: "abuse" },
    },
    {
      key: "forskola-trygghet.forsvunnet", priority: 1,
      text: t("Finns en rutin för vad ni gör om ett barn försvinner?", "Is there a routine for what you do if a child goes missing?"),
      action: t("Gör en rutin för försvunnet barn", "Make a routine for a missing child"),
      why: t("I en kris ska ingen behöva tänka ut vad man gör.", "In a crisis, nobody should have to work out what to do."),
      auto: { fact: "crisis.adopted", text: t("Appen ser att krisplanen är fastställd. Rutinen för ett barn som saknas finns i den.", "The app can see that the crisis plan is adopted. The routine for a missing child is in it.") },
      link: { href: "/crisis", label: t("Gå igenom rutinen under Krisplan", "Go through the routine under Crisis plan"), needs: "crisis" },
    },
    {
      key: "forskola-trygghet.krisplan", priority: 2,
      text: t("Finns en krisplan med telefonlista?", "Is there a crisis plan with a phone list?"),
      action: t("Gör en krisplan med telefonlista", "Make a crisis plan with a phone list"),
      why: t("I en kris ska ingen behöva leta efter nummer.", "In a crisis, nobody should have to look for numbers."),
      auto: { fact: "crisis.adopted", text: t("Appen ser att krisplanen är fastställd det senaste året.", "The app can see that the crisis plan has been adopted in the past year.") },
      link: { href: "/crisis", label: t("Öppna krisplanen", "Open the crisis plan"), needs: "crisis" },
    },
    {
      key: "forskola-trygghet.gard", priority: 2,
      text: t("Kontrolleras gården och lekredskapen regelbundet?", "Are the yard and the play equipment checked regularly?"),
      action: t("Börja kontrollera gården och lekredskapen", "Start checking the yard and the play equipment"),
      why: t("Trasiga redskap är en vanlig orsak till skador.", "Broken equipment is a common cause of injuries."),
      link: { href: "/checks/new?template=forskola-garden", label: t("Använd checklistan i appen", "Use the checklist in the app"), needs: "checks" },
    },
    {
      key: "forskola-trygghet.besiktning", priority: 3,
      text: t("Besiktigas lekredskapen en gång om året?", "Is the play equipment inspected once a year?"),
      action: t("Boka en besiktning av lekredskapen", "Book an inspection of the play equipment"),
      why: t("En besiktning varje år rekommenderas i standarden för lekredskap.", "An inspection every year is recommended in the standard for play equipment."),
      link: { href: "/year/new", label: t("Lägg in besiktningen i Året", "Add the inspection to the annual plan"), needs: "year" },
    },
    {
      key: "forskola-trygghet.utflykt", priority: 2,
      text: t("Har ni en checklista inför utflykter, och har ni gått igenom riskerna där ni brukar gå?", "Do you have a checklist before excursions, and have you gone through the risks where you usually go?"),
      action: t("Lägg in era utflyktsmål, och använd kontrollen före avfärd", "Add your destinations, and use the check before leaving"),
      why: t("Man glömmer lätt något när barnen ska iväg.", "It is easy to forget something when the children are going out."),
      auto: { fact: "excursions.sites", text: t("Appen ser att ni har lagt in utflyktsmål.", "The app can see that you have added destinations.") },
      link: { href: "/excursions", label: t("Utflyktsmålen och kontrollen före avfärd finns under Utflykter", "The destinations and the check before leaving are under Excursions"), needs: "excursions" },
    },
    {
      key: "forskola-trygghet.vikarier", priority: 2,
      text: t("Får vikarier en introduktion första dagen?", "Do substitutes get an introduction on their first day?"),
      action: t("Gör en introduktion för vikarier", "Make an introduction for substitutes"),
      why: t("Vikarien känner inte till era rutiner.", "The substitute does not know your routines."),
      auto: { fact: "competence.qr", text: t("Appen ser att vikarier kan gå igenom introduktionen via QR-koden.", "The app can see that substitutes can go through the introduction through the QR code.") },
      link: { href: "/competence#intro-qr", label: t("Slå på introduktionen via QR-kod under Kompetens", "Turn on the introduction through QR code under Competence"), needs: "competence" },
    },
  ],
};

export const preschoolGuide: GuideArea[] = [responsibility, workEnvironment, risks, fire, reporting, children, appArea];
