/**
 * Paketet Bara dokumenten: för företaget som först vill ha ordning på sina rutiner. Fler moduler kan
 * slås på efteråt. Bara innehåll.
 */
import { appArea, documentsArea } from "../shared/guide";
import { t, type AppPack } from "../types";

export const documentsOnly: AppPack = {
  key: "documents",
  name: t("Bara dokumenten", "Documents only"),
  short: t("Registret över dokument och rutiner, och handlingsplanen. Fler delar kan slås på senare.", "The register of documents and procedures, and the action plan. More parts can be turned on later."),
  modules: ["documents"],
  guide: [documentsArea, appArea],
  content: {
    documents: {
      areas: [t("Kvalitet", "Quality"), t("Arbetsmiljö", "Work environment")],
      types: [t("Policy", "Policy"), t("Rutin", "Procedure"), t("Instruktion", "Work instruction"), t("Blankett", "Form"), t("Manual", "Manual")],
    },
  },
};
