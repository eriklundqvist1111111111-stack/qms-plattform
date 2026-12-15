/**
 * Modulens eget innehåll: tre rutiner som varje arbetsplats behöver. Ett branschpaket kan byta ut dem
 * (paketet Kök har sju, med allergisk reaktion och strömavbrott). Stegen är förslag: enheten skriver om dem
 * så att de stämmer där. Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { CrisisContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: CrisisContent = {
  routines: [
    {
      key: "brand", title: t("Det brinner", "There is a fire"),
      steps: [
        t("Rädda: hjälp alla som är i fara att komma ut. Stäng dörrar efter er.", "Rescue: help everyone in danger to get out. Close doors behind you."),
        t("Varna: ropa \"Det brinner\" och tryck på larmknappen om ni har en.", "Warn: shout \"Fire\" and press the alarm button if you have one."),
        t("Larma: ring 112. Säg adressen och om alla är ute.", "Call for help: ring 112. Give the address and say whether everyone is out."),
        t("Släck bara om elden är liten och det är säkert.", "Put the fire out only if it is small and it is safe to do so."),
        t("Gå till återsamlingsplatsen och räkna in alla. Gå aldrig in igen.", "Go to the assembly point and count everyone. Never go back in."),
        t("Möt räddningstjänsten och berätta om någon saknas. Ring den ansvariga.", "Meet the fire service and tell them if anyone is missing. Call the person in charge."),
      ],
    },
    {
      key: "olycka", title: t("En allvarlig olycka eller akut sjukdom", "A serious accident or sudden illness"),
      steps: [
        t("Ring 112 vid allvarlig skada, medvetslöshet eller svårt att andas.", "Ring 112 for a serious injury, unconsciousness or difficulty breathing."),
        t("Ge första hjälpen tills ambulansen kommer. Lämna inte den skadade ensam.", "Give first aid until the ambulance arrives. Do not leave the injured person alone."),
        t("Stäng av maskinen eller det som orsakade olyckan, om det går utan risk.", "Switch off the machine or whatever caused the accident, if it can be done without risk."),
        t("Någon möter ambulansen och visar vägen.", "Someone meets the ambulance and shows the way."),
        t("Ring den ansvariga, som kontaktar de anhöriga.", "Call the person in charge, who contacts the next of kin."),
        t("Rör inte olycksplatsen mer än nödvändigt.", "Do not disturb the scene of the accident more than necessary."),
        t("Rapportera händelsen samma dag. En allvarlig olycka anmäls till Arbetsmiljöverket utan dröjsmål.", "Report the event the same day. A serious accident is reported to the Swedish Work Environment Authority without delay."),
        t("Ta hand om varandra efteråt: prata igenom det som hände, och ta hjälp av företagshälsovården om någon behöver.", "Look after each other afterwards: talk through what happened, and get help from occupational health if anyone needs it."),
      ],
    },
    {
      key: "hot", title: t("Hot eller våld", "Threats or violence"),
      steps: [
        t("Håll dig lugn och prata lugnt. Håll avstånd och diskutera inte.", "Stay calm and speak calmly. Keep your distance and do not argue."),
        t("Hämta en kollega, eller gå därifrån om du kan.", "Fetch a colleague, or leave if you can."),
        t("Ring 112 om någon är i fara. Ring 114 14 när det har lugnat sig.", "Ring 112 if anyone is in danger. Ring 114 14 once things have calmed down."),
        t("Ring den ansvariga.", "Call the person in charge."),
        t("Skriv ner vad som hände medan du minns det, och rapportera händelsen samma dag.", "Write down what happened while you remember it, and report the event the same day."),
        t("Ta hand om varandra efteråt. Den som har blivit hotad ska inte lämnas ensam.", "Look after each other afterwards. Someone who has been threatened should not be left alone."),
      ],
    },
  ],
  contacts: [
    t("Vd eller ägare", "Managing director or owner"), t("Närmaste chef", "Line manager"), t("Fastighetsjour eller hyresvärd", "Property emergency service or landlord"),
    t("Företagshälsovård", "Occupational health"), t("Larmbolaget", "Alarm company"), t("Elbolagets felanmälan", "Power company fault line"),
  ],
  privacy: t("Spara bara nummer som hör till arbetet. Inga nummer till kunder.", "Only save numbers that belong to the work. No numbers to customers."),
};
