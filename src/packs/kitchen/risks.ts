/**
 * Riskbedömningens frågor i paketet Kök (docs/kok.md). Hämtade från kök-appen, skrivna så att Ja betyder
 * att det är bra. Det som redan frågas i Kom igång-guiden (rutiner, introduktion, brandskydd) frågas inte
 * igen. Nycklarna börjar med kok-, så att de inte krockar med andra pakets frågor, och byts aldrig när
 * frågorna är i bruk.
 */
import type { RiskArea } from "@/modules/risks/content";
import { t } from "../types";

const kitchen: RiskArea = {
  slug: "koket",
  name: t("Brännskador, knivar och maskiner", "Burns, knives and machines"),
  intro: t("De vanligaste olyckorna i ett kök: varmt, vasst och halt.", "The most common accidents in a kitchen: hot, sharp and slippery."),
  questions: [
    { key: "kok-koket.vantar", text: t("Finns grytlappar och ugnsvantar som skyddar både handen och underarmen?", "Are there pot holders and oven gloves that protect both the hand and the forearm?"), action: t("Köp längre ugnsvantar", "Buy longer oven gloves") },
    { key: "kok-koket.anga", text: t("Vet alla att man öppnar ugnen och kastrullocket bort från sig, så att ångan inte bränner?", "Does everyone know to open the oven and the pan lid away from themselves, so that the steam does not burn?"), action: t("Visa alla hur man öppnar ugn och lock utan att bränna sig", "Show everyone how to open the oven and lids without getting burnt") },
    { key: "kok-koket.olja", text: t("Byts oljan i fritösen först när den har svalnat, utan att någon bär het olja? (Svara Gäller inte oss om ni inte har någon fritös.)", "Is the oil in the deep fryer changed only once it has cooled, without anyone carrying hot oil? (Answer Does not apply to us if you have no deep fryer.)"), action: t("Gör en rutin för att byta olja i fritösen när den har svalnat", "Make a routine for changing the fryer oil once it has cooled") },
    { key: "kok-koket.knivar", text: t("Är knivarna vassa och förvaras de säkert, till exempel på en magnetlist?", "Are the knives sharp and stored safely, for example on a magnetic strip?"), action: t("Slipa knivarna och sätt upp en magnetlist", "Sharpen the knives and put up a magnetic strip") },
    { key: "kok-koket.skarhandske", text: t("Finns skärskyddshandske till mandolin och skärmaskin, och används den?", "Is there a cut-resistant glove for the mandoline and the slicer, and is it used?"), action: t("Köp en skärskyddshandske och häng den vid maskinerna", "Buy a cut-resistant glove and hang it by the machines") },
    { key: "kok-koket.maskiner", text: t("Har maskinerna (skärmaskin, mixer, degblandare) skydden på plats, och vet alla hur de används?", "Do the machines (slicer, mixer, dough mixer) have their guards in place, and does everyone know how to use them?"), action: t("Gå igenom maskinerna och deras skydd med personalen", "Go through the machines and their guards with the staff") },
    { key: "kok-koket.golv", text: t("Är golven halksäkra, och torkas spill och fett upp direkt?", "Are the floors slip-resistant, and are spills and grease wiped up straight away?"), action: t("Bestäm hur spill torkas upp, och se över golven", "Decide how spills are wiped up, and look over the floors") },
    { key: "kok-koket.skor", text: t("Har alla i köket halkfria skor som skyddar fötterna?", "Does everyone in the kitchen have non-slip shoes that protect the feet?"), action: t("Se till att alla har halkfria skor", "Make sure everyone has non-slip shoes") },
    { key: "kok-koket.forstahjalpen", text: t("Finns en påfylld låda för första hjälpen med brännskadeförband, och vet alla var den står?", "Is there a stocked first aid kit with burn dressings, and does everyone know where it is?"), action: t("Fyll på lådan för första hjälpen med brännskadeförband och visa alla var den står", "Stock the first aid kit with burn dressings and show everyone where it is") },
    { key: "kok-koket.brannskada", text: t("Vet alla att en brännskada ska kylas med svalt vatten i 15 minuter?", "Does everyone know that a burn is to be cooled with cool water for 15 minutes?"), action: t("Sätt upp en lapp om hur man kyler en brännskada", "Put up a note on how to cool a burn") },
  ],
};

const chemicals: RiskArea = {
  slug: "kemikalier",
  name: t("Kemikalier, disk och händer", "Chemicals, dishwashing and hands"),
  intro: t("Disk- och rengöringsmedel kan vara frätande, och händer som ofta är blöta får lätt eksem.", "Dishwashing and cleaning agents can be corrosive, and hands that are often wet easily get eczema."),
  questions: [
    { key: "kok-kemi.datablad", text: t("Finns säkerhetsdatablad för disk- och rengöringsmedlen, samlade på ett ställe?", "Are there safety data sheets for the dishwashing and cleaning agents, kept in one place?"), action: t("Be leverantören om säkerhetsdatabladen och samla dem i en pärm", "Ask the supplier for the safety data sheets and keep them in a binder") },
    { key: "kok-kemi.dosering", text: t("Doseras diskmedel och rengöringsmedel automatiskt eller med mått, så att ingen häller koncentrat för hand?", "Are dishwashing and cleaning agents dosed automatically or with a measure, so that nobody pours concentrate by hand?"), action: t("Skaffa doserare eller mått till rengöringsmedlen", "Get dispensers or measures for the cleaning agents") },
    { key: "kok-kemi.skydd", text: t("Finns skyddshandskar och skyddsglasögon för starka medel, till exempel ugnsrengöring och avkalkning?", "Are there protective gloves and safety goggles for strong agents, such as oven cleaner and descaler?"), action: t("Köp skyddshandskar och skyddsglasögon till de starka medlen", "Buy protective gloves and safety goggles for the strong agents") },
    { key: "kok-kemi.ogon", text: t("Finns en ögonspolflaska där starka medel används?", "Is there an eyewash bottle where strong agents are used?"), action: t("Sätt upp en ögonspolflaska vid disken", "Put up an eyewash bottle by the dishwashing area") },
    { key: "kok-kemi.forvaring", text: t("Förvaras kemikalierna i originalförpackningen och åtskilda från maten?", "Are the chemicals kept in their original packaging and apart from the food?"), action: t("Ge kemikalierna en egen hylla, långt från maten", "Give the chemicals a shelf of their own, far from the food") },
    { key: "kok-kemi.hander", text: t("Skyddas händerna vid diskning och annat blött arbete, till exempel med handskar och handkräm?", "Are the hands protected during dishwashing and other wet work, for example with gloves and hand cream?"), action: t("Skaffa handskar och handkräm för blött arbete", "Get gloves and hand cream for wet work") },
  ],
};

const lifting: RiskArea = {
  slug: "lyft",
  name: t("Lyft och arbetsställningar", "Lifting and working postures"),
  intro: t("Tunga leveranser, stora kastruller och många timmar på fötterna.", "Heavy deliveries, big pans and many hours on your feet."),
  questions: [
    { key: "kok-lyft.tunga", text: t("Går det att flytta tunga saker (leveranser, stora kastruller, oljedunkar) utan att bära dem långt?", "Can heavy things (deliveries, big pans, oil containers) be moved without carrying them far?"), action: t("Skaffa en vagn för leveranser och tunga kastruller", "Get a trolley for deliveries and heavy pans") },
    { key: "kok-lyft.hyllor", text: t("Står tunga saker i midjehöjd i lagret och kylrummet?", "Are heavy things kept at waist height in the store and the cold room?"), action: t("Flytta tunga saker till midjehöjd", "Move heavy things to waist height") },
    { key: "kok-lyft.bankar", text: t("Har arbetsbänkarna en höjd som passar dem som arbetar där?", "Are the worktops at a height that suits those who work there?"), action: t("Se över höjden på arbetsbänkarna", "Look over the height of the worktops") },
    { key: "kok-lyft.sta", text: t("Finns mattor där man står länge, och kan personalen växla mellan olika uppgifter?", "Are there mats where people stand for long, and can the staff switch between different tasks?"), action: t("Lägg ut ståmattor och växla mellan uppgifterna", "Put out standing mats and switch between tasks") },
    { key: "kok-lyft.disk", text: t("Är disken ordnad så att backar och kantiner inte behöver lyftas högt eller bäras långt?", "Is the dishwashing area arranged so that crates and containers need not be lifted high or carried far?"), action: t("Ordna disken så att det blir färre tunga lyft", "Arrange the dishwashing area so that there is less heavy lifting") },
  ],
};

const work: RiskArea = {
  slug: "arbetet",
  name: t("Arbetstider, stress och samarbete", "Working hours, stress and teamwork"),
  intro: t("Hur arbetet är ordnat. Stress, långa pass och ett hårt klimat i köket är också risker.", "How the work is organised. Stress, long shifts and a harsh climate in the kitchen are risks too."),
  questions: [
    { key: "kok-arbetet.mangd", text: t("Går det att hinna med arbetet utan att det blir för mycket under lång tid?", "Can the work be done without it being too much for a long time?"), action: t("Prata om arbetsbelastningen och vad som kan göras annorlunda", "Talk about the workload and what could be done differently") },
    { key: "kok-arbetet.rast", text: t("Hinner alla ta rast och äta, även när det är mycket?", "Does everyone have time for a break and to eat, even when it is busy?"), action: t("Bestäm hur rasterna ordnas när det är mycket", "Decide how breaks are arranged when it is busy") },
    { key: "kok-arbetet.schema", text: t("Får personalen schemat i god tid, med vila mellan passen?", "Do the staff get the schedule in good time, with rest between shifts?"), action: t("Lägg schemat tidigare och se över vilan mellan passen", "Set the schedule earlier and look over the rest between shifts") },
    { key: "kok-arbetet.uppgifter", text: t("Vet alla vad som ingår i deras arbete?", "Does everyone know what their work includes?"), action: t("Skriv ner vad som ingår i varje persons arbete", "Write down what each person's work includes") },
    { key: "kok-arbetet.stod", text: t("Finns det alltid någon att fråga om hjälp?", "Is there always someone to ask for help?"), action: t("Bestäm vem personalen kan fråga", "Decide whom the staff can ask") },
    { key: "kok-arbetet.klimat", text: t("Är tonen i köket bra, även när det är stressigt?", "Is the tone in the kitchen good, even when it is stressful?"), action: t("Prata om hur ni vill ha det i köket", "Talk about how you want things to be in the kitchen") },
    { key: "kok-arbetet.krankning", text: t("Är arbetsplatsen fri från kränkningar och sexuella trakasserier, både från kollegor och gäster?", "Is the workplace free from victimisation and sexual harassment, from both colleagues and guests?"), action: t("Gör en rutin för kränkningar och trakasserier", "Make a routine for victimisation and harassment") },
    { key: "kok-arbetet.ensam", text: t("Är det tryggt att vara ensam vid öppning och stängning?", "Is it safe to be alone when opening and closing?"), action: t("Gör en rutin för ensamarbete vid öppning och stängning", "Make a routine for working alone when opening and closing") },
    { key: "kok-arbetet.halsovard", text: t("Vet ni var ni får hjälp utifrån, till exempel av företagshälsovård?", "Do you know where to get outside help, for example from occupational health services?"), action: t("Ta reda på vilken företagshälsovård ni kan anlita", "Find out which occupational health service you can use") },
  ],
};

const guests: RiskArea = {
  slug: "gaster",
  name: t("Gäster, hot och kontanter", "Guests, threats and cash"),
  intro: t("Att möta gäster är det mesta av jobbet. Ibland blir någon hotfull.", "Meeting guests is most of the job. Sometimes someone becomes threatening."),
  questions: [
    { key: "kok-gaster.larm", text: t("Kan personalen snabbt larma eller få hjälp om en gäst blir hotfull?", "Can the staff quickly raise the alarm or get help if a guest becomes threatening?"), action: t("Bestäm hur personalen larmar, till exempel ett larm eller ett kodord", "Decide how the staff raise the alarm, for example an alarm or a code word") },
    { key: "kok-gaster.stokiga", text: t("Vet personalen hur de gör med berusade eller stökiga gäster?", "Do the staff know what to do with drunk or rowdy guests?"), action: t("Gå igenom hur ni gör med berusade och stökiga gäster", "Go through what you do with drunk and rowdy guests") },
    { key: "kok-gaster.kontanter", text: t("Finns det lite kontanter i kassan, så att det inte lockar till rån?", "Is there little cash in the till, so that it does not invite robbery?"), action: t("Ta ut kontanter ur kassan oftare, eller ta bara emot kort", "Empty the till of cash more often, or take cards only") },
    { key: "kok-gaster.hem", text: t("Är det tryggt att ta sig hem efter ett sent pass?", "Is it safe to get home after a late shift?"), action: t("Se över hur personalen tar sig hem efter sena pass", "Look over how the staff get home after late shifts") },
    { key: "kok-gaster.efter", text: t("Vet ni hur ni tar hand om varandra efter en svår händelse?", "Do you know how you look after each other after a difficult event?"), action: t("Bestäm hur ni tar hand om varandra efter en svår händelse", "Decide how you look after each other after a difficult event") },
  ],
};

const premises: RiskArea = {
  slug: "lokalerna",
  name: t("Lokalerna", "The premises"),
  intro: t("Värme, luft, ljud och utrymmen för personalen.", "Heat, air, noise and spaces for the staff."),
  questions: [
    { key: "kok-lokal.varme", text: t("Går det att hålla en rimlig temperatur i köket när det är varmt ute?", "Can the kitchen be kept at a reasonable temperature when it is hot outside?"), action: t("Se över hur köket kan hållas svalare, till exempel med fläktar", "Look over how the kitchen can be kept cooler, for example with fans") },
    { key: "kok-lokal.luft", text: t("Fungerar köksfläkten och ventilationen, utan os och instängd luft?", "Do the extractor and the ventilation work, without fumes and stuffy air?"), action: t("Be hyresvärden kontrollera ventilationen", "Ask the landlord to check the ventilation") },
    { key: "kok-lokal.ljus", text: t("Är det tillräckligt ljust där man arbetar med knivar och varma kärl?", "Is it light enough where people work with knives and hot vessels?"), action: t("Se över belysningen i köket", "Look over the lighting in the kitchen") },
    { key: "kok-lokal.buller", text: t("Är ljudnivån rimlig, till exempel i disken?", "Is the noise level reasonable, for example in the dishwashing area?"), action: t("Minska bullret i disken", "Reduce the noise in the dishwashing area") },
    { key: "kok-lokal.gangar", text: t("Är gångarna fria och tillräckligt breda, så att ingen krockar med något varmt?", "Are the aisles clear and wide enough, so that nobody collides with something hot?"), action: t("Röj gångarna och bestäm platser för vagnar och backar", "Clear the aisles and decide places for trolleys and crates") },
    { key: "kok-lokal.el", text: t("Är sladdar, uttag och maskiner hela, och hålls el borta från vatten?", "Are cables, sockets and machines intact, and is electricity kept away from water?"), action: t("Byt trasiga sladdar och flytta el från vatten", "Replace damaged cables and move electricity away from water") },
    { key: "kok-lokal.kylrum", text: t("Går kylrum och frysrum att öppna inifrån? (Svara Gäller inte oss om ni inte har några.)", "Can cold rooms and freezer rooms be opened from the inside? (Answer Does not apply to us if you have none.)"), action: t("Kontrollera att kylrum och frysrum går att öppna inifrån", "Check that cold rooms and freezer rooms can be opened from the inside") },
    { key: "kok-lokal.rast", text: t("Finns en plats där personalen kan ta rast, och plats för kläder och en personaltoalett?", "Is there a place where the staff can take a break, and room for clothes and a staff toilet?"), action: t("Ordna en plats för rast och omklädning", "Arrange a place for breaks and changing") },
  ],
};

export const kitchenRisks: RiskArea[] = [kitchen, chemicals, lifting, work, guests, premises];
