/**
 * Modulens egna kravlistor: arbetsmiljöarbetet, som gäller alla med anställda, och ISO 9001, som företaget
 * väljer. Kraven är skrivna med egna ord, med källorna i docs/revision.md. Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { AgendaPoint, ComplianceContent, RequirementList } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

/**
 * Systematiskt arbetsmiljöarbete enligt AFS 2023:1, 6–15 §§. Det som ska vara skriftligt vid tio eller
 * fler arbetstagare står i kravets hjälptext.
 */
const sam: RequirementList = {
  key: "sam",
  name: t("Systematiskt arbetsmiljöarbete", "Systematic work environment management"),
  short: t("Det Arbetsmiljöverket frågar efter vid en inspektion. Gäller alla som har anställda.", "What the Work Environment Authority asks for at an inspection. Applies to everyone with employees."),
  source: t("Arbetsmiljöverkets föreskrifter AFS 2023:1, Systematiskt arbetsmiljöarbete – grundläggande skyldigheter för dig med arbetsgivaransvar.", "The Swedish Work Environment Authority's provisions AFS 2023:1, Systematic work environment management – basic obligations for those with employer responsibility."),
  groups: [
    {
      title: t("Organisera arbetet", "Organise the work"),
      items: [
        {
          key: "sam.medverkan", ref: "6 §", evidence: ["workenv.rep"],
          text: t("Arbetstagarna och skyddsombudet får vara med i arbetsmiljöarbetet.", "The employees and the safety representative can take part in the work environment management."),
          help: t("Till exempel att arbetsmiljön är en stående punkt på personalmötet, och att skyddsombudet är med på skyddsronden.", "For example that the work environment is a standing item at the staff meeting, and that the safety representative takes part in the safety inspection."),
        },
        {
          key: "sam.policy", ref: "7 §", evidence: ["workenv.policy"],
          text: t("Det finns en arbetsmiljöpolicy som säger hur ni vill ha det på jobbet.", "There is a work environment policy that says how you want things to be at work."),
          help: t("Skriftlig om ni är tio eller fler.", "In writing if there are ten or more of you."),
        },
        {
          key: "sam.rutiner", ref: "8 §", evidence: ["year.activities", "documents.register"],
          text: t("Det finns rutiner för arbetsmiljöarbetet: när och hur det görs, vem som ser till det och vilka som är med.", "There are procedures for the work environment management: when and how it is done, who sees to it and who takes part."),
          help: t("Skriftliga om ni är tio eller fler. Det som är inlagt i Året visar när och vem.", "In writing if there are ten or more of you. What is in the annual plan shows when and who."),
        },
        {
          key: "sam.uppgifter", ref: "9 §", evidence: ["workenv.tasks"],
          text: t("Uppgifterna i arbetsmiljöarbetet är fördelade på personer som har befogenheter, resurser och kunskaper för dem.", "The tasks in the work environment management are assigned to people who have the authority, resources and knowledge for them."),
          help: t("Skriftlig om ni är tio eller fler.", "In writing if there are ten or more of you."),
        },
        {
          key: "sam.kunskaper", ref: "10 §", evidence: ["competence.intro", "competence.records"],
          text: t("Alla har de kunskaper om arbetet och riskerna som behövs, och nya får en introduktion.", "Everyone has the knowledge of the work and the risks that is needed, and new people get an introduction."),
        },
        {
          key: "sam.instruktioner", ref: "10 §", evidence: ["documents.register"],
          text: t("Det finns skriftliga instruktioner för arbeten med allvarliga risker.", "There are written instructions for work with serious risks."),
          help: t("Instruktionerna ska passa dem som ska läsa dem, och hållas aktuella. Finns inga sådana arbeten hos er gäller kravet inte.", "The instructions must suit those who are to read them, and be kept up to date. If you have no such work, the requirement does not apply."),
        },
      ],
    },
    {
      title: t("Undersöka, bedöma och åtgärda", "Investigate, assess and act"),
      items: [
        {
          key: "sam.undersokning", ref: "11 §", evidence: ["checks.done"],
          text: t("Arbetsmiljön undersöks regelbundet, till exempel med skyddsronder.", "The work environment is investigated regularly, for example with safety inspections."),
        },
        {
          key: "sam.riskbedomning", ref: "11 §", evidence: ["risks.assessment"],
          text: t("Riskerna bedöms skriftligt, och det står vilka som är allvarliga. Det görs också inför ändringar i verksamheten.", "The risks are assessed in writing, and it says which ones are serious. This is also done before changes in the business."),
          help: t("Riskbedömningen ska alltid vara skriftlig, oavsett hur många ni är.", "The risk assessment must always be in writing, however many you are."),
        },
        {
          key: "sam.utredning", ref: "12 §", evidence: ["reports.handling"],
          text: t("Ohälsa, olyckor och allvarliga tillbud utreds, så att det inte händer igen.", "Ill health, accidents and serious near misses are investigated, so that it does not happen again."),
        },
        {
          key: "sam.atgarder", ref: "13 §", evidence: ["compliance.plan"],
          text: t("Det som behöver göras görs direkt eller så snart det går. Resten står i en skriftlig handlingsplan med när och vem, och det som är gjort kontrolleras.", "What needs doing is done at once or as soon as possible. The rest is in a written action plan with when and who, and what has been done is checked."),
        },
      ],
    },
    {
      title: t("Följa upp", "Follow up"),
      items: [
        {
          key: "sam.uppfoljning", ref: "14 §", evidence: ["workenv.review"],
          text: t("Arbetsmiljöarbetet följs upp varje år, och brister i det rättas till.", "The work environment management is reviewed every year, and shortcomings in it are put right."),
          help: t("Skriftlig om ni är tio eller fler.", "In writing if there are ten or more of you."),
        },
        {
          key: "sam.foretagshalsovard", ref: "15 §",
          text: t("Ni anlitar företagshälsovård eller annan sakkunnig hjälp när kunskapen inte räcker i den egna verksamheten.", "You engage occupational health services or other expert help when the knowledge within your own business is not enough."),
          help: t("Appen kan inte se det här. Skriv i den egna bedömningen vem ni anlitar, eller att ni klarar det själva.", "The app cannot see this. Write in your own judgement whom you engage, or that you manage it yourselves."),
        },
      ],
    },
  ],
};

/**
 * ISO 9001:2026 (SS-EN ISO 9001:2026), avsnitt 4–10. Avsnittens nummer och rubriker följer standardens
 * innehållsförteckning. Kraven är sammanfattade med egna ord och ersätter inte standarden: dess text gäller
 * (docs/revision.md). Listan är ett val: den är för företag som arbetar mot standarden.
 */
const iso9001: RequirementList = {
  key: "iso9001",
  optional: true,
  name: t("ISO 9001:2026", "ISO 9001:2026"),
  short: t("Standarden för kvalitetsledning, avsnitt för avsnitt. För er som arbetar mot ett certifikat, eller har kunder som frågar efter det.", "The quality management standard, clause by clause. For those working towards a certificate, or with customers who ask for it."),
  source: t("SS-EN ISO 9001:2026, Ledningssystem för kvalitet – Krav. Kraven är sammanfattade med egna ord: standardens text gäller, och standarden köps hos SIS.", "ISO 9001:2026, Quality management systems – Requirements. The requirements are summarised in our own words: the text of the standard applies, and the standard is bought from ISO or your national standards body."),
  groups: [
    {
      title: t("4 Organisationens förutsättningar", "4 Context of the organization"),
      items: [
        {
          key: "iso9001.forutsattningar", ref: "4.1",
          text: t("Ni har tänkt igenom vad i omvärlden och i den egna verksamheten som påverkar er förmåga att leverera det ni lovar, och ni följer hur det ändras.", "You have thought through what in the world around you and in your own business affects your ability to deliver what you promise, and you follow how it changes."),
          help: t("Klimatförändringar ska finnas med i bedömningen.", "Climate change is to be part of the assessment."),
        },
        {
          key: "iso9001.intressenter", ref: "4.2",
          text: t("Ni vet vilka som har krav och förväntningar på er (kunder, ägare, anställda, myndigheter), vilka kraven är, och vilka av dem ledningssystemet tar hand om.", "You know who has requirements and expectations of you (customers, owners, employees, authorities), what the requirements are, and which of them the management system deals with."),
        },
        {
          key: "iso9001.omfattning", ref: "4.3",
          text: t("Det står vad ledningssystemet omfattar: vilka produkter, tjänster och platser.", "It says what the management system covers: which products, services and sites."),
          help: t("Ett krav i standarden som inte går att tillämpa hos er ska vara motiverat. Använd Gäller inte i den egna bedömningen, och skriv varför.", "A requirement in the standard that cannot be applied in your business must be justified. Use Does not apply in your own judgement, and write why."),
        },
        {
          key: "iso9001.processer", ref: "4.4",
          text: t("Ni har bestämt vilka processer som behövs, hur de hänger ihop, vem som ansvarar för dem och hur ni ser att de fungerar.", "You have decided which processes are needed, how they fit together, who is responsible for them and how you see that they work."),
        },
      ],
    },
    {
      title: t("5 Ledarskap", "5 Leadership"),
      items: [
        {
          key: "iso9001.ledning", ref: "5.1",
          text: t("Ledningen tar ansvar för att ledningssystemet fungerar, håller kundens krav i fokus, och främjar en kultur där kvalitet och etiskt beteende är viktigt.", "The management takes responsibility for the management system working, keeps the customer's requirements in focus, and promotes a culture where quality and ethical behaviour matter."),
          help: t("Kvalitetskultur och etiskt beteende är nytt i 2026 års utgåva.", "Quality culture and ethical behaviour are new in the 2026 edition."),
        },
        {
          key: "iso9001.policy", ref: "5.2",
          text: t("Det finns en kvalitetspolicy som passar verksamheten och dess inriktning, och som alla i företaget känner till.", "There is a quality policy that suits the business and its direction, and that everyone in the company knows."),
        },
        {
          key: "iso9001.roller", ref: "5.3",
          text: t("Det är bestämt vem som har vilket ansvar och vilka befogenheter i ledningssystemet, och det är känt i företaget.", "It has been decided who has which responsibility and authority in the management system, and it is known in the company."),
        },
      ],
    },
    {
      title: t("6 Planering", "6 Planning"),
      items: [
        {
          key: "iso9001.risker", ref: "6.1",
          text: t("Ni har bestämt vilka risker och möjligheter som kan påverka resultatet, och planerat vad ni gör åt riskerna och hur ni tar vara på möjligheterna.", "You have determined which risks and opportunities can affect the result, and planned what you do about the risks and how you make use of the opportunities."),
          help: t("I 2026 års utgåva står risker (6.1.2) och möjligheter (6.1.3) var för sig. Riskbedömningen under Risker gäller arbetsmiljön, och räknas inte som underlag här.", "In the 2026 edition, risks (6.1.2) and opportunities (6.1.3) are separate. The risk assessment under Risks concerns the work environment, and does not count as evidence here."),
        },
        {
          key: "iso9001.mal", ref: "6.2",
          text: t("Det finns mätbara mål för kvaliteten, och det står vad som ska göras, av vem, när, och hur resultatet följs upp.", "There are measurable quality objectives, and it says what is to be done, by whom, when, and how the result is followed up."),
        },
        {
          key: "iso9001.andringar", ref: "6.3", evidence: ["changes.handled"],
          text: t("Ändringar i ledningssystemet planeras: syftet, följderna, vem som gör vad, och hur ni ser att ändringen fungerade.", "Changes to the management system are planned: the purpose, the consequences, who does what, and how you see that the change worked."),
        },
      ],
    },
    {
      title: t("7 Stöd", "7 Support"),
      items: [
        {
          key: "iso9001.resurser", ref: "7.1",
          text: t("Ni har de människor, lokaler, maskiner och den arbetsmiljö som behövs för att leverera det kunden har beställt.", "You have the people, premises, machines and working environment needed to deliver what the customer has ordered."),
        },
        {
          key: "iso9001.matning", ref: "7.1.5", evidence: ["equipment.checked"],
          text: t("Mätverktyg som används för att visa att något uppfyller kraven kalibreras eller kontrolleras med bestämda mellanrum, och det går att se om de är godkända.", "Measuring tools used to show that something meets the requirements are calibrated or verified at set intervals, and it can be seen whether they are approved."),
        },
        {
          key: "iso9001.kunskap", ref: "7.1.6",
          text: t("Den kunskap som verksamheten behöver är bevarad och tillgänglig, så att den inte försvinner med en person.", "The knowledge the business needs is preserved and available, so that it does not disappear with one person."),
        },
        {
          key: "iso9001.kompetens", ref: "7.2", evidence: ["competence.records"],
          text: t("Ni vet vilken kompetens som behövs, ser till att personalen har den, och kan visa det.", "You know which competence is needed, make sure the staff have it, and can show it."),
        },
        {
          key: "iso9001.medvetenhet", ref: "7.3",
          text: t("Alla känner till kvalitetspolicyn och målen, hur de själva bidrar, och vad det innebär om kraven inte följs.", "Everyone knows the quality policy and the objectives, how they themselves contribute, and what it means if the requirements are not followed."),
        },
        {
          key: "iso9001.kommunikation", ref: "7.4",
          text: t("Det är bestämt vad som ska kommuniceras om ledningssystemet: när, till vem och hur.", "It has been decided what is to be communicated about the management system: when, to whom and how."),
        },
        {
          key: "iso9001.dokument", ref: "7.5", evidence: ["documents.register"],
          text: t("Dokumenten som behövs finns, går att känna igen (titel, datum, version), granskas och godkänns, och rätt version finns där den behövs.", "The documents needed exist, can be identified (title, date, version), are reviewed and approved, and the right version is available where it is needed."),
        },
      ],
    },
    {
      title: t("8 Verksamhet", "8 Operation"),
      items: [
        {
          key: "iso9001.styrning", ref: "8.1",
          text: t("Arbetet planeras och styrs så att kraven på produkter och tjänster uppfylls, också det som andra gör åt er.", "The work is planned and controlled so that the requirements for products and services are met, including what others do for you."),
        },
        {
          key: "iso9001.kundkrav", ref: "8.2",
          text: t("Ni tar reda på vad kunden kräver, kontrollerar att ni kan leverera det innan ni lovar något, och tar hand om ändringar.", "You find out what the customer requires, check that you can deliver it before you promise anything, and deal with changes."),
        },
        {
          key: "iso9001.reklamationer", ref: "8.2.1", evidence: ["reports.complaints"],
          text: t("Ni har ett bestämt sätt att ta emot synpunkter och reklamationer från kunder, och att svara på dem.", "You have a set way of receiving views and complaints from customers, and of answering them."),
        },
        {
          key: "iso9001.utveckling", ref: "8.3",
          text: t("Konstruktion och utveckling av produkter och tjänster planeras, granskas och kontrolleras, och ändringar hålls under uppsikt.", "Design and development of products and services are planned, reviewed and controlled, and changes are kept under control."),
          help: t("Utvecklar ni inget eget gäller kravet inte. Skriv varför i den egna bedömningen.", "If you develop nothing of your own, the requirement does not apply. Write why in your own judgement."),
        },
        {
          key: "iso9001.leverantorer", ref: "8.4", evidence: ["suppliers.reviewed", "deliveries.checked"],
          text: t("Ni väljer och bedömer leverantörer efter bestämda kriterier, följer upp hur de sköter sig, och talar om för dem vad ni kräver.", "You select and assess suppliers against set criteria, follow up how they perform, and tell them what you require."),
        },
        {
          key: "iso9001.produktion", ref: "8.5",
          text: t("Arbetet utförs under styrda förhållanden: instruktioner finns där de behövs, det går att spåra vad som är gjort, och kundens och leverantörers egendom tas om hand.", "The work is carried out under controlled conditions: instructions exist where they are needed, what has been done can be traced, and property belonging to customers and suppliers is looked after."),
        },
        {
          key: "iso9001.frislappning", ref: "8.6",
          text: t("Inget lämnas till kunden innan det är kontrollerat mot kraven, och det går att se vem som godkände det.", "Nothing is released to the customer before it has been checked against the requirements, and it can be seen who approved it."),
        },
        {
          key: "iso9001.avvikande", ref: "8.7", evidence: ["reports.handling"],
          text: t("Det som inte uppfyller kraven tas om hand så att det inte används eller levereras av misstag, och det skrivs ner vad som gjordes.", "What does not meet the requirements is dealt with so that it is not used or delivered by mistake, and what was done is written down."),
        },
      ],
    },
    {
      title: t("9 Utvärdering av prestanda", "9 Performance evaluation"),
      items: [
        {
          key: "iso9001.overvakning", ref: "9.1",
          text: t("Ni har bestämt vad som ska mätas och följas upp, hur och när, och ni analyserar resultaten.", "You have decided what is to be measured and followed up, how and when, and you analyse the results."),
        },
        {
          key: "iso9001.kundnojdhet", ref: "9.1.2",
          text: t("Ni följer upp hur nöjda kunderna är med det ni levererar.", "You follow up how satisfied the customers are with what you deliver."),
          help: t("Till exempel kundsamtal, enkäter, återkommande beställningar och reklamationer.", "For example customer conversations, surveys, repeat orders and complaints."),
        },
        {
          key: "iso9001.internrevision", ref: "9.2",
          text: t("Ni gör interna revisioner med planerade mellanrum, efter ett revisionsprogram, och resultatet rapporteras till ledningen.", "You carry out internal audits at planned intervals, following an audit programme, and the result is reported to the management."),
        },
        {
          key: "iso9001.genomgang", ref: "9.3", evidence: ["compliance.review"],
          text: t("Ledningen går igenom ledningssystemet med planerade mellanrum, med bestämda underlag, och besluten skrivs ner.", "The management reviews the management system at planned intervals, with set inputs, and the decisions are written down."),
        },
      ],
    },
    {
      title: t("10 Förbättringar", "10 Improvement"),
      items: [
        {
          key: "iso9001.forbattring", ref: "10.1", evidence: ["compliance.plan"],
          text: t("Ni letar efter förbättringar i det ni mäter, analyserar och kommer fram till i ledningens genomgång, och genomför dem.", "You look for improvements in what you measure, analyse and conclude in the management review, and carry them out."),
        },
        {
          key: "iso9001.korrigerande", ref: "10.2", evidence: ["reports.handling", "compliance.plan"],
          text: t("När något har blivit fel rättar ni till det, tar reda på orsaken, gör något åt den så att det inte händer igen, och kontrollerar att det hjälpte.", "When something has gone wrong you put it right, find the cause, do something about it so that it does not happen again, and check that it helped."),
        },
      ],
    },
  ],
};

/**
 * Dagordningen i ledningens genomgång. Punkterna följer det som ISO 9001:2026 räknar upp som underlag till
 * genomgången (avsnitt 9.3.2), skrivet med egna ord: nytt mot 2015 är ändrade krav och förväntningar, och
 * att risker och möjligheter följs upp var för sig. Arbetsmiljön och brandskyddet är med som en egen punkt.
 * Källorna står i docs/revision.md. Nycklarna byts aldrig när de är i bruk: protokollen sparas med dem.
 */
const review: AgendaPoint[] = [
  {
    key: "forra", show: "previous", evidence: ["compliance.plan"],
    title: t("Sedan förra genomgången", "Since the last review"),
    help: t("Blev besluten från förra gången gjorda? Det som inte är klart tar ni upp igen.", "Were the decisions from last time carried out? What is not done is raised again."),
  },
  {
    key: "forandringar",
    title: t("Förändringar som påverkar oss", "Changes that affect us"),
    help: t("Har något ändrats hos er eller omkring er: nya tjänster eller produkter, ny personal, nya lokaler, marknaden eller ekonomin? Vad betyder det för hur ni arbetar?", "Has anything changed with you or around you: new services or products, new staff, new premises, the market or the finances? What does it mean for how you work?"),
  },
  {
    key: "intressenter",
    title: t("Nya krav och förväntningar", "New requirements and expectations"),
    help: t("Har kunderna, myndigheterna, ägarna, personalen eller andra som berörs fått nya krav eller förväntningar på er? Nya lagar räknas hit.", "Have the customers, the authorities, the owners, the staff or others concerned got new requirements or expectations of you? New laws count here."),
  },
  {
    key: "kunder", evidence: ["reports.complaints"],
    title: t("Kunderna", "The customers"),
    help: t("Vad säger kunderna? Klagomål och reklamationer, beröm, och om kunderna kommer tillbaka.", "What do the customers say? Complaints, praise, and whether the customers come back."),
  },
  {
    key: "mal",
    title: t("Målen", "The objectives"),
    help: t("Nådde ni målen som sattes förra gången? Vilka mål gäller till nästa genomgång?", "Did you reach the objectives set last time? Which objectives apply until the next review?"),
  },
  {
    key: "avvikelser", evidence: ["reports.handling"],
    title: t("Avvikelser och åtgärder", "Deviations and actions"),
    help: t("Vad har gått fel, och kommer samma sak tillbaka? Hjälpte det ni gjorde åt det?", "What has gone wrong, and does the same thing come back? Did what you did about it help?"),
  },
  {
    key: "kontroller", evidence: ["checks.done", "logs.kept", "equipment.checked"],
    title: t("Kontroller och mätningar", "Checks and measurements"),
    help: t("Fungerar arbetet som det ska, och blir det ni levererar rätt? Görs kontrollerna och ronderna i tid, och vad visar de? Är utrustningen kontrollerad och kalibrerad?", "Does the work function as it should, and is what you deliver right? Are the checks and rounds done on time, and what do they show? Is the equipment checked and calibrated?"),
  },
  {
    key: "revisioner", show: "lists",
    title: t("Revisioner och krav", "Audits and requirements"),
    help: t("Vad kom fram vid interna och externa revisioner och vid tillsyn? Hur ser läget ut i kravlistorna?", "What came out of internal and external audits and inspections? What is the status in the requirement lists?"),
  },
  {
    key: "leverantorer", evidence: ["suppliers.reviewed", "deliveries.checked"],
    title: t("Leverantörerna", "The suppliers"),
    help: t("Levererar de viktigaste leverantörerna det ni behöver, i tid och med rätt kvalitet?", "Do the most important suppliers deliver what you need, on time and with the right quality?"),
  },
  {
    key: "resurser", evidence: ["competence.records", "competence.intro"],
    title: t("Resurser och kompetens", "Resources and competence"),
    help: t("Har ni de personer, den kompetens, den utrustning och den tid som behövs? Vad behövs det kommande året?", "Do you have the people, the competence, the equipment and the time that is needed? What is needed in the coming year?"),
  },
  {
    key: "risker", evidence: ["risks.assessment"],
    title: t("Riskerna", "The risks"),
    help: t("Hjälpte det ni gjorde åt riskerna? Har det kommit nya risker?", "Did what you did about the risks help? Have new risks appeared?"),
  },
  {
    key: "mojligheter",
    title: t("Möjligheterna", "The opportunities"),
    help: t("Gav det ni satsade på det ni hoppades? Finns det nya möjligheter att ta vara på?", "Did what you invested in give what you hoped for? Are there new opportunities to make use of?"),
  },
  {
    key: "arbetsmiljo", evidence: ["workenv.review", "fire.practice"],
    title: t("Arbetsmiljö och brandskydd", "Work environment and fire safety"),
    help: t("Hur mår personalen? Olyckor och tillbud, sjukfrånvaro, och om arbetsmiljöarbetet och brandskyddet följs upp.", "How are the staff doing? Accidents and near misses, sick leave, and whether the work environment management and the fire safety are followed up."),
  },
  {
    key: "arbetssatt", evidence: ["documents.register", "year.activities"],
    title: t("Dokument och arbetssätt", "Documents and ways of working"),
    help: t("Är policyn, rutinerna och instruktionerna aktuella? Görs det som ska göras under året?", "Are the policy, the routines and the instructions up to date? Is what is to be done during the year carried out?"),
  },
  {
    key: "forbattringar",
    title: t("Förbättringar", "Improvements"),
    help: t("Vad ska ni bli bättre på till nästa gång? Skriv det som beslut, så hamnar det i handlingsplanen.", "What are you going to improve by next time? Write it as decisions, and it ends up in the action plan."),
  },
];

export const DEFAULT_CONTENT: ComplianceContent & { review: AgendaPoint[] } = { lists: [sam, iso9001], review };
