/**
 * Paketet Förskola: för små fristående förskolor, där en eller två personer sköter systemet. Arbetsmiljön,
 * brandskyddet, gården, krisplanen och det kommunen frågar efter vid tillsyn. Bara innehåll, hämtat från
 * förskoleappen. Källorna står i docs/forskola.md.
 *
 * Inga uppgifter om barn sparas: paketet slår på spärren mot namn, och barn skrivs som barn A och barn B.
 */
import { DEFAULT_CONTENT as COMPETENCE } from "@/modules/competence/defaults";
import { DEFAULT_CONTENT as FIRE } from "@/modules/fire/defaults";
import { t, type AppPack } from "../types";
import { preschoolChecklists } from "./checks";
import { inspectionList } from "./compliance";
import { preschoolCrisis } from "./crisis";
import { preschoolGuide } from "./guide";
import { reports } from "./reports";
import { preschoolRisks } from "./risks";

const skill = (key: string) => COMPETENCE.skills.find((s) => s.key === key)!;
const drill = (key: string) => FIRE.drill.find((d) => d.key === key)!;
/** Introduktionens punkter som gäller alla arbetsplatser. Maskiner och skyddsutrustning hör inte hemma i en förskola. */
const intro = COMPETENCE.intro.filter((p) => p.key !== "maskiner" && p.key !== "skyddsutrustning");

export const preschool: AppPack = {
  key: "preschool",
  name: t("Förskola", "Preschool"),
  short: t("Fristående förskola: arbetsmiljö, brandskydd, gården, krisplan och det kommunen frågar efter vid tillsyn. Inga uppgifter om barn sparas.", "Independent preschool: work environment, fire safety, the yard, crisis plan and what the municipality asks for at an inspection. No details about children are stored."),
  modules: ["reports", "abuse", "excursions", "checks", "risks", "workenv", "fire", "crisis", "competence", "compliance", "documents", "year"],
  guide: preschoolGuide,
  privacy: {
    note: t("Skriv inga namn på barn och ta inga bilder på barn. Skriv barn A och barn B.", "Do not write children's names and do not take pictures of children. Write child A and child B."),
    names: {
      word: t("barn", "child"),
      ask: t("Är det ett barn? Skriv barn A i stället. Är det en vuxen kan namnet stå kvar.", "Is it a child? Write child A instead. If it is an adult, the name can stay."),
    },
  },
  content: {
    reports,
    risks: { areas: preschoolRisks },
    checks: { templates: preschoolChecklists },
    compliance: { lists: [inspectionList] },
    crisis: preschoolCrisis,
    /**
     * Levande ljus är den vanligaste brandrisken i en förskola (förslaget kommer från förskoleappen). Vid en
     * utrymningsövning räknas barnen in med närvarolistan.
     */
    fire: {
      rules: t(
        [
          "Levande ljus tänds bara när en vuxen är i rummet hela tiden.",
          "Ljusen står i stabila ljusstakar på ett underlag som inte brinner, långt från gardiner och papper.",
          "Barnen tänder aldrig ljus själva, och tändstickor förvaras där barnen inte når dem.",
          "Den som går sist ur rummet släcker ljusen.",
          "Vid samling och fest: en vuxen har ansvar för ljusen och vet var brandfilten finns.",
          "Inget brännbart står mot husväggen eller i utrymningsvägarna.",
          "Den som går sist kontrollerar att spis, kaffebryggare och torkskåp är avstängda.",
        ].join("\n"),
        [
          "Candles are only lit when an adult is in the room the whole time.",
          "The candles stand in stable holders on a surface that does not burn, far from curtains and paper.",
          "The children never light candles themselves, and matches are kept where the children cannot reach them.",
          "The last person to leave the room puts the candles out.",
          "At gatherings and parties: one adult is responsible for the candles and knows where the fire blanket is.",
          "Nothing flammable stands against the outside wall or in the escape routes.",
          "The last person to leave checks that the cooker, coffee maker and drying cabinet are switched off.",
        ].join("\n"),
      ),
      drill: [
        drill("larm"), drill("lokaler"), drill("dorrar"), drill("vagar"),
        { key: "narvarolista", label: t("Närvarolistan kom med ut", "The attendance list was brought out") },
        { key: "rakna-barn", label: t("Alla barn och vuxna räknades in vid återsamlingsplatsen", "All children and adults were counted at the assembly point") },
        { key: "lugnt", label: t("Barnen visste vad de skulle göra, och det gick lugnt till", "The children knew what to do, and it went calmly") },
      ],
    },
    competence: {
      skills: [
        skill("brandskydd"),
        skill("hlr"),
        { key: "barn-forsta-hjalpen", name: t("Första hjälpen och HLR för barn", "First aid and CPR for children"), months: null },
        { key: "lyftteknik", name: t("Lyft och arbetsteknik", "Lifting and working technique"), months: null },
        { key: "krankande-behandling", name: t("Arbetet mot kränkande behandling", "The work against degrading treatment"), months: null },
      ],
      intro: [
        ...intro,
        { key: "forskola-rakna", text: t("Vet hur barnen räknas in: ute, på utflykt och vid utrymning", "Knows how the children are counted: outdoors, on excursions and at an evacuation") },
        { key: "forskola-hamtning", text: t("Vet vem som får hämta barnen, och vad man gör om någon annan kommer", "Knows who may collect the children, and what to do if someone else comes") },
        { key: "forskola-allergier", text: t("Har fått veta av personalen vilka barn som har allergier", "Has been told by the staff which children have allergies") },
        { key: "forskola-ljus", text: t("Kan reglerna för levande ljus", "Knows the rules for candles") },
        { key: "forskola-namn", text: t("Vet att barns namn aldrig skrivs i appen: barn A och barn B", "Knows that children's names are never written in the app: child A and child B") },
        { key: "forskola-krankning", text: t("Vet vad man gör när ett barn kan ha blivit kränkt, och när rektorn ska få veta", "Knows what to do when a child may have been subjected to degrading treatment, and when the head teacher is to be told") },
        { key: "forskola-tystnadsplikt", text: t("Känner till tystnadsplikten", "Knows about the duty of confidentiality") },
      ],
    },
    documents: {
      areas: [t("Arbetsmiljö", "Work environment"), t("Brandskydd", "Fire safety"), t("Barnens trygghet", "The children's safety")],
      types: [t("Policy", "Policy"), t("Plan", "Plan"), t("Rutin", "Procedure"), t("Blankett", "Form"), t("Protokoll", "Report")],
    },
    year: {
      suggestions: [
        t("Skyddsrond", "Safety inspection"),
        t("Årlig uppföljning av arbetsmiljöarbetet", "Yearly follow-up of the work environment management"),
        t("Utrymningsövning med barnen", "Evacuation drill with the children"),
        t("Service av brandsläckare", "Service of fire extinguishers"),
        t("Besiktning av lekredskapen", "Inspection of the play equipment"),
        t("Plan mot kränkande behandling", "Plan against degrading treatment"),
        t("Ventilationskontroll (OVK)", "Ventilation inspection (OVK)"),
        t("Kurs i första hjälpen och HLR", "Course in first aid and CPR"),
        t("Medarbetarsamtal", "Staff appraisals"),
      ],
    },
  },
};
