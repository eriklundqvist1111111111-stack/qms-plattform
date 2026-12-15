/**
 * Kravlistan för livsmedelskontrollen i paketet Kök: det kommunens inspektör frågar efter. Kraven är
 * skrivna med egna ord. Var de står är kontrollerat mot förordningens text, och riktvärdena mot
 * Livsmedelsverkets vägledning: källorna står i docs/kok.md. Nycklarna byts aldrig när de är i bruk.
 */
import type { RequirementList } from "@/modules/compliance/content";
import { t } from "../types";

export const foodList: RequirementList = {
  key: "livsmedel",
  name: t("Egenkontroll för livsmedel", "Food safety self-checks"),
  short: t("Det kommunens livsmedelsinspektör frågar efter vid en kontroll.", "What the municipal food inspector asks for at an inspection."),
  source: t(
    "Förordning (EG) nr 852/2004 om livsmedelshygien, med bilaga II, och Livsmedelsverkets vägledning i Kontrollwiki. Kraven är sammanfattade med egna ord: förordningens text gäller.",
    "Regulation (EC) No 852/2004 on the hygiene of foodstuffs, with Annex II, and the Swedish Food Agency's guidance. The requirements are summarised in our own words: the text of the regulation applies.",
  ),
  groups: [
    {
      title: t("Ansvar och planering", "Responsibility and planning"),
      items: [
        {
          key: "livsmedel.registrering", ref: "Art. 6",
          text: t("Verksamheten är registrerad som livsmedelsanläggning hos kommunen, och kommunen har rätt uppgifter om den.", "The business is registered as a food establishment with the municipality, and the municipality has the right details about it."),
          help: t("Till exempel beslutet om registrering, och en anmälan när verksamheten har ändrats.", "For example the registration decision, and a notification when the business has changed."),
        },
        {
          key: "livsmedel.faroanalys", ref: "Art. 5",
          text: t("Ni har gått igenom vad som kan göra maten farlig i det ni lagar, och rutinerna bygger på det (HACCP).", "You have gone through what could make the food dangerous in what you cook, and the routines are based on that (HACCP)."),
          help: t("Ett litet kök kan följa branschens riktlinjer i stället för att göra en egen faroanalys från grunden.", "A small kitchen can follow the industry guidelines instead of doing its own hazard analysis from scratch."),
        },
        {
          key: "livsmedel.kultur", ref: "Bil. II kap. XIa",
          text: t("Ledningen och personalen tar ansvar för att maten är säker: alla vet vad som gäller, och det går att säga till när något är fel.", "The management and the staff take responsibility for the food being safe: everyone knows what applies, and people can speak up when something is wrong."),
        },
        {
          key: "livsmedel.dokumentation", ref: "Art. 5", evidence: ["documents.register"],
          text: t("Rutinerna är nedskrivna i den omfattning som passar verksamheten, och det ni kontrollerar skrivs upp.", "The routines are written down to the extent that suits the business, and what you check is recorded."),
        },
      ],
    },
    {
      title: t("Lokaler och rengöring", "Premises and cleaning"),
      items: [
        {
          key: "livsmedel.rengoring", ref: "Bil. II kap. I och V", evidence: ["checks.done"],
          text: t("Lokalerna, redskapen och utrustningen hålls rena och hela, efter ett rengöringsschema.", "The premises, utensils and equipment are kept clean and in good repair, following a cleaning schedule."),
        },
        {
          key: "livsmedel.skadedjur", ref: "Bil. II kap. IX p. 4",
          text: t("Ni har ett sätt att förebygga och upptäcka skadedjur.", "You have a way of preventing and detecting pests."),
          help: t("Till exempel ett avtal med en saneringsfirma, eller egna kontroller som skrivs upp.", "For example a contract with a pest control company, or your own checks that are recorded."),
        },
        {
          key: "livsmedel.avfall", ref: "Bil. II kap. VI",
          text: t("Avfall tas bort från köket så fort som möjligt, och förvaras så att det inte smutsar ner maten eller lockar skadedjur.", "Waste is removed from the kitchen as soon as possible, and kept so that it does not contaminate the food or attract pests."),
        },
        {
          key: "livsmedel.vatten", ref: "Bil. II kap. VII",
          text: t("Vattnet ni använder till maten, disken och rengöringen är dricksvatten.", "The water you use for the food, the dishwashing and the cleaning is drinking water."),
          help: t("Kommunalt vatten räcker. Vatten från egen brunn ska provtas.", "Municipal water is enough. Water from your own well must be tested."),
        },
      ],
    },
    {
      title: t("Maten", "The food"),
      items: [
        {
          key: "livsmedel.mottagning", ref: "Bil. II kap. IX p. 1", evidence: ["deliveries.checked"],
          text: t("Ni kontrollerar varorna när de kommer, och tar inte emot det som är skadat, för varmt eller för gammalt.", "You check the goods when they arrive, and do not accept what is damaged, too warm or too old."),
        },
        {
          key: "livsmedel.forvaring", ref: "Bil. II kap. IX p. 2–3",
          text: t("Maten förvaras och hanteras så att den inte förstörs eller smutsas ner: rått skilt från färdigt, och övertäckt.", "The food is stored and handled so that it does not spoil or get contaminated: raw kept apart from ready-to-eat, and covered."),
        },
        {
          key: "livsmedel.temperatur", ref: "Bil. II kap. IX p. 5", evidence: ["logs.kept"],
          text: t("Kylvaror, frysvaror och varm mat hålls vid en temperatur som inte ger en hälsorisk, och ni mäter temperaturen och skriver upp den.", "Chilled goods, frozen goods and hot food are kept at a temperature that does not cause a health risk, and you measure the temperature and record it."),
          help: t("Livsmedelsverkets riktvärden: högst +8 °C i kylen (eller det som står på förpackningen), −18 °C i frysen och minst 60 °C vid varmhållning.", "The Swedish Food Agency's guideline values: at most +8 °C in the fridge (or what the packaging says), −18 °C in the freezer and at least 60 °C in hot holding."),
        },
        {
          key: "livsmedel.nedkylning", ref: "Bil. II kap. IX p. 6–7",
          text: t("Mat som ska sparas kyls ner så fort som möjligt, och fryst mat tinas så att den inte blir farlig.", "Food that is to be kept is cooled as quickly as possible, and frozen food is thawed so that it does not become dangerous."),
          help: t("Livsmedelsverkets riktvärde för nedkylning: från 60 °C till 8 °C inom sex timmar.", "The Swedish Food Agency's guideline value for cooling: from 60 °C to 8 °C within six hours."),
        },
        {
          key: "livsmedel.allergener", ref: "Bil. II kap. IX p. 9", evidence: ["allergens.list"],
          text: t("Ni vet vilka allergener som finns i det ni serverar, kan svara gästen, och håller isär det som innehåller allergener.", "You know which allergens are in what you serve, can answer the guest, and keep apart what contains allergens."),
          help: t("Vilka 14 ämnen det gäller står i förordning (EU) nr 1169/2011, bilaga II. Att gästen ska kunna få veta också för mat som inte är förpackad står i artikel 44.", "Which 14 substances it concerns is in Regulation (EU) No 1169/2011, Annex II. That the guest must be able to find out also for food that is not prepacked is in Article 44."),
        },
        {
          key: "livsmedel.sparbarhet", ref: "178/2002 art. 18",
          text: t("Ni kan visa vilka leverantörer varorna kommer från.", "You can show which suppliers the goods come from."),
          help: t("Till exempel följesedlar eller fakturor som sparas, så att en återkallad vara går att hitta. Kravet står i förordning (EG) nr 178/2002.", "For example delivery notes or invoices that are kept, so that a recalled product can be found. The requirement is in Regulation (EC) No 178/2002."),
        },
      ],
    },
    {
      title: t("Personalen", "The staff"),
      items: [
        {
          key: "livsmedel.hygien", ref: "Bil. II kap. VIII",
          text: t("Personalen är noga med handtvätt och har rena arbetskläder, och den som är magsjuk eller har sår på händerna hanterar inte mat.", "The staff are careful about hand washing and have clean work clothes, and anyone with a stomach bug or sores on their hands does not handle food."),
        },
        {
          key: "livsmedel.utbildning", ref: "Bil. II kap. XII", evidence: ["competence.records"],
          text: t("De som hanterar mat har fått instruktioner eller utbildning i livsmedelshygien som passar deras arbete.", "Those who handle food have had instructions or training in food hygiene suited to their work."),
        },
      ],
    },
    {
      title: t("När något går fel", "When something goes wrong"),
      items: [
        {
          key: "livsmedel.avvikelser", ref: "Art. 5", evidence: ["reports.handling", "compliance.plan"],
          text: t("När något går fel rättar ni till det, och skriver upp vad som hände och vad ni gjorde.", "When something goes wrong you put it right, and record what happened and what you did."),
        },
      ],
    },
  ],
};
