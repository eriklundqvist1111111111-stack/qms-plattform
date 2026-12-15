/**
 * Förslag på checklistor i paketet Förskola (docs/forskola.md), hämtade från förskoleappen: brandskyddet
 * och gården. Förslagen är inga regler: vilka punkter som kontrolleras bestämmer förskolan, och allt går
 * att ändra. En punkt är skriven så att OK betyder att det är i ordning.
 */
import type { ChecklistTemplate } from "@/modules/checks/content";
import { t } from "../types";

export const preschoolChecklists: ChecklistTemplate[] = [
  {
    key: "forskola-brandskydd",
    name: t("Brandskyddskontroll", "Fire safety check"),
    note: t("En runda genom lokalerna, en gång i månaden. Det som inte gäller er markeras Gäller inte.", "A walk through the premises, once a month. What does not apply to you is marked Does not apply."),
    interval: "m1",
    items: [
      t("Brandsläckarna sitter på sin plats och syns", "The fire extinguishers are in their place and can be seen"),
      t("Släckarnas visare står på grönt och plomberingen är hel", "The extinguishers' gauges are on green and the seals are intact"),
      t("Brandfilten sitter på sin plats och går att dra ut", "The fire blanket is in its place and can be pulled out"),
      t("Brandvarnarna fungerar (tryck på testknappen)", "The smoke detectors work (press the test button)"),
      t("Brandlarmet visar inget fel", "The fire alarm shows no fault"),
      t("Utrymningsvägarna är fria, inget står i vägen", "The escape routes are clear, nothing is in the way"),
      t("Nödutgångarna går att öppna inifrån utan nyckel", "The emergency exits can be opened from the inside without a key"),
      t("Skyltarna för nödutgång syns och lyser", "The emergency exit signs can be seen and are lit"),
      t("Branddörrarna stänger av sig själva och står inte uppställda", "The fire doors close by themselves and are not propped open"),
      t("Utrymningsplanen (kartan) sitter uppe", "The evacuation plan (the map) is up on the wall"),
      t("Reglerna för levande ljus följs", "The rules for candles are followed"),
      t("Inga trasiga sladdar eller överbelastade grenuttag", "No damaged cables or overloaded extension sockets"),
      t("Inget brännbart står nära husväggen, till exempel soptunnor och kartonger", "Nothing flammable stands close to the outside wall, such as bins and cardboard"),
    ],
  },
  {
    key: "forskola-garden",
    name: t("Gårdskontroll", "Yard check"),
    note: t("En runda på gården innan barnen går ut. Titta särskilt efter helger och lov.", "A walk round the yard before the children go out. Look especially carefully after weekends and holidays."),
    interval: "w1",
    items: [
      t("Grindarna stängs och går i lås, och barnen kan inte öppna dem", "The gates close and lock, and the children cannot open them"),
      t("Staketet är helt, utan hål eller lösa delar", "The fence is intact, without holes or loose parts"),
      t("Gården är fri från glas, sprutor, fimpar och skräp", "The yard is free from glass, syringes, cigarette ends and litter"),
      t("Sandlådan är ren, utan glas och djurspillning", "The sandpit is clean, without glass or animal droppings"),
      t("Lekredskapen är hela: inga lösa skruvar, sprickor, flisor eller vassa kanter", "The play equipment is intact: no loose screws, cracks, splinters or sharp edges"),
      t("Fallskyddet under lekredskapen räcker och är jämnt", "The impact surface under the play equipment is sufficient and even"),
      t("Gungornas kedjor, fästen och sitsar är hela", "The swings' chains, fixings and seats are intact"),
      t("Inga ställen där huvud, fingrar eller kläder kan fastna", "No places where heads, fingers or clothes can get caught"),
      t("Inga rep, snören eller hopprep sitter fast i lekredskapen", "No ropes, cords or skipping ropes are tied to the play equipment"),
      t("Inget vatten där ett barn kan drunkna: regntunnor har lock, inga djupa pölar", "No water where a child could drown: water butts have lids, no deep puddles"),
      t("Inga giftiga växter där barnen leker", "No poisonous plants where the children play"),
      t("Förråd med verktyg, kemikalier och gräsklippare är låsta", "Sheds with tools, chemicals and lawnmowers are locked"),
      t("Gångar och trappor är inte hala av is, löv eller mossa", "Paths and steps are not slippery with ice, leaves or moss"),
      t("Cyklar och leksaker ute är hela", "Bikes and toys outdoors are intact"),
    ],
  },
];
