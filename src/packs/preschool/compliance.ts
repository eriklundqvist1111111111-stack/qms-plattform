/**
 * Kravlistan inför tillsyn i paketet Förskola: det kommunen, räddningstjänsten och Arbetsmiljöverket
 * brukar fråga efter. Hämtad från förskoleappens sida Tillsynsklar. Kraven är skrivna med egna ord, och
 * källorna står i docs/forskola.md. Nycklarna byts aldrig när de är i bruk.
 */
import type { RequirementList } from "@/modules/compliance/content";
import { t } from "../types";

export const inspectionList: RequirementList = {
  key: "forskola",
  name: t("Inför tillsyn", "Ready for inspection"),
  short: t("Det kommunen, räddningstjänsten och Arbetsmiljöverket brukar fråga efter på en förskola.", "What the municipality, the fire service and the Swedish Work Environment Authority usually ask for at a preschool."),
  source: t(
    "Skollagen (2010:800) 6 kap., Arbetsmiljöverkets föreskrifter AFS 2023:1 och AFS 2023:2, lagen (2003:778) om skydd mot olyckor och Boverkets regler om ventilationskontroll. Kraven är sammanfattade med egna ord: lagens text gäller.",
    "The Education Act (2010:800) ch. 6, the Swedish Work Environment Authority's provisions AFS 2023:1 and AFS 2023:2, the Civil Protection Act (2003:778) and the National Board of Housing's rules on ventilation inspections. The requirements are summarised in our own words: the text of the law applies.",
  ),
  groups: [
    {
      title: t("Ansvar och arbetsmiljö", "Responsibility and work environment"),
      items: [
        { key: "forskola.policy", ref: "AFS 2023:1, 7 §", evidence: ["workenv.policy"], text: t("Det finns en arbetsmiljöpolicy.", "There is a work environment policy.") },
        { key: "forskola.uppgifter", ref: "AFS 2023:1, 9 §", evidence: ["workenv.tasks"], text: t("Det står vem som gör vad i arbetsmiljöarbetet.", "It is stated who does what in the work environment management.") },
        { key: "forskola.skyddsombud", ref: "AFS 2023:1, 6 §", evidence: ["workenv.rep"], text: t("Personalen och skyddsombudet är med i arbetsmiljöarbetet.", "The staff and the safety representative take part in the work environment management.") },
        { key: "forskola.uppfoljning", ref: "AFS 2023:1, 14 §", evidence: ["workenv.review"], text: t("Arbetsmiljöarbetet följs upp varje år.", "The work environment management is reviewed every year.") },
        { key: "forskola.introduktion", ref: "AFS 2023:1, 10 §", evidence: ["competence.intro", "competence.records"], text: t("Nya och vikarier får en introduktion, och personalen har de kunskaper arbetet kräver.", "New staff and substitutes get an introduction, and the staff have the knowledge the work requires.") },
      ],
    },
    {
      title: t("Risker, olyckor och tillbud", "Risks, accidents and near misses"),
      items: [
        { key: "forskola.riskbedomning", ref: "AFS 2023:1, 11 §", evidence: ["risks.assessment"], text: t("Riskerna i arbetet är bedömda, och bedömningen är genomgången det senaste året.", "The risks of the work have been assessed, and the assessment has been gone through in the past year.") },
        { key: "forskola.handlingsplan", ref: "AFS 2023:1, 13 §", evidence: ["compliance.plan"], text: t("Det som inte åtgärdas direkt står i en handlingsplan, med ansvarig och datum.", "What is not put right at once is in an action plan, with a person responsible and a date.") },
        { key: "forskola.rapporter", ref: "AFS 2023:1, 12 §", evidence: ["reports.handling"], text: t("Olyckor och tillbud rapporteras och utreds, utan barns namn i appen.", "Accidents and near misses are reported and investigated, without children's names in the app.") },
        { key: "forskola.krisplan", ref: "AFS 2023:2, 4 kap.", evidence: ["crisis.plan"], text: t("Det finns en krisplan med rutiner och telefonlista, som personalen känner till.", "There is a crisis plan with routines and a phone list, which the staff know.") },
      ],
    },
    {
      title: t("Brandskydd", "Fire safety"),
      items: [
        { key: "forskola.brandansvar", ref: "LSO 2 kap. 2 §", evidence: ["fire.responsibility"], text: t("Det står vem som ansvarar för brandskyddet, ni eller hyresvärden.", "It is stated who is responsible for fire safety, you or the landlord.") },
        { key: "forskola.brandregler", ref: "LSO 2 kap. 2 §", evidence: ["fire.rules"], text: t("Det finns regler för det som kan orsaka brand, till exempel levande ljus.", "There are rules for what can cause a fire, such as candles.") },
        { key: "forskola.brandkontroll", ref: "LSO 2 kap. 2 §", evidence: ["checks.done"], text: t("Släckare, brandvarnare och utrymningsvägar kontrolleras regelbundet.", "Extinguishers, smoke detectors and escape routes are checked regularly.") },
        { key: "forskola.brandovning", ref: "LSO 2 kap. 2 §", evidence: ["fire.practice"], text: t("Personalen har utbildning i brandskydd, och ni övar utrymning med barnen.", "The staff have fire safety training, and you practise evacuation with the children.") },
      ],
    },
    {
      title: t("Lokalen", "The premises"),
      items: [
        {
          key: "forskola.ovk", ref: "OVK, vart tredje år",
          text: t("Ventilationen är kontrollerad (OVK) de senaste tre åren, och protokollet finns.", "The ventilation has been inspected (OVK) in the last three years, and the report is available."),
          help: t("Hyresvärden har oftast protokollet. Be om en kopia.", "The landlord usually has the report. Ask for a copy."),
        },
        {
          key: "forskola.radon", ref: "Kommunens tillsyn",
          text: t("Radonhalten är mätt, och ni vet resultatet.", "The radon level has been measured, and you know the result."),
          help: t("Kommunen kan fråga efter mätningen. Hyresvärden har ofta protokollet.", "The municipality may ask for the measurement. The landlord often has the report."),
        },
      ],
    },
    {
      title: t("Barnens trygghet", "The children's safety"),
      items: [
        {
          key: "forskola.plan", ref: "Skollagen 6 kap. 8 §", evidence: ["abuse.plan"],
          text: t("Det finns en plan mot kränkande behandling för i år, och förra årets åtgärder är redovisade i den.", "There is a plan against degrading treatment for this year, and last year's measures are accounted for in it."),
        },
        {
          key: "forskola.krankning", ref: "Skollagen 6 kap. 10 och 10 a §§", evidence: ["abuse.handling"],
          text: t("Kränkningar tas om hand. Rektorn får veta när det är allvarligt, har hänt flera gånger eller när någon i personalen är inblandad, och anmäler då till huvudmannen, som utreder skyndsamt.", "Degrading treatment is dealt with. The head teacher is told when it is serious, has happened several times or when a member of staff is involved, and then reports to the governing body, which investigates promptly."),
        },
        {
          key: "forskola.utflykt", ref: "Skollagen 8 kap. 2 §", evidence: ["excursions.routine"],
          text: t("Utflykterna är trygga: riskerna där ni går är genomgångna, och barnen räknas före avfärd och vid hemkomst.", "The excursions are safe: the risks where you go have been gone through, and the children are counted before leaving and on return."),
          help: t("Lagen säger att förskolan ska erbjuda barnen en trygg omsorg. Hur ni gör på utflykter bestämmer ni själva.", "The law says that the preschool must offer the children safe care. How you handle excursions is for you to decide."),
        },
        { key: "forskola.gard", ref: "Kommunens tillsyn", evidence: ["checks.done"], text: t("Gården och lekredskapen kontrolleras regelbundet.", "The yard and the play equipment are checked regularly.") },
        {
          key: "forskola.besiktning", ref: "Rekommendation",
          text: t("Lekredskapen är besiktigade det senaste året.", "The play equipment has been inspected in the past year."),
          help: t("En besiktning varje år är en rekommendation i standarden för lekredskap, inte en lag.", "An inspection every year is a recommendation in the standard for play equipment, not a law."),
        },
      ],
    },
  ],
};
