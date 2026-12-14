"use server";

import { audited } from "@/core/audit";
import { formObject } from "@/core/form";
import { fmt, langOf } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { MODULES } from "@/modules/registry";
import { reportByFixToken, useFixLink } from "@/modules/reports/fix-link";
import { messages } from "@/modules/reports/messages";
import { firstError, linkFixSchema } from "@/modules/reports/rules";

export type FixState = { error?: string; done?: boolean };

/**
 * Den som har engångslänken skriver vad som gjordes (docs/avvikelser.md). Ingen inloggning: ärendet och
 * enheten kommer från länkens nyckel. Länken förbrukas, och ärendet väntar sedan på kontroll.
 */
export async function fixByLink(token: string, _prev: FixState, form: FormData): Promise<FixState> {
  const report = await reportByFixToken(token);
  const company = report?.unit.company;
  if (!report || !company || !isModuleOn(MODULES, company, "reports")) return { error: messages.sv.errLinkGone };
  const m = messages[langOf(company.language)];
  const parsed = linkFixSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const actor = { id: null, name: fmt(m.linkActor, { name: parsed.data.name }), email: null };
  const used = await withUnit(report.unitId, () => audited(actor, (db) => useFixLink(db, token, parsed.data)));
  return used ? { done: true } : { error: m.errLinkGone };
}
