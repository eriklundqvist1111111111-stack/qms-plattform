/**
 * Modulens eget innehåll: policyns delar med förslag på text, uppgifterna som kan fördelas och punkterna
 * i den årliga uppföljningen. Gäller alla företag; ett branschpaket kan byta ut det. Källorna står i
 * docs/arbetsmiljo.md. Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { WorkEnvContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: WorkEnvContent = {
  policy: [
    {
      key: "syfte",
      title: t("Därför har vi en arbetsmiljöpolicy", "Why we have a work environment policy"),
      hint: t("Varför arbetsmiljön är viktig för er.", "Why the work environment matters to you."),
      template: t(
        "Vi vill att alla som arbetar hos oss ska må bra, inte skadas och inte bli sjuka av arbetet. En bra arbetsmiljö ger också ett bättre arbete och nöjdare kunder.\nPolicyn säger hur vi vill ha det. Den gäller alla som arbetar här, även inhyrda, vikarier och praktikanter.",
        "We want everyone who works with us to be well, not to be injured and not to fall ill from their work. A good work environment also leads to better work and more satisfied customers.\nThe policy says how we want things to be. It applies to everyone who works here, including agency staff, temporary staff and trainees.",
      ),
    },
    {
      key: "viktigast",
      title: t("Det här är viktigast för oss", "What matters most to us"),
      hint: t("Skriv det som är viktigast i just er arbetsmiljö. Ändra och ta bort så att det stämmer.", "Write what matters most in your own work environment. Change and remove until it fits."),
      template: t(
        "Det här är viktigast för oss just nu:\n- En säker arbetsplats: skydden sitter på plats, och ingen tar genvägar som kan skada någon.\n- En rimlig arbetsbelastning: vi pratar om vad som går först när tiden inte räcker.\n- Ordning och reda: var sak har sin plats, och gångar och utrymningsvägar är fria.\n- En trygg arbetsplats där alla blir respekterade, och där vi säger till när något inte känns bra.",
        "This is what matters most to us right now:\n- A safe workplace: the guards are in place, and nobody takes shortcuts that could hurt someone.\n- A reasonable workload: we talk about what comes first when there is not enough time.\n- Order: everything has its place, and aisles and escape routes are clear.\n- A workplace where everyone is respected, and where we speak up when something does not feel right.",
      ),
    },
    {
      key: "ansvar",
      title: t("Ansvar", "Responsibility"),
      hint: t("Vem som har ansvaret, och att uppgifter fördelas skriftligt.", "Who is responsible, and that tasks are allocated in writing."),
      template: t(
        "Arbetsgivaren har ansvaret för arbetsmiljön. Uppgifter i arbetsmiljöarbetet fördelas skriftligt, till den som har tid, kunskap och befogenheter att göra dem.\nAlla som arbetar här hjälper till: följer rutinerna, använder skyddsutrustningen, säger till om risker och rapporterar olyckor och tillbud.",
        "The employer is responsible for the work environment. Tasks in the work environment management are allocated in writing, to someone who has the time, the knowledge and the authority to do them.\nEveryone who works here helps: follows the procedures, uses the protective equipment, speaks up about risks and reports accidents and near misses.",
      ),
    },
    {
      key: "arbetssatt",
      title: t("Så arbetar vi", "How we work"),
      hint: t("Det systematiska arbetsmiljöarbetet, kort.", "Systematic work environment management, in brief."),
      template: t(
        "Vi undersöker arbetsmiljön regelbundet: riskbedömning, skyddsronder och genomgång av olyckor och tillbud.\nDet som behöver göras skrivs in i handlingsplanen, med vem som gör det och när.\nVi pratar om arbetsmiljön på personalmötena, tillsammans med skyddsombudet, och följer upp hur arbetet har gått en gång om året.",
        "We examine the work environment regularly: risk assessment, safety inspections and a review of accidents and near misses.\nWhat needs to be done is written into the action plan, with who does it and when.\nWe talk about the work environment at the staff meetings, together with the safety representative, and review how the work has gone once a year.",
      ),
    },
    {
      key: "sarbehandling",
      title: t("Kränkande särbehandling, trakasserier och hot", "Victimisation, harassment and threats"),
      hint: t("Det ska vara tydligt att det inte accepteras, och vad man gör om det händer.", "It must be clear that it is not accepted, and what to do if it happens."),
      template: t(
        "Kränkande särbehandling, trakasserier och hot accepteras inte hos oss, varken mellan kollegor eller från andra.\nDen som blir utsatt, eller ser att någon blir det, säger till sin chef. Gäller det chefen säger man till chefens chef eller skyddsombudet. Det som sägs tas på allvar och utreds snabbt, och den som har sagt till får veta vad som händer.",
        "Victimisation, harassment and threats are not accepted here, neither between colleagues nor from others.\nAnyone who is subjected to it, or sees someone else being subjected to it, tells their manager. If it concerns the manager, tell the manager's manager or the safety representative. What is said is taken seriously and investigated quickly, and the person who spoke up is told what happens.",
      ),
    },
  ],
  tasks: [
    { key: "risker", label: t("Riskbedömningen: gå igenom den och följa upp åtgärderna", "The risk assessment: go through it and follow up the actions") },
    { key: "ronder", label: t("Skyddsronder och andra kontroller", "Safety inspections and other checks") },
    { key: "handelser", label: t("Ta emot och utreda rapporter om olyckor, tillbud och risker", "Receive and investigate reports of accidents, near misses and risks") },
    { key: "handlingsplan", label: t("Följa upp handlingsplanen", "Follow up the action plan") },
    { key: "brandskydd", label: t("Brandskyddet: kontroller, övningar och utbildning", "Fire safety: checks, drills and training") },
    { key: "introduktion", label: t("Introduktionen av nyanställda och inhyrda", "The introduction of new employees and agency staff") },
    { key: "moten", label: t("Arbetsmiljön på personalmötena", "The work environment at the staff meetings") },
    { key: "kemikalier", label: t("Kemikalierna: förteckningen och säkerhetsdatabladen", "The chemicals: the list and the safety data sheets") },
  ],
  review: [
    { key: "riskbedomning", text: t("Riskerna är undersökta och bedömda det senaste året, och bedömningen är skriftlig", "The risks have been examined and assessed in the past year, and the assessment is in writing"), action: t("Gå igenom riskbedömningen", "Go through the risk assessment") },
    { key: "forandringar", text: t("Riskerna bedömdes innan ändringar i verksamheten gjordes", "The risks were assessed before changes in the business were made"), action: t("Bestäm hur riskerna bedöms inför ändringar", "Decide how the risks are assessed before changes") },
    { key: "atgarder", text: t("Åtgärderna i handlingsplanen blir gjorda i tid, och kontrolleras efteråt", "The actions in the action plan are done on time, and checked afterwards"), action: t("Gå igenom de försenade åtgärderna och bestäm nya datum", "Go through the overdue actions and set new dates") },
    { key: "handelser", text: t("Olyckor, tillbud och ohälsa är utredda, och det som kan hända igen har åtgärder", "Accidents, near misses and ill health have been investigated, and what could happen again has actions"), action: t("Gå igenom årets olyckor och tillbud och vad som kan hända igen", "Go through the year's accidents and near misses and what could happen again") },
    { key: "medverkan", text: t("Personalen och skyddsombudet har varit med i arbetsmiljöarbetet", "The staff and the safety representative have taken part in the work environment management"), action: t("Ta upp arbetsmiljön på ett personalmöte, och bjud in skyddsombudet", "Raise the work environment at a staff meeting, and invite the safety representative") },
    { key: "uppgifter", text: t("Det är tydligt vem som gör vad i arbetsmiljöarbetet", "It is clear who does what in the work environment management"), action: t("Gå igenom uppgiftsfördelningen i arbetsmiljöarbetet", "Go through the allocation of work environment tasks") },
    { key: "kunskap", text: t("De som har uppgifter i arbetsmiljöarbetet har de kunskaper, den tid och de befogenheter som behövs", "Those with tasks in the work environment management have the knowledge, the time and the authority needed"), action: t("Ta reda på vad som saknas: utbildning, tid eller befogenheter", "Find out what is missing: training, time or authority") },
    { key: "introduktion", text: t("Nyanställda och inhyrda har fått en introduktion i hur de arbetar säkert", "New employees and agency staff have been introduced to working safely"), action: t("Se över introduktionen av nyanställda och inhyrda", "Go through the introduction of new employees and agency staff") },
    { key: "policy", text: t("Arbetsmiljöpolicyn stämmer med hur ni vill ha det, och alla känner till den", "The work environment policy matches how you want things to be, and everyone knows it"), action: t("Se över arbetsmiljöpolicyn och gå igenom den med personalen", "Go through the work environment policy and review it with the staff") },
    { key: "halsa", text: t("Sjukfrånvaro, arbetsbelastning och stress är uppföljda", "Sickness absence, workload and stress have been followed up"), action: t("Följ upp sjukfrånvaron och arbetsbelastningen", "Follow up sickness absence and workload") },
    { key: "sarbehandling", text: t("Alla vet att kränkande särbehandling inte accepteras, och vad man gör om det händer", "Everyone knows that victimisation is not accepted, and what to do if it happens"), action: t("Gå igenom vad som gäller vid kränkande särbehandling", "Go through what applies in cases of victimisation") },
    { key: "forstahjalpen", text: t("Beredskapen för första hjälpen och krisstöd fungerar", "The preparedness for first aid and crisis support works"), action: t("Se över första hjälpen och krisstödet", "Go through first aid and crisis support") },
    { key: "nasta", text: t("Ni har bestämt vad som är viktigast att förbättra nästa år", "You have decided what is most important to improve next year"), action: t("Bestäm vad som är viktigast att förbättra nästa år", "Decide what is most important to improve next year") },
  ],
};
