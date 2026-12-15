/**
 * Riskbedömningens frågor i paketet Allmänt företag (docs/risker.md, där källorna står). Frågorna är egna
 * formuleringar, skrivna så att Ja betyder att det är bra. Det som redan frågas i Kom igång-guiden
 * (rutiner, rapportering, brandskydd) frågas inte igen. Nycklarna byts aldrig när frågorna är i bruk.
 */
import type { RiskArea } from "@/modules/risks/content";
import { t } from "../types";

const premises: RiskArea = {
  slug: "lokaler",
  name: t("Lokaler och ordning", "Premises and tidiness"),
  intro: t("Ljus, luft, ljud och det man kan snubbla på.", "Light, air, noise and things to trip over."),
  questions: [
    { key: "lokaler.belysning", text: t("Är det tillräckligt ljust överallt där ni arbetar och går?", "Is it light enough everywhere you work and walk?"), action: t("Byt eller komplettera belysningen där det är för mörkt", "Replace or add lighting where it is too dark") },
    { key: "lokaler.luft", text: t("Är luften och temperaturen bra, både sommar och vinter?", "Are the air and the temperature good, in summer as well as winter?"), action: t("Se över ventilationen och temperaturen", "Go through the ventilation and the temperature") },
    { key: "lokaler.buller", text: t("Är ljudnivån så låg att ni kan prata med varandra utan att höja rösten?", "Is the noise level low enough for you to talk to each other without raising your voices?"), action: t("Ta reda på var bullret kommer ifrån och dämpa det, eller använd hörselskydd", "Find out where the noise comes from and reduce it, or use hearing protection") },
    { key: "lokaler.golv", text: t("Är golv, trappor och gångar hela, fria och inte hala?", "Are floors, stairs and aisles intact, clear and not slippery?"), action: t("Laga golven och håll gångarna fria", "Repair the floors and keep the aisles clear") },
    { key: "lokaler.el", text: t("Är sladdar, uttag och elcentraler hela, och fria från provisoriska kopplingar?", "Are cables, sockets and fuse boards intact, and free from makeshift connections?"), action: t("Byt trasiga sladdar och ta bort provisoriska kopplingar", "Replace damaged cables and remove makeshift connections") },
    { key: "lokaler.personal", text: t("Finns en plats för rast, omklädning och toalett som räcker för alla?", "Is there somewhere to take a break, change and use the toilet that is enough for everyone?"), action: t("Se över personalutrymmena", "Go through the staff facilities") },
  ],
};

const strain: RiskArea = {
  slug: "belastning",
  name: t("Lyft och arbetsställningar", "Lifting and working postures"),
  intro: t("Ryggen, axlarna och händerna. Belastning är den vanligaste orsaken till att någon får ont av jobbet.", "The back, the shoulders and the hands. Strain is the most common reason for work causing pain."),
  questions: [
    { key: "belastning.lyft", text: t("Går tunga lyft att göra med hjälpmedel, eller av två personer?", "Can heavy lifting be done with lifting aids, or by two people?"), action: t("Skaffa hjälpmedel för tunga lyft, eller bestäm att de görs av två", "Get lifting aids for heavy lifts, or decide that two people do them") },
    { key: "belastning.stallning", text: t("Kan arbetet göras utan att man länge står böjd, vriden eller med händerna över axelhöjd?", "Can the work be done without standing bent, twisted or with the hands above shoulder height for long?"), action: t("Ändra arbetshöjden eller arbetssättet där ställningarna är dåliga", "Change the working height or the method where the postures are poor") },
    { key: "belastning.upprepat", text: t("Varierar arbetet, så att ingen gör samma rörelse hela dagen?", "Does the work vary, so that nobody makes the same movement all day?"), action: t("Låt arbetsuppgifterna växla under dagen", "Let the tasks alternate during the day") },
    { key: "belastning.arbetsplats", text: t("Går arbetsplatserna att ställa in efter den som arbetar där, till exempel bord, stol och skärm?", "Can the workstations be adjusted to the person working there, such as desk, chair and screen?"), action: t("Se över arbetsplatserna så att de går att ställa in", "Go through the workstations so that they can be adjusted") },
    { key: "belastning.kunskap", text: t("Vet alla hur de lyfter och arbetar för att inte få ont?", "Does everyone know how to lift and work without getting hurt?"), action: t("Gå igenom lyftteknik och arbetsställningar med alla", "Go through lifting technique and working postures with everyone") },
  ],
};

const machines: RiskArea = {
  slug: "maskiner",
  name: t("Maskiner, verktyg och fordon", "Machines, tools and vehicles"),
  intro: t("Det som kan klämma, skära eller köra på någon. Har ni inget sådant svarar ni Gäller inte oss.", "What can crush, cut or run someone over. If you have none of this, answer Does not apply to us."),
  questions: [
    { key: "maskiner.skydd", text: t("Sitter skydden på maskinerna på plats, och fungerar nödstoppen?", "Are the guards on the machines in place, and do the emergency stops work?"), action: t("Sätt tillbaka skydden och prova nödstoppen", "Put the guards back and test the emergency stops") },
    { key: "maskiner.instruktion", text: t("Har alla som använder en maskin fått en genomgång och vet var instruktionen finns?", "Has everyone who uses a machine been shown how, and do they know where the instructions are?"), action: t("Gå igenom maskinerna med alla som använder dem", "Go through the machines with everyone who uses them") },
    { key: "maskiner.underhall", text: t("Sköts och kontrolleras maskiner, lyftredskap och tryckluft regelbundet?", "Are machines, lifting equipment and compressed air maintained and checked regularly?"), action: t("Gör en plan för underhåll och kontroll", "Make a plan for maintenance and checks") },
    { key: "maskiner.truck", text: t("Har alla som kör truck utbildning och ert skriftliga tillstånd?", "Does everyone who drives a forklift have training and your written permit?"), action: t("Skriv tillstånd för alla som kör truck, och boka utbildning för dem som saknar den", "Write permits for everyone who drives a forklift, and book training for those who lack it") },
    { key: "maskiner.trafik", text: t("Är gående och fordon åtskilda där truckar och bilar kör?", "Are pedestrians and vehicles kept apart where forklifts and cars drive?"), action: t("Märk upp gångvägar och körvägar", "Mark out walkways and traffic routes") },
    { key: "maskiner.hojd", text: t("Är stegar och ställningar hela, och finns skydd mot fall vid arbete på höjd?", "Are ladders and scaffolding intact, and is there fall protection for work at height?"), action: t("Byt trasiga stegar och ordna skydd mot fall", "Replace damaged ladders and arrange fall protection") },
    { key: "maskiner.skyddsutrustning", text: t("Finns den skyddsutrustning som behövs, och används den?", "Is the protective equipment that is needed available, and is it used?"), action: t("Skaffa den skyddsutrustning som saknas och bestäm när den ska användas", "Get the protective equipment that is missing and decide when it is to be used") },
  ],
};

const chemicals: RiskArea = {
  slug: "kemikalier",
  name: t("Kemikalier, damm och rök", "Chemicals, dust and fumes"),
  intro: t("Det som kan vara farligt att andas in eller få på huden. Även rengöringsmedel räknas.", "What can be dangerous to breathe in or get on the skin. Cleaning products count too."),
  questions: [
    { key: "kemi.forteckning", text: t("Finns en lista över de farliga kemiska produkterna ni har?", "Is there a list of the hazardous chemical products you have?"), action: t("Gör en förteckning över era farliga kemiska produkter", "Make a list of your hazardous chemical products") },
    { key: "kemi.datablad", text: t("Finns säkerhetsdatabladen för produkterna, och vet alla var?", "Are the safety data sheets for the products available, and does everyone know where?"), action: t("Samla säkerhetsdatabladen på ett ställe", "Collect the safety data sheets in one place") },
    { key: "kemi.markning", text: t("Är alla behållare märkta, också de ni har hällt över till själva?", "Are all containers labelled, including those you have decanted into yourselves?"), action: t("Märk alla behållare med namn och farosymbol", "Label all containers with name and hazard symbol") },
    { key: "kemi.forvaring", text: t("Förvaras kemikalierna säkert, och åtskilda där det behövs?", "Are the chemicals stored safely, and apart where needed?"), action: t("Ordna en säker förvaring av kemikalierna", "Arrange safe storage for the chemicals") },
    { key: "kemi.skydd", text: t("Finns handskar, skyddsglasögon och ögondusch där kemikalierna används?", "Are gloves, safety goggles and an eyewash available where the chemicals are used?"), action: t("Sätt upp skyddsutrustning och ögondusch där kemikalierna används", "Put up protective equipment and an eyewash where the chemicals are used") },
    { key: "kemi.damm", text: t("Sugs damm, rök och ångor ut där de uppstår?", "Are dust, fumes and vapours extracted where they arise?"), action: t("Ordna utsug där damm, rök eller ångor uppstår", "Arrange extraction where dust, fumes or vapours arise") },
  ],
};

const work: RiskArea = {
  slug: "arbetet",
  name: t("Arbetet och samarbetet", "The work and working together"),
  intro: t("Hur arbetet är ordnat och hur ni har det tillsammans. Stress och konflikter är också risker.", "How the work is organised and how you get on together. Stress and conflicts are risks too."),
  questions: [
    { key: "arbetet.mangd", text: t("Hinner alla med sitt arbete utan att det blir för mycket under lång tid?", "Does everyone manage their work without it being too much for a long time?"), action: t("Prata om arbetsmängden och vad som kan tas bort", "Talk about the workload and what can be dropped") },
    { key: "arbetet.uppgifter", text: t("Vet alla vad som ingår i deras arbete, och vad som ska göras först när tiden inte räcker?", "Does everyone know what their job includes, and what comes first when there is not enough time?"), action: t("Gör klart vad som ingår i varje persons arbete och vad som går först", "Make clear what each person's job includes and what comes first") },
    { key: "arbetet.kunskap", text: t("Har alla de kunskaper och den hjälp de behöver för sitt arbete?", "Does everyone have the knowledge and the help they need for their work?"), action: t("Ta reda på vad som behövs och planera utbildning", "Find out what is needed and plan training") },
    { key: "arbetet.tid", text: t("Fungerar arbetstider och raster, så att alla hinner återhämta sig?", "Do working hours and breaks work, so that everyone has time to recover?"), action: t("Se över arbetstider, raster och övertid", "Go through working hours, breaks and overtime") },
    { key: "arbetet.klimat", text: t("Fungerar samarbetet, och vågar alla säga vad de tycker?", "Does working together function, and does everyone dare to say what they think?"), action: t("Ta upp samarbetet på ett personalmöte", "Raise how you work together at a staff meeting") },
    { key: "arbetet.krankning", text: t("Är arbetsplatsen fri från kränkningar och utfrysning, och vet alla vart de vänder sig?", "Is the workplace free from victimisation and exclusion, and does everyone know where to turn?"), action: t("Gör en rutin för kränkande särbehandling och berätta om den", "Make a procedure for victimisation and tell people about it") },
  ],
};

const emergencies: RiskArea = {
  slug: "ensam",
  name: t("Ensamarbete, hot och resor", "Working alone, threats and travel"),
  intro: t("När någon är ensam, möter en hotfull person eller är ute på vägarna i tjänsten.", "When someone is alone, meets a threatening person or is on the road for work."),
  questions: [
    { key: "ensam.hjalp", text: t("Kan den som arbetar ensam snabbt få hjälp om något händer?", "Can someone who works alone get help quickly if something happens?"), action: t("Ordna så att den som arbetar ensam kan larma och få hjälp", "Arrange for anyone working alone to be able to raise the alarm and get help") },
    { key: "ensam.farligt", text: t("Görs riskfyllt arbete, till exempel på höjd eller med farliga maskiner, aldrig ensam?", "Is risky work, such as work at height or with dangerous machines, never done alone?"), action: t("Bestäm vilka arbeten som aldrig görs ensam", "Decide which jobs are never done alone") },
    { key: "ensam.hot", text: t("Vet personalen vad de gör om en kund eller besökare blir hotfull?", "Do the staff know what to do if a customer or visitor becomes threatening?"), action: t("Gör en rutin för hot och våld och gå igenom den", "Make a procedure for threats and violence and go through it") },
    { key: "ensam.pengar", text: t("Hanteras kontanter och stöldbegärliga varor så att ingen utsätts för risk?", "Are cash and goods that attract theft handled so that nobody is put at risk?"), action: t("Se över hur kontanter och stöldbegärliga varor hanteras", "Go through how cash and goods that attract theft are handled") },
    { key: "ensam.resor", text: t("Är resor i tjänsten säkra: hela fordon, rimliga körtider och ingen mobil i handen?", "Is travel for work safe: sound vehicles, reasonable driving times and no phone in the hand?"), action: t("Skriv regler för resor i tjänsten", "Write rules for travel for work") },
  ],
};

export const generalRisks: RiskArea[] = [premises, strain, machines, chemicals, work, emergencies];
