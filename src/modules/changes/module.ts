/** Ändringshantering (docs/andringar.md): en planerad ändring bedöms och godkänns innan den görs. */
import type { ModuleDef } from "@/core/modules";

export const changes: ModuleDef = {
  key: "changes",
  name: { sv: "Ändringshantering", en: "Change management" },
  short: {
    sv: "En planerad ändring, till exempel en ny maskin eller ett nytt arbetssätt, bedöms och godkänns av en annan ansvarig innan den görs. Det som behöver göras hamnar i handlingsplanen.",
    en: "A planned change, for example a new machine or a new way of working, is assessed and approved by another admin before it is made. What needs to be done ends up in the action plan.",
  },
  menu: { label: { sv: "Ändringar", en: "Changes" }, icon: "shuffle" },
  evidence: ["changes.handled"],
  links: [{ with: "year", text: { sv: "Uppföljningen av en genomförd ändring syns i Året.", en: "The follow-up of a change that has been made shows in the annual plan." } }],
};
