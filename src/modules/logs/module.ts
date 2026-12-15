/** Loggar (docs/loggar.md): mätvärden som loggas regelbundet mot en gräns, i appen eller via platsens QR-kod. */
import type { ModuleDef } from "@/core/modules";

export const logs: ModuleDef = {
  key: "logs",
  name: { sv: "Loggar", en: "Logs" },
  short: {
    sv: "Mätvärden som loggas regelbundet mot en gräns, till exempel temperaturer. Loggas i appen eller via platsens QR-kod, utan inloggning. Ett värde utanför gränsen blir en åtgärd som brådskar.",
    en: "Readings that are logged regularly against a limit, such as temperatures. Logged in the app or through the place's QR code, without logging in. A reading outside the limit becomes an urgent action.",
  },
  menu: { label: { sv: "Loggar", en: "Logs" }, icon: "thermometer" },
  facts: ["logs.any"],
  evidence: ["logs.kept"],
  place: {
    path: "/m",
    label: { sv: "Logga ett mätvärde", en: "Log a reading" },
    sign: { sv: "Dags att mäta? Logga värdet här.", en: "Time to measure? Log the reading here." },
  },
};
