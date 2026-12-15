/** Var ett underlag kommer ifrån, som det står framför meningen: modulens namn i menyn. */
import type { Lang } from "@/core/i18n";
import { MODULES } from "../registry";
import type { ComplianceMessages } from "./messages";

/** Handlingsplanen hör till grunden, men modulen Revision svarar för underlaget om den. */
export function evidenceSource(m: ComplianceMessages, lang: Lang): (e: { module: string; key: string }) => string {
  return (e) => (e.key === "compliance.plan" ? m.planModule : (MODULES.find((x) => x.key === e.module)?.menu.label[lang] ?? e.module));
}
