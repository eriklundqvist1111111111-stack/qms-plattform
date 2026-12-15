/**
 * Kökets krisplan: sju rutiner, hämtade från kök-appen (docs/kok.md). Stegen är förslag som köket skriver
 * om. Inga uppgifter om gäster: en gäst som blir sjuk rapporteras utan namn.
 */
import type { CrisisContent } from "@/modules/crisis/content";
import { t } from "../types";

export const kitchenCrisis: CrisisContent = {
  routines: [
    {
      key: "brand", title: t("Det brinner", "There is a fire"),
      steps: [
        t("Rädda: få ut alla gäster och all personal. Visa vägen till närmaste nödutgång. Stäng dörrar efter er.", "Rescue: get all guests and staff out. Show the way to the nearest emergency exit. Close doors behind you."),
        t("Varna: ropa \"Det brinner\" och tryck på larmknappen om ni har en.", "Warn: shout \"Fire\" and press the alarm button if you have one."),
        t("Larma: ring 112. Säg adressen och om alla är ute.", "Call for help: ring 112. Give the address and say whether everyone is out."),
        t("Släck bara om det är litet och säkert. Brand i fritösen eller en kastrull: lägg på locket eller brandfilten. Aldrig vatten på het olja.", "Put it out only if it is small and safe. A fire in the fryer or a pan: put on the lid or the fire blanket. Never water on hot oil."),
        t("Stäng av spisen, fritösen och köksfläkten om det går utan risk.", "Switch off the cooker, the fryer and the extractor fan if it can be done without risk."),
        t("Samlas på återsamlingsplatsen och räkna personalen. Gå aldrig in igen.", "Gather at the assembly point and count the staff. Never go back in."),
        t("Möt räddningstjänsten och berätta om någon saknas. Ring den ansvariga.", "Meet the fire service and tell them if anyone is missing. Call the person in charge."),
      ],
    },
    {
      key: "allergi", title: t("En gäst får en allergisk reaktion", "A guest has an allergic reaction"),
      steps: [
        t("Ring 112 direkt om gästen har svårt att andas, svullnar i munnen eller halsen, blir yr eller blek.", "Ring 112 at once if the guest has difficulty breathing, swelling in the mouth or throat, or becomes dizzy or pale."),
        t("Har gästen en adrenalinpenna: hjälp gästen att ta den. Ring 112 även om det blir bättre.", "If the guest has an adrenaline pen: help the guest to use it. Ring 112 even if things improve."),
        t("Låt gästen sitta eller ligga, och lämna aldrig gästen ensam. Någon möter ambulansen vid dörren.", "Let the guest sit or lie down, and never leave the guest alone. Someone meets the ambulance at the door."),
        t("Ta reda på vad gästen åt. Spara maten och ta fram ingredienserna och förpackningarna.", "Find out what the guest ate. Keep the food and get out the ingredients and the packaging."),
        t("Ring den ansvariga, och rapportera händelsen samma dag. Inga namn på gästen.", "Call the person in charge, and report the event the same day. No names of the guest."),
      ],
    },
    {
      key: "matforgiftning", title: t("Gäster blir sjuka av maten", "Guests fall ill from the food"),
      steps: [
        t("Ta reda på vad gästerna åt och när. Skriv ner det, utan gästernas namn.", "Find out what the guests ate and when. Write it down, without the guests' names."),
        t("Spara det som finns kvar av maten: frys in det, märkt med datum. Kommunen kan vilja ta prov.", "Keep what is left of the food: freeze it, marked with the date. The municipality may want to take samples."),
        t("Ställ undan samma mat och varor. Servera dem inte förrän ni vet mer.", "Set aside the same food and goods. Do not serve them until you know more."),
        t("Ring kommunens livsmedelskontroll och berätta vad som har hänt.", "Call the municipality's food control and tell them what has happened."),
        t("Den som har magsjuka i personalen hanterar inte mat.", "Staff with a stomach bug do not handle food."),
        t("Rapportera händelsen samma dag.", "Report the event the same day."),
      ],
    },
    {
      key: "hot-ran", title: t("Hot, våld eller rån", "Threats, violence or robbery"),
      steps: [
        t("Rån: gör som rånaren säger och gör inget motstånd. Titta noga, så att du minns hur personen såg ut.", "Robbery: do as the robber says and do not resist. Look carefully, so that you remember what the person looked like."),
        t("Hotfull gäst: håll dig lugn, prata lugnt och håll avstånd. Hämta en kollega. Be gästen gå.", "Threatening guest: stay calm, speak calmly and keep your distance. Fetch a colleague. Ask the guest to leave."),
        t("Ring 112 om någon är i fara, eller när rånaren har gått. Ring 114 14 om det har lugnat sig.", "Ring 112 if anyone is in danger, or when the robber has left. Ring 114 14 if things have calmed down."),
        t("Efter ett rån: lås dörren och rör ingenting som rånaren har rört.", "After a robbery: lock the door and do not touch anything the robber touched."),
        t("Ring den ansvariga. Ta hand om varandra, och skriv ner vad som hände medan du minns det.", "Call the person in charge. Look after each other, and write down what happened while you remember it."),
        t("Rapportera händelsen samma dag. Allvarliga händelser anmäls till Arbetsmiljöverket.", "Report the event the same day. Serious events are reported to the Swedish Work Environment Authority."),
      ],
    },
    {
      key: "strom", title: t("Strömmen går eller kylarna slutar fungera", "The power goes or the fridges stop working"),
      steps: [
        t("Håll dörrarna till kylar och frysar stängda.", "Keep the doors of fridges and freezers closed."),
        t("Skriv upp när det hände och mät temperaturen i kylarna.", "Write down when it happened and measure the temperature in the fridges."),
        t("Ring elbolagets felanmälan eller kylservice. Fastighetsjouren om det gäller hela huset.", "Call the power company's fault line or the refrigeration service. The property emergency service if it affects the whole building."),
        t("Laga inte ny mat som ska kylas. Flytta det viktigaste till en kyl som fungerar, om det finns.", "Do not cook new food that needs chilling. Move the most important items to a fridge that works, if there is one."),
        t("När det fungerar igen: mät temperaturen. Har maten varit för varm för länge, släng den hellre än att servera den.", "When it works again: measure the temperature. If the food has been too warm for too long, throw it away rather than serve it."),
        t("Rapportera det som fick slängas.", "Report what had to be thrown away."),
      ],
    },
    {
      key: "vatten", title: t("Vattnet är avstängt eller inte drickbart", "The water is off or not safe to drink"),
      steps: [
        t("Laga ingen mat som behöver vatten, och diska inte, tills vattnet fungerar.", "Do not cook food that needs water, and do not wash up, until the water works."),
        t("Följ kommunens råd. Ska vattnet kokas: koka det som används till mat och dryck.", "Follow the municipality's advice. If the water is to be boiled: boil what is used for food and drink."),
        t("Ordna handtvätt med vatten i dunkar, eller stäng köket.", "Arrange hand washing with water in containers, or close the kitchen."),
        t("Ring den ansvariga och fastighetsjouren.", "Call the person in charge and the property emergency service."),
      ],
    },
    {
      key: "aterkallelse", title: t("En vara återkallas", "A product is recalled"),
      steps: [
        t("Kontrollera om ni har varan: namn, bäst före-datum och batchnummer.", "Check whether you have the product: name, best-before date and batch number."),
        t("Ställ undan den och märk den \"Får inte användas\".", "Set it aside and mark it \"Not to be used\"."),
        t("Ring leverantören och fråga vad ni ska göra med varan.", "Call the supplier and ask what you should do with the product."),
        t("Ta reda på om varan har serverats. Kan gäster ha blivit sjuka: ring kommunens livsmedelskontroll.", "Find out whether the product has been served. If guests may have fallen ill: call the municipality's food control."),
        t("Rapportera händelsen.", "Report the event."),
      ],
    },
  ],
  contacts: [
    t("Ägaren", "The owner"), t("Kökschefen", "The head chef"), t("Fastighetsjour eller hyresvärd", "Property emergency service or landlord"), t("Elbolagets felanmälan", "Power company fault line"),
    t("Kylservice", "Refrigeration service"), t("Kommunens livsmedelskontroll", "The municipality's food control"), t("Larmbolaget", "Alarm company"), t("Företagshälsovård", "Occupational health"),
  ],
  privacy: t("Spara inga nummer till gäster här.", "Do not save any guests' numbers here."),
};
