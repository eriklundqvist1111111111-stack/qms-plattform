/** Revision och tillsyn (docs/revision.md): kravlistor där varje krav visar sitt underlag från modulerna. */
import type { ModuleDef } from "@/core/modules";

export const compliance: ModuleDef = {
  key: "compliance",
  name: { sv: "Revision och tillsyn", en: "Audit and inspection" },
  short: {
    sv: "Kravlistor för lagar och standarder. Varje krav visar underlaget från modulerna och läget: i ordning, se över eller brist. Går att skriva ut till en revisor eller inspektör. Här görs också ledningens genomgång.",
    en: "Requirement lists for laws and standards. Each requirement shows the evidence from the modules and the status: in order, look over or gap. Can be printed for an auditor or inspector. The management review is also done here.",
  },
  menu: { label: { sv: "Revision", en: "Audit" }, icon: "check-square" },
  facts: ["compliance.reviewed"],
  evidence: ["compliance.plan", "compliance.review"],
};
