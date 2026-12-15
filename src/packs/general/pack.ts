/**
 * Paketet Allmänt företag: för ett litet företag som vill ha ordning på arbetsmiljön, brandskyddet,
 * avvikelserna och dokumenten. Bara innehåll. Källorna står i docs/guiden.md.
 */
import { SUGGESTIONS } from "@/modules/year/messages";
import { t, type AppPack } from "../types";
import { generalGuide } from "./guide";
import { generalRisks } from "./risks";

export const general: AppPack = {
  key: "general",
  name: t("Allmänt företag", "General business"),
  short: t("Arbetsmiljö, risker, brandskydd, avvikelser, kontroller och dokument. Passar de flesta.", "Work environment, risks, fire safety, deviations, checks and documents. Suits most businesses."),
  modules: ["reports", "checks", "risks", "workenv", "fire", "crisis", "competence", "compliance", "documents", "year"],
  guide: generalGuide,
  content: {
    risks: { areas: generalRisks },
    documents: {
      areas: [t("Kvalitet", "Quality"), t("Arbetsmiljö", "Work environment"), t("Brandskydd", "Fire safety")],
      types: [t("Policy", "Policy"), t("Rutin", "Procedure"), t("Instruktion", "Work instruction"), t("Blankett", "Form"), t("Manual", "Manual")],
    },
    year: { suggestions: SUGGESTIONS.sv.map((sv, i) => t(sv, SUGGESTIONS.en[i]!)) },
    checks: {
      templates: [
        {
          key: "skyddsrond",
          name: t("Skyddsrond", "Safety inspection"),
          note: t("Gå ronden tillsammans med skyddsombudet, om ni har ett.", "Do the inspection together with the safety representative, if you have one."),
          interval: "m6",
          items: [
            t("Gångar och utrymningsvägar är fria", "Aisles and escape routes are clear"),
            t("Golven är hela och inte hala", "The floors are intact and not slippery"),
            t("Belysningen är hel och räcker till", "The lighting works and is sufficient"),
            t("Maskiner och verktyg är hela, och skydden sitter på plats", "Machines and tools are intact, and the guards are in place"),
            t("Skyddsutrustning finns och används", "Protective equipment is available and in use"),
            t("Kemikalier är märkta och förvaras rätt", "Chemicals are labelled and stored correctly"),
            t("Stegar och arbetsbockar är hela", "Ladders and trestles are intact"),
            t("Tunga lyft kan göras med hjälpmedel", "Heavy lifting can be done with lifting aids"),
            t("Arbetsplatserna går att ställa in efter den som arbetar", "The workstations can be adjusted to the person working"),
            t("Ventilationen fungerar och luften känns bra", "The ventilation works and the air feels good"),
            t("Utrustningen för första hjälpen är påfylld", "The first aid equipment is stocked"),
            t("Det är ordning och städat", "The workplace is tidy and clean"),
          ],
        },
        {
          key: "brandskydd",
          name: t("Kontroll av brandskyddet", "Fire safety check"),
          interval: "m3",
          items: [
            t("Brandsläckarna hänger på plats och är plomberade", "The fire extinguishers are in place and sealed"),
            t("Tryckmätaren på släckarna står på grönt", "The pressure gauge on the extinguishers is in the green"),
            t("Brandvarnarna eller larmet fungerar (testknappen)", "The smoke detectors or the alarm work (test button)"),
            t("Utrymningsvägarna är fria, och dörrarna går lätt att öppna", "The escape routes are clear, and the doors open easily"),
            t("Skyltarna för utrymning syns och lyser", "The exit signs are visible and lit"),
            t("Branddörrarna stänger och står inte uppställda", "The fire doors close and are not propped open"),
            t("Inget brännbart står vid elcentralen eller mot fasaden", "Nothing flammable is kept by the fuse board or against the outside wall"),
            t("Batterier laddas på den bestämda platsen", "Batteries are charged in the set place"),
            t("Återsamlingsplatsen är känd och skyltad", "The assembly point is known and signposted"),
          ],
        },
        {
          key: "forsta-hjalpen",
          name: t("Kontroll av första hjälpen", "First aid check"),
          interval: "m6",
          items: [
            t("Förbandslådan är påfylld, och inget har gått ut", "The first aid kit is stocked, and nothing has expired"),
            t("Ögonskölj finns, och datumet har inte gått ut", "Eyewash is available, and has not expired"),
            t("Skylten för första hjälpen syns", "The first aid sign is visible"),
            t("Listan över vilka som kan ge första hjälpen stämmer", "The list of trained first aiders is correct"),
            t("Viktiga telefonnummer är uppsatta", "Important phone numbers are posted"),
          ],
        },
      ],
    },
  },
};
