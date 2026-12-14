/**
 * Exempelmodulen: finns bara för demoföretaget, för att visa och testa hur moduler slås på och av.
 * Den tas bort när den första riktiga modulen (Dokument och rutiner) är byggd.
 */
import type { ModuleDef } from "@/core/modules";

export const example: ModuleDef = {
  key: "example",
  name: { sv: "Exempelmodul", en: "Example module" },
  short: { sv: "Visar hur en modul slås på och av. Finns bara i demon.", en: "Shows how a module is turned on and off. Only in the demo." },
  menu: { label: { sv: "Exempel", en: "Example" }, icon: "blocks" },
  demoOnly: true,
};
