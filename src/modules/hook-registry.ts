/**
 * Modulernas krokar, per nyckel (docs/moduler.md). Bara servern använder den här filen. Sidorna frågar
 * efter krokarna för de moduler som är påslagna för företaget.
 */
import "server-only";
import type { SessionUser } from "@/core/auth";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import type { Lang } from "@/core/i18n";
import { enabledModules } from "@/core/modules";
import { hooks as documents } from "./documents/hooks";
import type { ModuleHooks } from "./hooks";
import { MODULES } from "./registry";
import { hooks as reports } from "./reports/hooks";
import { hooks as year } from "./year/hooks";

export const HOOKS: Record<string, ModuleHooks> = { reports, documents, year };

/** Krokarna för modulerna som är på för den inloggades företag, i registrets ordning. */
export function activeHooks(user: Pick<SessionUser, "isDemo" | "modules">): { key: string; hooks: ModuleHooks }[] {
  return enabledModules(MODULES, user).flatMap((m) => (HOOKS[m.key] ? [{ key: m.key, hooks: HOOKS[m.key]! }] : []));
}

/** Ändringsloggens mening för en moduls tabell. Gäller även avstängda moduler: det som har hänt står kvar. */
export function describeModule(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  for (const h of Object.values(HOOKS)) {
    const text = h.audit?.(entry, lang);
    if (text) return text;
  }
  return null;
}
