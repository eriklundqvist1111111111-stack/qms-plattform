/** Året (docs/aret.md): det som återkommer, med intervall, nästa datum och historik. */
import type { ModuleDef } from "@/core/modules";

export const year: ModuleDef = {
  key: "year",
  name: { sv: "Året", en: "Annual plan" },
  short: {
    sv: "Det som återkommer, som skyddsronden och ledningens genomgång. Appen håller reda på när det är dags nästa gång.",
    en: "What comes round again, such as the safety inspection and the management review. The app keeps track of when it is next due.",
  },
  menu: { label: { sv: "Året", en: "Annual plan" }, icon: "calendar" },
  facts: ["year.any"],
  evidence: ["year.activities"],
};
