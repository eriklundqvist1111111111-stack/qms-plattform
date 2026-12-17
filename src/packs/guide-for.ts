/**
 * Kom igång-guiden för den inloggades enhet (docs/guiden.md): företagets paket ger frågorna, de påslagna
 * modulerna avgör vilka som ställs, och grunden och modulerna säger vad appen ser själv. Här möts paketen,
 * modulerna och grunden, så att ingen av dem behöver känna till de andra.
 */
import "server-only";
import { activeAreas, guideActionWords, type GuideArea } from "@/core/guide";
import { coreFacts, loadGuide, syncGuide, type LoadedGuide } from "@/core/guide-store";
import { MESSAGES, type Lang } from "@/core/i18n";
import { enabledModules } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { moduleFacts } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { packOf } from "./registry";

type Company = { isDemo: boolean; modules: string[]; pack: string };

/** Områdena och frågorna som gäller för företaget just nu. Tom lista = företaget har ingen guide. */
export function guideAreas(company: Company): GuideArea[] {
  return activeAreas(packOf(company.pack).guide, enabledModules(MODULES, company).map((m) => m.key));
}

/**
 * Skriver guidens åtgärder på det valda språket (docs/guiden.md). Alla paketets frågor är med, också de om
 * moduler som har stängts av: åtgärden kan ligga kvar i handlingsplanen.
 */
export function guideWordsFor(company: { pack: string }, lang: Lang) {
  const areas = packOf(company.pack).guide;
  return <T extends { title: string; why?: string | null; source?: string | null; sourceKey?: string | null }>(action: T): T => guideActionWords(action, areas, lang);
}

/** Det appen ser just nu. Körs inom enheten. */
async function facts(company: Company): Promise<string[]> {
  return [...(await coreFacts()), ...(await moduleFacts(company))];
}

export type UnitGuide = LoadedGuide & { areas: GuideArea[] };

/**
 * Guidens läge för enheten. Med `sync` bockas först de åtgärder av som appen ser är gjorda (när guiden
 * öppnas): då stämmer handlingsplanen med det guiden visar.
 */
export async function guideFor(user: Company & { unitId: string; lang: Lang }, opts: { sync?: boolean } = {}): Promise<UnitGuide> {
  const areas = guideAreas(user);
  return withUnit(user.unitId, async () => {
    const seen = await facts(user);
    if (opts.sync) await syncGuide(areas, seen, MESSAGES[user.lang].guide.doneByApp);
    return { areas, ...(await loadGuide(areas, seen)) };
  });
}

/** Morgonens körning: bockar av det appen ser är gjort, för en enhet. Körs inom enheten. */
export async function syncUnitGuide(company: Company, lang: Lang): Promise<number> {
  return syncGuide(guideAreas(company), await facts(company), MESSAGES[lang].guide.doneByApp);
}
