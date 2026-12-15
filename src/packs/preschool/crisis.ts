/**
 * Förskolans krisplan: fem rutiner, hämtade från förskoleappen (docs/forskola.md). Stegen är förslag som
 * förskolan skriver om. Inga uppgifter om barn eller vårdnadshavare: deras nummer står på närvarolistan,
 * på papper. En nyckel som också finns i modulens eget innehåll (brand, olycka, hot) har samma rubrik där.
 */
import type { CrisisContent } from "@/modules/crisis/content";
import { t } from "../types";

export const preschoolCrisis: CrisisContent = {
  routines: [
    {
      key: "forsvunnet", title: t("Ett barn saknas", "A child is missing"),
      steps: [
        t("Räkna barnen direkt med närvarolistan. Ta reda på vem som saknas, och när och var barnet sågs sist.", "Count the children at once with the attendance list. Find out who is missing, and when and where the child was last seen."),
        t("En vuxen stannar med de andra barnen och räknar dem igen.", "One adult stays with the other children and counts them again."),
        t("Sök snabbt där barnet kan vara: toaletter, förråd, under sängar, bakom buskar och i närmaste omgivning. Börja med vatten och vägar.", "Search quickly where the child could be: toilets, storerooms, under beds, behind bushes and the immediate surroundings. Start with water and roads."),
        t("Har ni inte hittat barnet inom 10 minuter: ring 112. Säg att ett barn har försvunnit, hur gammalt barnet är och vad det har på sig.", "If you have not found the child within 10 minutes: ring 112. Say that a child is missing, how old the child is and what the child is wearing."),
        t("Ring den ansvariga på förskolan. Den ansvariga ringer vårdnadshavarna.", "Call the person in charge at the preschool. The person in charge calls the guardians."),
        t("Fortsätt leta tills polisen kommer, och gör som polisen säger.", "Keep searching until the police arrive, and do as the police say."),
        t("När barnet är hittat: ring 112 igen, och vårdnadshavarna. Rapportera händelsen samma dag, utan barnets namn.", "When the child is found: ring 112 again, and the guardians. Report the event the same day, without the child's name."),
      ],
    },
    {
      key: "brand", title: t("Det brinner", "There is a fire"),
      steps: [
        t("Rädda: få ut alla barn och vuxna. Ta närvarolistan med. Stäng dörrar efter er.", "Rescue: get all children and adults out. Take the attendance list with you. Close doors behind you."),
        t("Varna: ropa \"Det brinner\" och tryck på larmknappen om ni har en.", "Warn: shout \"Fire\" and press the alarm button if you have one."),
        t("Larma: ring 112. Säg adressen och om alla är ute.", "Call for help: ring 112. Give the address and say whether everyone is out."),
        t("Släck bara om det är litet och säkert: brandfilt på kastrullen, släckaren på en liten brand.", "Put it out only if it is small and safe: the fire blanket on a pan, the extinguisher on a small fire."),
        t("Gå till återsamlingsplatsen och räkna barnen med närvarolistan. Gå aldrig in igen.", "Go to the assembly point and count the children with the attendance list. Never go back in."),
        t("Möt räddningstjänsten och berätta om någon saknas.", "Meet the fire service and tell them if anyone is missing."),
        t("Ring den ansvariga. Den ansvariga ringer vårdnadshavarna.", "Call the person in charge. The person in charge calls the guardians."),
      ],
    },
    {
      key: "olycka", title: t("En allvarlig olycka eller akut sjukdom", "A serious accident or sudden illness"),
      steps: [
        t("Ta hand om den som är skadad eller sjuk. Ring 112 vid allvarlig skada, medvetslöshet eller svårt att andas.", "Look after the person who is injured or ill. Ring 112 for a serious injury, unconsciousness or difficulty breathing."),
        t("En vuxen tar hand om de andra barnen, på avstånd från olyckan.", "One adult looks after the other children, away from the accident."),
        t("Ge första hjälpen tills ambulansen kommer. Någon möter ambulansen vid grinden.", "Give first aid until the ambulance arrives. Someone meets the ambulance at the gate."),
        t("Ring vårdnadshavarna. En vuxen följer med i ambulansen om vårdnadshavarna inte hinner komma.", "Call the guardians. An adult goes along in the ambulance if the guardians cannot get there in time."),
        t("Ring den ansvariga.", "Call the person in charge."),
        t("Rapportera händelsen samma dag, utan barnets namn. En allvarlig olycka i personalen anmäls till Arbetsmiljöverket utan dröjsmål.", "Report the event the same day, without the child's name. A serious accident among the staff is reported to the Swedish Work Environment Authority without delay."),
      ],
    },
    {
      key: "hot", title: t("Hot eller våld", "Threats or violence"),
      steps: [
        t("Håll dig lugn och prata lugnt. Diskutera inte. Ställ dig mellan den som hotar och barnen om du kan.", "Stay calm and speak calmly. Do not argue. Stand between the person making threats and the children if you can."),
        t("Få bort barnen till ett annat rum med en annan vuxen. Lås om det går.", "Get the children away to another room with another adult. Lock the door if possible."),
        t("Ring 112 om någon är i fara. Ring 114 14 om det har lugnat sig.", "Ring 112 if anyone is in danger. Ring 114 14 if things have calmed down."),
        t("Lämna aldrig ut ett barn till någon som inte får hämta, även om personen hotar. Ring polisen.", "Never hand a child over to someone who is not allowed to collect the child, even if the person makes threats. Call the police."),
        t("Ring den ansvariga.", "Call the person in charge."),
        t("Skriv ner vad som hände medan du minns det, och prata med varandra efteråt. Personalens hälsa går före.", "Write down what happened while you remember it, and talk to each other afterwards. The staff's health comes first."),
      ],
    },
    {
      key: "dodsfall", title: t("Dödsfall eller svår sjukdom", "A death or serious illness"),
      steps: [
        t("Den ansvariga tar emot beskedet och tar reda på vad familjen vill att förskolan berättar.", "The person in charge receives the news and finds out what the family wants the preschool to tell others."),
        t("Berätta för personalen först, i lugn och ro.", "Tell the staff first, calmly and without hurry."),
        t("Bestäm tillsammans vad barnen får veta. Använd raka ord och svara ärligt på frågor.", "Decide together what the children are told. Use plain words and answer questions honestly."),
        t("Informera de andra vårdnadshavarna, om familjen vill det.", "Inform the other guardians, if the family wants that."),
        t("Ta hjälp av kommunens krisstöd eller företagshälsovården om personalen behöver.", "Get help from the municipality's crisis support or occupational health if the staff need it."),
        t("Tänk på högtider och årsdagar framåt.", "Think about holidays and anniversaries ahead."),
      ],
    },
  ],
  contacts: [
    t("Rektor eller förskolechef", "Head teacher"), t("Huvudmannen (styrelsens ordförande)", "The governing body (the chair of the board)"), t("Fastighetsjour eller hyresvärd", "Property emergency service or landlord"),
    t("Kommunens krisstöd", "The municipality's crisis support"), t("Företagshälsovård", "Occupational health"),
  ],
  privacy: t("Spara inga nummer till vårdnadshavare här. De står på närvarolistan, på papper.", "Do not save any guardians' numbers here. They are on the attendance list, on paper."),
};
