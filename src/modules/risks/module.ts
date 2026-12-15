/** Risker (docs/risker.md): riskbedömningen, med paketets frågor och egna risker. */
import type { ModuleDef } from "@/core/modules";

export const risks: ModuleDef = {
  key: "risks",
  name: { sv: "Risker", en: "Risks" },
  short: {
    sv: "Riskbedömningen: frågor att gå igenom, egna risker och hur allvarliga de är. En hög risk kräver en åtgärd med ansvarig och datum.",
    en: "The risk assessment: questions to go through, your own risks and how serious they are. A high risk requires an action with someone responsible and a date.",
  },
  menu: { label: { sv: "Risker", en: "Risks" }, icon: "shield" },
  facts: ["risks.done"],
  evidence: ["risks.assessment"],
  links: [{ with: "year", text: { sv: "Nästa genomgång av riskbedömningen syns i Året.", en: "The next review of the risk assessment shows in the annual plan." } }],
};
