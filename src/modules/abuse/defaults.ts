/**
 * Modulens eget innehåll: planens fem delar, hämtade från förskoleappen. Förslagen är en början som
 * förskolan skriver om. Delen om vad ni gör när något händer följer skollagen 6 kap. 10 och 10 a §§ som de
 * lyder från den 1 augusti 2026 (docs/krankande-behandling.md). Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { AbuseContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });
const lines = (...rows: string[]) => rows.join("\n");

export const DEFAULT_CONTENT: AbuseContent = {
  plan: [
    {
      key: "forra", title: t("Så blev förra året", "How last year went"),
      hint: t("Vad fungerade i förra årets plan, och vad gjorde det inte? Lagen kräver att det står med.", "What worked in last year's plan, and what did not? The law requires this to be included."),
      template: t(
        lines("Förra årets åtgärder var: …", "Det här fungerade bra: …", "Det här tar vi med oss till i år: …"),
        lines("Last year's measures were: …", "This worked well: …", "This is what we take with us into this year: …"),
      ),
    },
    {
      key: "sett", title: t("Vad har vi sett?", "What have we seen?"),
      hint: t("Var och när uppstår kränkningar? Barnens och personalens bild.", "Where and when does degrading treatment arise? The children's and the staff's picture."),
      template: t(
        lines("Vi har tittat på barnen i den fria leken, på gården, vid måltiderna och i hallen, och pratat med barnen om var de trivs.", "Det här har vi sett: …", "Här behöver vi vara extra uppmärksamma: …"),
        lines("We have watched the children in free play, in the yard, at mealtimes and in the hall, and talked to the children about where they feel at ease.", "This is what we have seen: …", "This is where we need to be especially attentive: …"),
      ),
    },
    {
      key: "mal", title: t("Mål och åtgärder för året", "Goals and measures for the year"),
      hint: t("Vad ska bli bättre, och hur? Det som ska göras kan också läggas i handlingsplanen.", "What is to get better, and how? What is to be done can also be put in the action plan."),
      template: t(
        lines("Mål: Alla barn ska känna sig trygga och få vara med i leken.", "Så gör vi: …"),
        lines("Goal: All children are to feel safe and be included in play.", "This is how we do it: …"),
      ),
    },
    {
      key: "rutin", title: t("Så gör vi när något händer", "What we do when something happens"),
      hint: t("Hur personalen agerar, vem som ansvarar och hur det skrivs upp.", "How the staff act, who is responsible and how it is written down."),
      template: t(
        lines(
          "1. Alla i personalen säger ifrån direkt när ett barn blir kränkt, och ser till att det tas om hand.",
          "2. Händelsen rapporteras i appen samma dag, utan barnens namn.",
          "3. Är det allvarligt, har det hänt flera gånger eller är någon i personalen inblandad får rektorn veta direkt. Rektorn anmäler till huvudmannen.",
          "4. Huvudmannen utreder skyndsamt vad som har hänt. Vi pratar med barnen, personalen och vårdnadshavarna.",
          "5. Vi bestämmer åtgärder så att det inte händer igen, och följer upp efter ungefär två veckor.",
        ),
        lines(
          "1. Everyone on the staff speaks up at once when a child is subjected to degrading treatment, and makes sure it is dealt with.",
          "2. The event is reported in the app the same day, without the children's names.",
          "3. If it is serious, has happened several times or a member of staff is involved, the head teacher is told straight away. The head teacher reports to the governing body.",
          "4. The governing body promptly investigates what has happened. We talk to the children, the staff and the guardians.",
          "5. We decide on measures so that it does not happen again, and follow up after about two weeks.",
        ),
      ),
    },
    {
      key: "delaktighet", title: t("Barnen och vårdnadshavarna", "The children and the guardians"),
      hint: t("Hur barnen har varit med när planen gjordes, efter ålder och mognad, och vad vårdnadshavarna har fått veta.", "How the children have taken part in making the plan, according to age and maturity, and what the guardians have been told."),
      template: t(
        lines("Barnen har fått visa var de tycker om att vara och var det känns otryggt, till exempel på en trygghetsvandring på gården.", "Vårdnadshavarna har fått läsa planen och säga vad de tycker: …"),
        lines("The children have shown where they like to be and where it feels unsafe, for example on a safety walk round the yard.", "The guardians have read the plan and said what they think: …"),
      ),
    },
  ],
};
