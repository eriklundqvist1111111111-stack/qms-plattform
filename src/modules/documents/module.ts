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
};
