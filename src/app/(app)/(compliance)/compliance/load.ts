import "server-only";
import type { SessionUser } from "@/core/auth";
import type { Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { complianceContent } from "@/modules/compliance/content-for";
import { loadLists, warnDaysFor } from "@/modules/compliance/store";
import { evidenceFor } from "@/modules/hook-registry";

/**
 * Företagets kravlistor med läget för varje krav. Sidorna hämtar underlaget från de påslagna modulerna
 * genom krokarna och lämnar det till modulen, som inte känner till de andra modulerna.
 */
export async function listsFor(user: SessionUser, lang: Lang) {
  const lists = complianceContent(user.pack).lists;
  return withUnit(user.unitId, async () => loadLists(lists, await evidenceFor(user, { lang, warnDays: await warnDaysFor(user.unitId), pack: user.pack })));
}
