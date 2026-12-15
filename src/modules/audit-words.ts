/**
 * Orden som gör ändringsloggen läsbar: grundens texter, och det som ligger utanför grunden (modulernas och
 * paketens namn, guidens frågor och modulernas egna meningar). Används av loggens sida och av
 * revisionsmappen.
 */
import "server-only";
import type { AuditWords } from "@/core/audit-text";
import { findQuestion } from "@/core/guide";
import type { Lang, Messages } from "@/core/i18n";
import { PACKS, packOf } from "@/packs/registry";
import { describeModule } from "./hook-registry";
import { MODULES } from "./registry";

export function auditWords(m: Messages, lang: Lang, pack: string): AuditWords {
  return {
    m: m.audit,
    roles: m.roles,
    languages: { SV: m.settings.langSv, EN: m.settings.langEn },
    onOff: { on: m.common.on, off: m.common.off },
    moduleName: (key) => MODULES.find((mod) => mod.key === key)?.name[lang] ?? key,
    describeModule: (entry) => describeModule(entry, lang),
    packName: (key) => PACKS.find((p) => p.key === key)?.name[lang] ?? key,
    guideQuestion: (key) => findQuestion(packOf(pack).guide, key)?.text[lang] ?? key,
  };
}
