/**
 * Utflykter (docs/utflykter.md): utflyktsmål med en kort riskbedömning, en kontroll före avfärd och räkning
 * av barnen vid hemkomst. För förskolor och andra som går iväg med grupper av barn. Bara antal sparas.
 */
import type { ModuleDef } from "@/core/modules";

export const excursions: ModuleDef = {
  key: "excursions",
  name: { sv: "Utflykter", en: "Excursions" },
  short: {
    sv: "För förskolor: utflyktsmål med riskerna där och hur ni gör, en kontroll som bockas av före avfärd, och räkning av barnen vid hemkomst. I appen eller via platsens QR-kod. Bara antal barn sparas, aldrig namn.",
    en: "For preschools: destinations with the risks there and how you handle them, a check that is ticked off before leaving, and a count of the children on return. In the app or through the place's QR code. Only the number of children is saved, never names.",
  },
  menu: { label: { sv: "Utflykter", en: "Excursions" }, icon: "backpack" },
  facts: ["excursions.sites"],
  evidence: ["excursions.routine"],
  place: {
    path: "/x",
    label: { sv: "Vi går på utflykt", en: "We are going on an excursion" },
    sign: { sv: "Ska ni på utflykt? Gör kontrollen före avfärd här.", en: "Going on an excursion? Do the check before leaving here." },
  },
};
