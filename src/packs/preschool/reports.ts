/**
 * Förskolans sorter av rapporter (docs/forskola.md), hämtade från förskoleappen. Kränkande behandling har en
 * egen modul. Inga uppgifter om barn: barnets namn fylls i med penna på utskriften, som låses in.
 * Källor: socialförsäkringsbalken 42 kap. 10 § (arbetsgivaren anmäler en arbetsskada till
 * Försäkringskassan). Övriga punkter är god praxis, inte regler ur en lag.
 */
import type { ReportsContent } from "@/modules/reports/content";
import { t } from "../types";

export const reports: ReportsContent = {
  sorts: [
    {
      key: "forskola-barnolycka",
      label: t("Ett barn har skadat sig", "A child has been hurt"),
      short: t("Barnolycka", "Child accident"),
      hint: t("Skriv inte barnets namn. Det fylls i med penna på utskriften.", "Do not write the child's name. It is filled in by pen on the printout."),
      photos: false, av: false, paper: true,
      todo: [
        { key: "vardnadshavare", label: t("Vårdnadshavarna har fått veta", "The guardians have been told"), hint: t("Samma dag, även om skadan var liten.", "The same day, even if the injury was small.") },
        { key: "utskriven", label: t("Utskriven och inlåst", "Printed and locked away"), hint: t("Fyll i barnets namn och personnummer med penna, och lås in pappret.", "Fill in the child's name and personal identity number by pen, and lock the paper away.") },
        { key: "forsakring", label: t("Anmäld till försäkringsbolaget", "Reported to the insurance company"), hint: t("Om barnet behövde vård eller tandvård. Bocka av även när det inte behövs.", "If the child needed medical or dental care. Tick it also when it is not needed.") },
      ],
    },
    {
      key: "forskola-personalolycka",
      label: t("Jag eller en kollega har skadat sig", "A colleague or I have been hurt"),
      short: t("Personalolycka", "Staff accident"),
      hint: t("Även små skador, och när det var nära ögat.", "Small injuries too, and near misses."),
      photos: true, av: true,
      todo: [
        { key: "fk", label: t("Arbetsskadan är anmäld till Försäkringskassan", "The work injury is reported to the Social Insurance Agency"), hint: t("Arbetsgivaren ska anmäla en arbetsskada. Bocka av även när det inte var en skada.", "The employer must report a work injury. Tick it also when there was no injury.") },
        { key: "afa", label: t("Anmäld till AFA Försäkring", "Reported to AFA Försäkring"), hint: t("Om ni har kollektivavtal och skadan behövde vård. Bocka av även när det inte behövs.", "If you have a collective agreement and the injury needed care. Tick it also when it is not needed.") },
      ],
    },
    {
      key: "forskola-farligt",
      label: t("Något är trasigt eller farligt", "Something is broken or dangerous"),
      short: t("Trasigt eller farligt", "Broken or dangerous"),
      hint: t("Ta gärna en bild, men inte på barn.", "Feel free to take a picture, but not of children."),
      photos: true, av: true,
      todo: [{ key: "avspart", label: t("Det farliga är borttaget eller avspärrat", "The danger is removed or cordoned off"), hint: t("Tills det är lagat.", "Until it is repaired.") }],
    },
  ],
};
