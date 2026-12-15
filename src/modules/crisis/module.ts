/** Krisplan (docs/krisplan.md): vad man gör när något allvarligt händer, steg för steg, och vem man ringer. */
import type { ModuleDef } from "@/core/modules";

export const crisis: ModuleDef = {
  key: "crisis",
  name: { sv: "Krisplan", en: "Crisis plan" },
  short: {
    sv: "Vad ni gör när något allvarligt händer, steg för steg, och telefonlistan. Sparas i mobilen så att den går att öppna utan täckning, och går att skriva ut. Fastställs en gång om året.",
    en: "What you do when something serious happens, step by step, and the phone list. Saved on the phone so that it opens without a connection, and can be printed. Adopted once a year.",
  },
  menu: { label: { sv: "Krisplan", en: "Crisis plan" }, icon: "siren" },
  facts: ["crisis.adopted"],
  evidence: ["crisis.plan"],
  links: [{ with: "year", text: { sv: "När krisplanen ska gås igenom nästa gång syns i Året.", en: "When the crisis plan is next due for review shows in the annual plan." } }],
};
