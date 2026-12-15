/**
 * Paketet Kök: för restauranger, kaféer, bagerier och storkök. Egenkontrollen för livsmedel med
 * temperaturer och checklistor, och arbetsmiljön och brandskyddet för ett kök. Bara innehåll, hämtat från
 * kök-appen. Källorna står i docs/kok.md.
 */
import { DEFAULT_CONTENT as COMPETENCE } from "@/modules/competence/defaults";
import { DEFAULT_CONTENT as LOGS } from "@/modules/logs/defaults";
import { t, type AppPack } from "../types";
import { kitchenChecklists } from "./checks";
import { foodList } from "./compliance";
import { kitchenCrisis } from "./crisis";
import { kitchenGuide } from "./guide";
import { kitchenRisks } from "./risks";

const skill = (key: string) => COMPETENCE.skills.find((s) => s.key === key)!;

export const kitchen: AppPack = {
  key: "kitchen",
  name: t("Kök", "Kitchen"),
  short: t("Restaurang, kafé, bageri eller storkök: egenkontrollen med temperaturer och checklistor, arbetsmiljö och brandskydd.", "Restaurant, café, bakery or catering kitchen: food safety self-checks with temperatures and checklists, work environment and fire safety."),
  modules: ["reports", "checks", "logs", "deliveries", "allergens", "risks", "workenv", "fire", "crisis", "competence", "suppliers", "compliance", "documents", "year"],
  guide: kitchenGuide,
  privacy: { note: t("Skriv inga namn eller telefonnummer till gäster.", "Do not write guests' names or phone numbers.") },
  content: {
    risks: { areas: kitchenRisks },
    checks: { templates: kitchenChecklists },
    compliance: { lists: [foodList] },
    crisis: kitchenCrisis,
    /**
     * Gränserna är Livsmedelsverkets riktvärden (docs/kok.md): högst +8 °C i kylen, −18 °C i frysen och
     * minst 60 °C vid varmhållning. De är regler i appen: en mätpunkt av de sorterna kan få en strängare
     * gräns (t.ex. +4 °C för fisk), men inte en mildare.
     */
    logs: {
      kinds: [
        {
          key: "kyl", name: t("Kyl", "Fridge"), measure: "°C", max: 8, strict: true, every: "daily",
          handled: [t("Flyttade maten till en annan kyl", "Moved the food to another fridge"), t("Slängde maten", "Threw the food away"), t("Kontrollerade maten: den är okej", "Checked the food: it is fine"), t("Mäter igen snart", "Will measure again soon")],
        },
        {
          key: "frys", name: t("Frys", "Freezer"), measure: "°C", max: -18, strict: true, every: "daily",
          handled: [t("Flyttade maten till en annan frys", "Moved the food to another freezer"), t("Slängde maten", "Threw the food away"), t("Kontrollerade maten: den är okej", "Checked the food: it is fine"), t("Mäter igen snart", "Will measure again soon")],
        },
        {
          key: "varmhallning", name: t("Varmhållning", "Hot holding"), measure: "°C", min: 60, strict: true, every: "daily",
          handled: [t("Värmde upp maten igen", "Reheated the food"), t("Slängde maten", "Threw the food away"), t("Mäter igen snart", "Will measure again soon")],
        },
        // En annan temperatur, där företaget sätter gränsen själv.
        ...LOGS.kinds.filter((k) => k.key === "temperatur"),
      ],
      handled: LOGS.handled,
    },
    /**
     * Mottagningskontrollen (docs/kok.md): kylvaror högst +8 °C (Livsmedelsverkets riktvärde), och frysvaror
     * −18 °C, där en kortvarig höjning till högst −15 °C godtas under transporten (LIVSFS 2006:12, 5 §).
     */
    deliveries: {
      readings: [
        { key: "kyl", label: t("Kylvaror", "Chilled goods"), measure: "°C", max: 8, help: t("Högst 8 °C. Står en lägre temperatur på förpackningen gäller den.", "At most 8 °C. If the packaging states a lower temperature, that applies.") },
        { key: "frys", label: t("Frysvaror", "Frozen goods"), measure: "°C", max: -15, help: t("Ska hålla −18 °C. Upp till −15 °C godtas en kort stund under transporten.", "Should hold −18 °C. Up to −15 °C is accepted briefly during transport.") },
      ],
      checks: [
        { key: "forpackning", text: t("Var förpackningarna hela och rena?", "Were the packages whole and clean?") },
        { key: "datum", text: t("Var datum och märkning i ordning?", "Were the dates and the labelling in order?") },
      ],
    },
    competence: {
      skills: [
        { key: "livsmedelshygien", name: t("Livsmedelshygien", "Food hygiene"), months: null, forAll: true },
        skill("brandskydd"),
        skill("hlr"),
        { key: "allergener", name: t("Allergener och specialkost", "Allergens and special diets"), months: null },
        { key: "alkoholservering", name: t("Ansvarsfull alkoholservering", "Responsible alcohol service"), months: null },
      ],
      intro: [
        ...COMPETENCE.intro,
        { key: "kok-hygien", text: t("Kan reglerna för handtvätt och arbetskläder, och vet när man inte får hantera mat", "Knows the rules for hand washing and work clothes, and when one must not handle food") },
        { key: "kok-temperaturer", text: t("Vet hur temperaturerna mäts och loggas, och vad man gör när något är för varmt", "Knows how the temperatures are measured and logged, and what to do when something is too warm") },
        { key: "kok-allergener", text: t("Vet var listan över allergener finns, och vad man svarar en gäst som frågar", "Knows where the list of allergens is, and what to answer a guest who asks") },
      ],
    },
    documents: {
      areas: [t("Egenkontroll", "Food safety"), t("Arbetsmiljö", "Work environment"), t("Brandskydd", "Fire safety")],
      types: [t("Policy", "Policy"), t("Rutin", "Procedure"), t("Instruktion", "Work instruction"), t("Blankett", "Form"), t("Intyg", "Certificate")],
    },
    year: {
      suggestions: [
        t("Skyddsrond", "Safety inspection"),
        t("Årlig uppföljning av arbetsmiljöarbetet", "Yearly follow-up of the work environment management"),
        t("Rengöring av imkanalen", "Cleaning of the kitchen exhaust duct"),
        t("Service av kyl och frys", "Service of fridges and freezers"),
        t("Service av brandsläckare", "Service of fire extinguishers"),
        t("Utrymningsövning", "Evacuation drill"),
        t("Genomgång av allergenlistan", "Review of the allergen list"),
        t("Besök av saneringsfirman", "Visit from the pest control company"),
        t("Genomgång av egenkontrollen", "Review of the self-check programme"),
        t("Medarbetarsamtal", "Staff appraisals"),
      ],
    },
  },
};
