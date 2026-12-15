/**
 * Modulens egna kravlistor, som gäller alla företag med anställda. Kraven är skrivna med egna ord och
 * kontrollerade mot källan (docs/revision.md). Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { ComplianceContent, RequirementList } from "./content";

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

export const DEFAULT_CONTENT: ComplianceContent = { lists: [sam] };
