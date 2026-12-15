/**
 * Förslag på checklistor i paketet Kök (docs/kok.md). Hämtade från kök-appen: öppna, stänga och
 * rengöringsschemat, och dessutom brandskyddet och skyddsronden för ett kök. Förslagen är inga regler:
 * egenkontrollen ska ha rutiner för rengöring, men vilka punkter bestämmer företaget. Allt går att ändra.
 * En punkt är skriven så att OK betyder att det är gjort eller i ordning.
 */
import type { ChecklistTemplate } from "@/modules/checks/content";
import { t } from "../types";

export const kitchenChecklists: ChecklistTemplate[] = [
  {
    key: "oppna",
    name: t("Öppna köket", "Opening the kitchen"),
    note: t("Görs av den som öppnar. Något som inte går att rätta till direkt blir en brist.", "Done by whoever opens. Anything that cannot be put right at once becomes an issue."),
    interval: "d1",
    items: [
      t("Temperaturen i kylar och frysar är loggad", "The temperature in fridges and freezers has been logged"),
      t("Händerna är tvättade och arbetskläderna rena", "Hands are washed and work clothes are clean"),
      t("Diskmaskinen är på och har rätt temperatur", "The dishwasher is on and at the right temperature"),
      t("Tvål och pappershanddukar finns vid handfaten", "Soap and paper towels are at the hand basins"),
      t("Datum på öppnade förpackningar är kontrollerade", "The dates on opened packages have been checked"),
    ],
  },
  {
    key: "stanga",
    name: t("Stänga köket", "Closing the kitchen"),
    note: t("Görs av den som stänger.", "Done by whoever closes."),
    interval: "d1",
    items: [
      t("Spisen, ugnen och fritösen är avstängda", "The cooker, oven and deep fryer are switched off"),
      t("Maten är täckt, märkt med datum och inställd i kylen", "The food is covered, dated and put in the fridge"),
      t("Dagens städning är gjord", "Today's cleaning is done"),
      t("Soporna är utburna", "The rubbish has been taken out"),
      t("Kyl- och frysdörrar är stängda", "Fridge and freezer doors are closed"),
      t("Dörrar och fönster är låsta", "Doors and windows are locked"),
    ],
  },
  {
    key: "stadning-dag",
    name: t("Städning varje dag", "Daily cleaning"),
    interval: "d1",
    items: [
      t("Arbetsbänkar och skärbrädor är rengjorda", "Worktops and chopping boards are cleaned"),
      t("Spisen och ugnen är rengjorda utvändigt", "The cooker and oven are cleaned on the outside"),
      t("Handfat och diskho är rengjorda", "Hand basins and the sink are cleaned"),
      t("Golvet i köket är rengjort", "The kitchen floor is cleaned"),
      t("Toaletten är rengjord", "The toilet is cleaned"),
      t("Borden i matsalen är avtorkade", "The tables in the dining room are wiped"),
    ],
  },
  {
    key: "stadning-vecka",
    name: t("Städning varje vecka", "Weekly cleaning"),
    interval: "w1",
    items: [
      t("Kylarna är rengjorda invändigt", "The fridges are cleaned inside"),
      t("Ugnen är rengjord invändigt", "The oven is cleaned inside"),
      t("Filtren i köksfläkten är rengjorda", "The filters in the extractor hood are cleaned"),
      t("Diskmaskinens filter och spolarmar är rengjorda", "The dishwasher's filters and spray arms are cleaned"),
      t("Golvbrunnarna är rengjorda", "The floor drains are cleaned"),
      t("Hyllorna i lagret är avtorkade", "The shelves in the store are wiped"),
    ],
  },
  {
    key: "stadning-manad",
    name: t("Städning varje månad", "Monthly cleaning"),
    interval: "m1",
    items: [
      t("Frysen är avfrostad och rengjord", "The freezer is defrosted and cleaned"),
      t("Det är rengjort bakom och under spisen och maskinerna", "It is cleaned behind and under the cooker and the machines"),
      t("Väggarna runt spisen är rengjorda", "The walls around the cooker are cleaned"),
      t("Ventiler och lampor är rengjorda", "Vents and lamps are cleaned"),
    ],
  },
  {
    key: "brandskydd",
    name: t("Kontroll av brandskyddet", "Fire safety check"),
    interval: "m1",
    items: [
      t("Brandsläckaren hänger på plats och är plomberad", "The fire extinguisher is in place and sealed"),
      t("Brandfilten hänger nära spisen", "The fire blanket hangs near the cooker"),
      t("Brandvarnarna eller larmet fungerar (testknappen)", "The smoke detectors or the alarm work (test button)"),
      t("Nödutgångarna är fria, och dörrarna går lätt att öppna", "The emergency exits are clear, and the doors open easily"),
      t("Skyltarna för utrymning syns och lyser", "The exit signs are visible and lit"),
      t("Filtren i köksfläkten är rena från fett", "The filters in the extractor hood are free from grease"),
      t("Inget brännbart står vid spisen, fritösen eller elcentralen", "Nothing flammable is kept by the cooker, the deep fryer or the fuse board"),
      t("Locket till fritösen finns till hands", "The lid for the deep fryer is at hand"),
    ],
  },
  {
    key: "skyddsrond",
    name: t("Skyddsrond i köket", "Safety inspection of the kitchen"),
    note: t("Gå ronden tillsammans med skyddsombudet, om ni har ett.", "Do the inspection together with the safety representative, if you have one."),
    interval: "m6",
    items: [
      t("Golven är hela och inte hala", "The floors are intact and not slippery"),
      t("Gångarna är fria, också vid diskmaskinen och lagret", "The aisles are clear, also by the dishwasher and the store"),
      t("Knivarna är vassa och förvaras säkert", "The knives are sharp and stored safely"),
      t("Maskinerna är hela, och skydden sitter på plats", "The machines are intact, and the guards are in place"),
      t("Ugnsvantar och skärskyddshandske finns och används", "Oven gloves and the cut-resistant glove are available and in use"),
      t("Kemikalierna är märkta och förvaras skilda från maten", "The chemicals are labelled and kept apart from the food"),
      t("Ögonspolflaska finns, och datumet har inte gått ut", "An eyewash bottle is available, and has not expired"),
      t("Lådan för första hjälpen är påfylld, med brännskadeförband", "The first aid kit is stocked, with burn dressings"),
      t("Tunga saker står i midjehöjd, och vagn finns", "Heavy things are kept at waist height, and a trolley is available"),
      t("Ventilationen fungerar och luften känns bra", "The ventilation works and the air feels good"),
      t("Belysningen är hel och räcker till", "The lighting works and is sufficient"),
      t("Kylrum och frysrum går att öppna inifrån", "Cold rooms and freezer rooms can be opened from the inside"),
    ],
  },
];
