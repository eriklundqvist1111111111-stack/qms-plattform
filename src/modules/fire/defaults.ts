/**
 * Modulens eget innehåll: förslaget på regler och punkterna vid en utrymningsövning. Gäller alla företag;
 * ett branschpaket kan byta ut det (en förskola räknar barnen, ett kök har fritösen). Nycklarna byts
 * aldrig när de är i bruk.
 */
import type { FireContent } from "./content";

export const DEFAULT_CONTENT: FireContent = {
  rules: {
    sv: [
      "Arbete som ger gnistor eller värme, som svetsning och kapning, görs bara på bestämd plats eller efter tillstånd för heta arbeten.",
      "Batterier laddas på den bestämda platsen, på ett underlag som inte brinner, och inte utan uppsikt över natten.",
      "Brännbart material, som kartong och pallar, står inte i utrymningsvägar, vid elcentralen eller mot fasaden.",
      "Brandfarliga vätskor och gaser förvaras i sitt skåp, och bara det som behövs för dagen står framme.",
      "Rökning sker bara på den bestämda platsen. Levande ljus lämnas aldrig utan uppsikt.",
      "Den som går sist kontrollerar att maskiner, spisar och kaffebryggare är avstängda.",
    ].join("\n"),
    en: [
      "Work that produces sparks or heat, such as welding and cutting, is only done in the set place or with a hot work permit.",
      "Batteries are charged in the set place, on a surface that does not burn, and not unattended overnight.",
      "Flammable material, such as cardboard and pallets, is not kept in escape routes, by the fuse board or against the outside wall.",
      "Flammable liquids and gases are kept in their cabinet, and only what is needed for the day is left out.",
      "Smoking is only allowed in the set place. Candles are never left unattended.",
      "The last person to leave checks that machines, cookers and coffee makers are switched off.",
    ].join("\n"),
  },
  drill: [
    { key: "larm", label: { sv: "Larmet eller varningen nådde alla", en: "The alarm or warning reached everyone" } },
    { key: "lokaler", label: { sv: "Någon kontrollerade att alla lokaler var tomma, även toaletter och förråd", en: "Someone checked that all rooms were empty, including toilets and storerooms" } },
    { key: "dorrar", label: { sv: "Dörrarna stängdes efter den sista", en: "The doors were closed behind the last person" } },
    { key: "vagar", label: { sv: "Utrymningsvägarna var fria och gick att använda", en: "The escape routes were clear and could be used" } },
    { key: "besokare", label: { sv: "Besökare och inhyrda kom med ut", en: "Visitors and agency staff came out too" } },
    { key: "rakna", label: { sv: "Alla räknades in vid återsamlingsplatsen", en: "Everyone was counted at the assembly point" } },
  ],
};
