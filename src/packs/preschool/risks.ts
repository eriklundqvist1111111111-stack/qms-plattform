/**
 * Riskbedömningens frågor i paketet Förskola (docs/forskola.md). Hämtade från förskoleappen, skrivna så
 * att Ja betyder att det är bra. Det som redan frågas i Kom igång-guiden (rutiner, rapportering,
 * introduktion, brandskydd) frågas inte igen. Nycklarna börjar med forskola-, så att de inte krockar med
 * andra pakets frågor, och byts aldrig när frågorna är i bruk.
 */
import type { RiskArea, RiskQuestion } from "@/modules/risks/content";
import { t } from "../types";

/** En fråga, kort skriven: nyckeln, frågan och förslaget på åtgärd vid Nej, på svenska och engelska. */
const q = (key: string, sv: string, en: string, actionSv: string, actionEn: string): RiskQuestion => ({ key: `forskola-${key}`, text: t(sv, en), action: t(actionSv, actionEn) });

const health: RiskArea = {
  slug: "halsa",
  name: t("Första hjälpen, smitta och kemikalier", "First aid, infection and chemicals"),
  intro: t("Det som behövs när någon skadar sig eller blir sjuk, och det som kan vara giftigt.", "What is needed when someone is injured or falls ill, and what may be poisonous."),
  questions: [
    q("forsta.kurs", "Har alla i personalen gått en kurs i första hjälpen och HLR för barn och vuxna?", "Have all the staff taken a course in first aid and CPR for children and adults?", "Boka en kurs i första hjälpen och HLR för barn och vuxna", "Book a course in first aid and CPR for children and adults"),
    q("forsta.repetition", "Repeterar ni första hjälpen regelbundet?", "Do you refresh your first aid training regularly?", "Planera en repetition av första hjälpen", "Plan a refresher in first aid"),
    q("forsta.lada", "Finns en påfylld låda för första hjälpen, och vet alla var den står?", "Is there a stocked first aid kit, and does everyone know where it is?", "Fyll på lådan för första hjälpen och visa alla var den står", "Restock the first aid kit and show everyone where it is"),
    q("forsta.ansvar", "Är det bestämt vem som fyller på lådan för första hjälpen?", "Has it been decided who restocks the first aid kit?", "Bestäm vem som fyller på lådan för första hjälpen", "Decide who restocks the first aid kit"),
    q("smitta.rutin", "Har ni rutiner som minskar smitta, till exempel handtvätt med barnen och rengöring av leksaker?", "Do you have routines that reduce infection, such as hand washing with the children and cleaning of toys?", "Skriv enkla rutiner för handtvätt och rengöring av leksaker", "Write simple routines for hand washing and cleaning of toys"),
    q("smitta.handskar", "Finns engångshandskar vid skötbord och toaletter, och används de vid blöjbyte och kräkningar?", "Are there disposable gloves at the changing tables and toilets, and are they used for nappy changes and vomit?", "Sätt upp engångshandskar vid skötbord och toaletter", "Put disposable gloves at the changing tables and toilets"),
    q("smitta.kunskap", "Vet alla vilka smittor som är vanliga på förskolan och hur man skyddar sig?", "Does everyone know which infections are common at a preschool and how to protect themselves?", "Gå igenom vanliga smittor och hur man skyddar sig", "Go through common infections and how to protect yourself"),
    q("smitta.spruta", "Om ett barn behöver medicin med spruta, till exempel insulin: vet personalen hur det görs säkert?", "If a child needs medicine by injection, such as insulin: do the staff know how to do it safely?", "Gör en rutin för medicin med spruta", "Make a routine for medicine by injection"),
    q("kemi.inlast", "Är rengöringsmedel, kemikalier och läkemedel inlåsta?", "Are cleaning agents, chemicals and medicines locked away?", "Lås in rengöringsmedel, kemikalier och läkemedel", "Lock away cleaning agents, chemicals and medicines"),
    q("kemi.datablad", "Finns säkerhetsdatablad för de produkter som kan vara farliga?", "Are there safety data sheets for the products that may be dangerous?", "Samla säkerhetsdatabladen på ett ställe", "Keep the safety data sheets in one place"),
  ],
};

const work: RiskArea = {
  slug: "arbetet",
  name: t("Arbetet och samarbetet", "The work and working together"),
  intro: t("Hur arbetet är ordnat och hur ni har det tillsammans. Stress och konflikter är också risker.", "How the work is organised and how you get on together. Stress and conflicts are risks too."),
  questions: [
    q("org.mangd", "Hinner alla med sitt arbete utan att det blir för mycket under lång tid?", "Does everyone manage their work without it being too much for a long time?", "Prata om arbetsmängden och vad som kan tas bort", "Talk about the workload and what can be taken away"),
    q("org.uppgifter", "Vet alla vad som ingår i deras arbete?", "Does everyone know what their job includes?", "Skriv ner vad som ingår i varje persons arbete", "Write down what each person's job includes"),
    q("org.kunskap", "Har alla de kunskaper och den hjälp som behövs för sitt arbete?", "Does everyone have the knowledge and the help they need for their work?", "Ta reda på vad som behövs och planera utbildning", "Find out what is needed and plan training"),
    q("org.paverka", "Kan personalen vara med och bestämma hur arbetet läggs upp?", "Can the staff take part in deciding how the work is arranged?", "Låt personalen vara med när arbetet planeras", "Let the staff take part when the work is planned"),
    q("org.schema", "Fungerar schema, raster och semesterplanering?", "Do the schedule, breaks and holiday planning work?", "Se över schema, raster och semesterplaneringen", "Look over the schedule, breaks and holiday planning"),
    q("org.samtal", "Har alla ett medarbetarsamtal minst en gång om året?", "Does everyone have a staff appraisal at least once a year?", "Boka medarbetarsamtal med alla", "Book staff appraisals with everyone"),
    q("org.stod", "Finns det alltid någon att fråga om hjälp eller stöd?", "Is there always someone to ask for help or support?", "Bestäm vem personalen kan vända sig till", "Decide who the staff can turn to"),
    q("org.klimat", "Fungerar samarbetet, och vågar alla säga vad de tycker?", "Does the teamwork function, and does everyone dare to say what they think?", "Ta upp samarbetet på ett personalmöte", "Raise the teamwork at a staff meeting"),
    q("org.krankning", "Är arbetsplatsen fri från kränkningar och utfrysning mellan vuxna?", "Is the workplace free from victimisation and exclusion between adults?", "Gör en rutin för kränkningar mellan vuxna", "Make a routine for victimisation between adults"),
    q("org.konflikter", "Tas konflikter om hand så snart de märks?", "Are conflicts dealt with as soon as they are noticed?", "Bestäm hur ni tar hand om konflikter", "Decide how you deal with conflicts"),
    q("org.ensam", "Är det tryggt att vara ensam vid öppning och stängning?", "Is it safe to be alone when opening and closing?", "Gör en rutin för ensamarbete vid öppning och stängning", "Make a routine for working alone when opening and closing"),
    q("org.hot", "Vet personalen vad de gör om en vuxen blir hotfull, till exempel vid hämtning?", "Do the staff know what to do if an adult becomes threatening, for example at pick-up?", "Gå igenom rutinen för hot och våld", "Go through the routine for threats and violence"),
    q("org.efter", "Vet ni hur ni tar hand om varandra efter en svår händelse?", "Do you know how you look after each other after a difficult event?", "Bestäm hur ni tar hand om varandra efter en svår händelse", "Decide how you look after each other after a difficult event"),
    q("org.halsovard", "Vet ni var ni får hjälp utifrån, till exempel av företagshälsovård?", "Do you know where you can get outside help, for example from occupational health?", "Ta reda på vilken företagshälsovård ni kan anlita", "Find out which occupational health service you can use"),
  ],
};

const premises: RiskArea = {
  slug: "lokalerna",
  name: t("Lokalerna", "The premises"),
  intro: t("Ljus, luft, ljud och utrymmen för personalen.", "Light, air, sound and spaces for the staff."),
  questions: [
    q("lok.ljus", "Är det tillräckligt ljust i lokalerna?", "Is there enough light in the premises?", "Se över belysningen", "Look over the lighting"),
    q("lok.luft", "Är luften bra, utan instängd luft eller lukt?", "Is the air good, without stuffiness or smells?", "Be hyresvärden kontrollera ventilationen", "Ask the landlord to check the ventilation"),
    q("lok.temperatur", "Är temperaturen bra både sommar och vinter, utan besvärande drag?", "Is the temperature good in both summer and winter, without troublesome draughts?", "Ta upp temperaturen och draget med hyresvärden", "Raise the temperature and the draughts with the landlord"),
    q("lok.buller", "Är ljudnivån rimlig, till exempel med ljuddämpning och lugna stunder?", "Is the noise level reasonable, for example with sound absorption and quiet times?", "Minska bullret, till exempel med ljuddämpning och mindre grupper", "Reduce the noise, for example with sound absorption and smaller groups"),
    q("lok.rast", "Finns en plats där personalen kan ta rast och äta, med kylskåp och mikro?", "Is there a place where the staff can take a break and eat, with a fridge and a microwave?", "Ordna en plats för personalens rast", "Arrange a place for the staff's breaks"),
    q("lok.klader", "Finns plats för personalens kläder och en personaltoalett?", "Is there room for the staff's clothes, and a staff toilet?", "Ordna plats för personalens kläder", "Arrange room for the staff's clothes"),
    q("lok.ordning", "Är det ordning, så att ingen snubblar på saker inne?", "Is it tidy, so that nobody trips over things indoors?", "Bestäm platser för sakerna och städa undan", "Decide where things belong and tidy up"),
    q("lok.stad", "Fungerar städningen, och finns ett låst städutrymme med vask?", "Does the cleaning work, and is there a locked cleaning cupboard with a sink?", "Se över städningen och städutrymmet", "Look over the cleaning and the cleaning cupboard"),
    q("lok.el", "Är sladdar, uttag och lampor hela, med skydd i uttagen där barnen är?", "Are cables, sockets and lamps intact, with covers on the sockets where the children are?", "Byt trasiga sladdar och sätt skydd i uttagen", "Replace damaged cables and put covers on the sockets"),
    q("lok.kok", "Är köket säkert, till exempel med varma ytor och knivar?", "Is the kitchen safe, for example with hot surfaces and knives?", "Gå igenom riskerna i köket", "Go through the risks in the kitchen"),
  ],
};

const yard: RiskArea = {
  slug: "garden",
  name: t("Gården", "The yard"),
  intro: t("Där barnen leker ute. Lekredskapen kontrolleras med checklistan för gården.", "Where the children play outdoors. The play equipment is checked with the checklist for the yard."),
  questions: [
    q("ute.passar", "Passar gården barnen, med plats och redskap för deras ålder?", "Does the yard suit the children, with space and equipment for their age?", "Se över gårdens redskap och plats", "Look over the yard's equipment and space"),
    q("ute.uppsikt", "Går det att se hela gården där barnen leker?", "Can the whole yard where the children play be seen?", "Bestäm var de vuxna står så att hela gården syns", "Decide where the adults stand so that the whole yard can be seen"),
    q("ute.grind", "Är grindar och staket hela, så att barnen inte kan ta sig ut?", "Are the gates and fences intact, so that the children cannot get out?", "Laga grindar och staket", "Repair the gates and fences"),
    q("ute.giftigt", "Är gården fri från giftiga växter och svampar som barnen kan komma åt?", "Is the yard free from poisonous plants and fungi that the children can reach?", "Ta bort giftiga växter från gården", "Remove poisonous plants from the yard"),
    q("ute.vinter", "Tar ni bort is, snö och istappar på vintern?", "Do you remove ice, snow and icicles in winter?", "Bestäm vem som tar bort is och snö", "Decide who removes ice and snow"),
  ],
};

const lifting: RiskArea = {
  slug: "lyft",
  name: t("Lyft och arbetsställningar", "Lifting and working postures"),
  intro: t("Ryggen, axlarna och knäna. Den vanligaste orsaken till att personal i förskolan får ont.", "The back, the shoulders and the knees. The most common reason preschool staff get pain."),
  questions: [
    q("erg.kunskap", "Vet alla hur man arbetar för att inte få ont i rygg och axlar?", "Does everyone know how to work so as not to get pain in the back and shoulders?", "Gå igenom hur man lyfter och arbetar skonsamt", "Go through how to lift and work gently"),
    q("erg.teknik", "Övar ni lyft och arbetsteknik då och då?", "Do you practise lifting and working technique from time to time?", "Planera en genomgång av lyft och arbetsteknik", "Plan a session on lifting and working technique"),
    q("erg.vuxenhojd", "Finns det bord och stolar i vuxenhöjd?", "Are there tables and chairs at adult height?", "Skaffa stolar och bord i vuxenhöjd", "Get chairs and tables at adult height"),
    q("erg.skotbord", "Går skötbordet att höja och sänka, med vatten nära?", "Can the changing table be raised and lowered, with water close by?", "Skaffa ett skötbord som går att höja och sänka", "Get a changing table that can be raised and lowered"),
    q("erg.trappa", "Kan barnen klättra upp på skötbordet själva, så att ni slipper lyfta?", "Can the children climb up onto the changing table themselves, so that you do not have to lift?", "Sätt en trappa vid skötbordet", "Put steps by the changing table"),
    q("erg.kapprum", "Kan ni hjälpa barnen med kläderna utan att böja er länge, till exempel med en pall?", "Can you help the children with their clothes without bending for long, for example with a stool?", "Skaffa pallar eller bänkar till kapprummet", "Get stools or benches for the cloakroom"),
    q("erg.forrad", "Går det att hämta saker i förråden utan tunga lyft?", "Can things be fetched from the storerooms without heavy lifting?", "Flytta tunga saker till midjehöjd i förråden", "Move heavy things to waist height in the storerooms"),
    q("erg.vagar", "Är det lätt att ta sig fram med vagnar, utan trösklar och trappsteg?", "Is it easy to get around with trolleys and prams, without thresholds and steps?", "Ta bort trösklar eller sätt ramper", "Remove thresholds or fit ramps"),
    q("erg.hjalpmedel", "Finns hjälpmedel, till exempel vagnar för uteleksaker och mat?", "Are there aids, such as trolleys for outdoor toys and food?", "Skaffa vagnar för det som bärs ofta", "Get trolleys for what is carried often"),
    q("erg.anpassning", "Om ett barn behöver mycket hjälp att röra sig: är det anpassat så att personalen inte skadar sig?", "If a child needs a lot of help to move: has it been adapted so that the staff are not injured?", "Anpassa hjälpen till barnet med hjälpmedel", "Adapt the help for the child with aids"),
  ],
};

export const preschoolRisks: RiskArea[] = [health, work, premises, yard, lifting];
