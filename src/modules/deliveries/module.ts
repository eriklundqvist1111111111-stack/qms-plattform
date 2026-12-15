/** Leveranser (docs/leveranser.md): mottagningskontrollen när en leverans kommer, i appen eller via platsens QR-kod. */
import type { ModuleDef } from "@/core/modules";

export const deliveries: ModuleDef = {
  key: "deliveries",
  name: { sv: "Leveranser", en: "Deliveries" },
  short: {
    sv: "Mottagningskontrollen när en leverans kommer: vem som levererade, att varorna är rätt och hela, och i ett kök att de håller rätt temperatur. Sparas i appen eller via platsens QR-kod, utan inloggning. Det som inte stämmer följs upp.",
    en: "The check when a delivery arrives: who delivered, that the goods are right and whole, and in a kitchen that they hold the right temperature. Saved in the app or through the place's QR code, without logging in. What is not right is followed up.",
  },
  menu: { label: { sv: "Leveranser", en: "Deliveries" }, icon: "package" },
  facts: ["deliveries.checked"],
  evidence: ["deliveries.checked"],
  links: [
    { with: "reports", text: { sv: "En leverans med anmärkning blir en avvikelse.", en: "A delivery with a remark becomes a deviation." } },
    { with: "suppliers", text: { sv: "Leveranserna räknas per leverantör, och syns när leverantören bedöms.", en: "The deliveries are counted per supplier, and show when the supplier is assessed." } },
  ],
  place: {
    path: "/d",
    label: { sv: "Ta emot en leverans", en: "Receive a delivery" },
    sign: { sv: "Kommer det en leverans? Kontrollera den här.", en: "Is a delivery arriving? Check it here." },
  },
};
