/** Arbetsmiljö (docs/arbetsmiljo.md): policyn, uppgiftsfördelningen, skyddsombudet och den årliga uppföljningen. */
import type { ModuleDef } from "@/core/modules";

export const workenv: ModuleDef = {
  key: "workenv",
  name: { sv: "Arbetsmiljö", en: "Work environment" },
  short: {
    sv: "Det skriftliga i arbetsmiljöarbetet: policyn, vem som gör vad, skyddsombudet och den årliga uppföljningen.",
    en: "The written parts of work environment management: the policy, who does what, the safety representative and the annual review.",
  },
  menu: { label: { sv: "Arbetsmiljö", en: "Work environment" }, icon: "hard-hat" },
  facts: ["workenv.policy", "workenv.tasks", "workenv.rep", "workenv.review"],
  evidence: ["workenv.policy", "workenv.tasks", "workenv.rep", "workenv.review"],
  links: [
    { with: "reports", text: { sv: "En allvarlig olycka eller ett allvarligt tillbud markeras som anmäld till Arbetsmiljöverket på avvikelsen.", en: "A serious accident or near miss is marked as reported to the Swedish Work Environment Authority on the deviation." } },
    { with: "year", text: { sv: "När policyn ska ses över och nästa årliga uppföljning syns i Året.", en: "When the policy is due for review and the next annual review show in the annual plan." } },
  ],
};
