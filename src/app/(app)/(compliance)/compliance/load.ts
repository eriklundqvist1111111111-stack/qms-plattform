import "server-only";
import type { SessionUser } from "@/core/auth";
import type { Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { complianceContent } from "@/modules/compliance/content-for";
import { activeLists } from "@/modules/compliance/rules";
import { chosenLists, loadLists, warnDaysFor } from "@/modules/compliance/store";
import { evidenceFor } from "@/modules/hook-registry";

/**
 * Företagets kravlistor med läget för varje krav. Sidorna hämtar underlaget från de påslagna modulerna
 * genom krokarna och lämnar det till modulen, som inte känner till de andra modulerna.
 */
export async function listsFor(user: SessionUser, lang: Lang) {
  const all = complianceContent(user.pack).lists;
  return withUnit(user.unitId, async () => {
    // Bara listorna som företaget använder. En lista som är bortvald finns inte, men dess bedömningar ligger kvar.
    const lists = activeLists(all, await chosenLists());
    const evidence = await evidenceFor(user, { lang, warnDays: await warnDaysFor(user.unitId), pack: user.pack });
    return { all, lists: await loadLists(lists, evidence), evidence };
  });
}
