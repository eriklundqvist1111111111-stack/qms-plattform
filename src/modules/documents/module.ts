/** Dokument och rutiner (docs/dokument.md): registret över dokument, med versioner och granskning. */
import type { ModuleDef } from "@/core/modules";

export const documents: ModuleDef = {
  key: "documents",
  name: { sv: "Dokument och rutiner", en: "Documents and procedures" },
  short: { sv: "Registret över era dokument: gällande version, och när de ska granskas.", en: "The register of your documents: the current version, and when they are due for review." },
  menu: { label: { sv: "Dokument", en: "Documents" }, icon: "file-text" },
  search: { sv: "Sök dokument", en: "Search documents" },
  facts: ["documents.any"],
  evidence: ["documents.register"],
  extended: {
    sv: "Fyra ögon: en ny version börjar som ett utkast, och blir gällande först när en annan ansvarig än den som skrev den har godkänt den. Båda skriver under med sitt lösenord, och det syns varför ändringen gjordes.",
    en: "Four eyes: a new version starts as a draft, and becomes current only when another admin than the author has approved it. Both sign with their password, and the reason for the change is recorded.",
  },
};
