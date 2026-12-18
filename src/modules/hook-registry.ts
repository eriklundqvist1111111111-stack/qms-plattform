/**
 * Modulernas krokar, per nyckel (docs/moduler.md). Bara servern använder den här filen. Sidorna frågar
 * efter krokarna för de moduler som är påslagna för företaget.
 */
import "server-only";
import { audited, SYSTEM, type Db } from "@/core/audit";
import { releaseFiles } from "@/core/stored-file-rows";
import { purgeBefore, withTrash } from "@/core/trash";
import { purgeActions, restoreAction, trashedActions } from "@/core/trash-store";
import { canSee, roleIn } from "@/core/access";
import type { SessionUser } from "@/core/auth";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import type { Lang } from "@/core/i18n";
import { enabledModules, placeLinks, type PlaceLink } from "@/core/modules";
import type { DueItem } from "@/core/reminders";
import { hooks as abuse } from "./abuse/hooks";
import { hooks as excursions } from "./excursions/hooks";
import { hooks as allergens } from "./allergens/hooks";
import { hooks as checks } from "./checks/hooks";
import { hooks as competence } from "./competence/hooks";
import { hooks as compliance } from "./compliance/hooks";
import { hooks as crisis } from "./crisis/hooks";
import { hooks as deliveries } from "./deliveries/hooks";
import { hooks as documents } from "./documents/hooks";
import { hooks as equipment } from "./equipment/hooks";
import { hooks as fire } from "./fire/hooks";
import { hooks as logs } from "./logs/hooks";
import type { Evidence, EvidenceContext, ExportContext, ExportFile, Linked, ModuleHooks, References, Subjects, TrashItem } from "./hooks";
import { MODULES } from "./registry";
import { hooks as reports } from "./reports/hooks";
import { hooks as risks } from "./risks/hooks";
import { hooks as suppliers } from "./suppliers/hooks";
import { hooks as changes } from "./changes/hooks";
import { hooks as workenv } from "./workenv/hooks";
import { hooks as year } from "./year/hooks";

export const HOOKS: Record<string, ModuleHooks> = { reports, abuse, excursions, checks, logs, deliveries, allergens, risks, workenv, fire, crisis, competence, suppliers, equipment, changes, compliance, documents, year };

/** Krokarna för modulerna som är på för den inloggades företag, i registrets ordning. */
export function activeHooks(user: Pick<SessionUser, "isDemo" | "modules">): { key: string; hooks: ModuleHooks }[] {
  return enabledModules(MODULES, user).flatMap((m) => (HOOKS[m.key] ? [{ key: m.key, hooks: HOOKS[m.key]! }] : []));
}

/**
 * Krokarna för modulerna personen ser (docs/grunden.md, Behörighet per roll), var och en med personen som hen
 * är i den modulen: den som bara får se en modul är en läsare där. Till översikten, menyn och Året.
 */
export function hooksFor(user: SessionUser): { key: string; hooks: ModuleHooks; user: SessionUser }[] {
  return activeHooks(user).filter((a) => canSee(user.role, a.key, user.access)).map((a) => ({ ...a, user: { ...user, role: roleIn(user.role, a.key, user.access) } }));
}

/** Modulen som tar emot brister för företaget, om någon påslagen gör det (docs/moduler.md). */
export function issueReceiver(company: { isDemo: boolean; modules: string[] }): NonNullable<ModuleHooks["receiveIssue"]> | null {
  for (const m of enabledModules(MODULES, company)) {
    const receive = HOOKS[m.key]?.receiveIssue;
    if (receive) return receive;
  }
  return null;
}

/** Det som går att göra på en plats just nu: de påslagna modulerna som har något där (docs/platser.md). */
export async function placeLinksFor(place: { id: string; unitId: string; code: string; company: { isDemo: boolean; modules: string[] } }, lang: Lang): Promise<PlaceLink[]> {
  const links = placeLinks(MODULES, place.company, place.code, lang);
  const open = await Promise.all(links.map((l) => HOOKS[l.key]?.placeAvailable?.(place) ?? true));
  return links.filter((_, i) => open[i]);
}

/** Det de påslagna modulerna har med datum, till påminnelserna. Körs inom enheten (`withUnit`). */
export async function dueItems(unit: { company: { isDemo: boolean; modules: string[] } }, lang: Lang): Promise<DueItem[]> {
  const lists = await Promise.all(enabledModules(MODULES, unit.company).map((m) => HOOKS[m.key]?.due?.(lang) ?? []));
  return lists.flat();
}

/** Det de påslagna modulerna ser själva, till Kom igång-guiden. Körs inom enheten (`withUnit`). */
export async function moduleFacts(company: { isDemo: boolean; modules: string[] }): Promise<string[]> {
  const lists = await Promise.all(enabledModules(MODULES, company).map((m) => HOOKS[m.key]?.facts?.() ?? []));
  return lists.flat();
}

/**
 * Det de andra påslagna modulerna har som en rad i modulen `own` kan gälla (leverantörerna, för en
 * avvikelse). Körs inom enheten (`withUnit`). Tom lista: ingen koppling, och då visas inget fält.
 */
export async function subjectsFor(company: { isDemo: boolean; modules: string[] }, own: string, lang: Lang): Promise<(Subjects & { kind: string })[]> {
  const mods = enabledModules(MODULES, company).filter((m) => m.key !== own);
  const lists = await Promise.all(mods.map(async (m) => ({ kind: m.key, subjects: (await HOOKS[m.key]?.subjects?.(lang)) ?? null })));
  return lists.flatMap((l) => (l.subjects ? [{ kind: l.kind, ...l.subjects }] : []));
}

/** Det de andra påslagna modulerna har som modulen `own`s rader kan hänvisa till, t.ex. riskerna. Körs inom enheten. */
export async function referencesFor(company: { isDemo: boolean; modules: string[] }, own: string, lang: Lang): Promise<(References & { kind: string })[]> {
  const mods = enabledModules(MODULES, company).filter((m) => m.key !== own);
  const lists = await Promise.all(mods.map(async (m) => ({ kind: m.key, refs: (await HOOKS[m.key]?.references?.(lang)) ?? null })));
  return lists.flatMap((l) => (l.refs ? [{ kind: l.kind, ...l.refs }] : []));
}

/** Det de andra påslagna modulerna har som gäller något i modulen `kind`. Körs inom enheten (`withUnit`). */
export async function linkedTo(company: { isDemo: boolean; modules: string[] }, kind: string, lang: Lang): Promise<(Linked & { key: string })[]> {
  const mods = enabledModules(MODULES, company).filter((m) => m.key !== kind);
  const lists = await Promise.all(mods.map(async (m) => ({ key: m.key, linked: (await HOOKS[m.key]?.linked?.(kind, lang)) ?? null })));
  return lists.flatMap((l) => (l.linked ? [{ key: l.key, ...l.linked }] : []));
}

/**
 * Underlaget från de påslagna modulerna, per nyckel, med modulen det kommer från. Körs inom enheten
 * (`withUnit`). Underlag från en avstängd modul finns inte med: då visas det inte heller.
 */
export async function evidenceFor(company: { isDemo: boolean; modules: string[] }, ctx: EvidenceContext): Promise<Map<string, Evidence & { module: string }>> {
  const lists = await Promise.all(enabledModules(MODULES, company).map(async (m) => ((await HOOKS[m.key]?.evidence?.(ctx)) ?? []).map((e) => ({ ...e, module: m.key }))));
  return new Map(lists.flat().map((e) => [e.key, e]));
}

/** Filerna till revisionsmappen från de påslagna modulerna, i menyns ordning. Körs inom enheten (`withUnit`). */
export async function exportsFor(company: { isDemo: boolean; modules: string[] }, ctx: ExportContext): Promise<(ExportFile & { module: string })[]> {
  const lists = await Promise.all(enabledModules(MODULES, company).map(async (m) => ((await HOOKS[m.key]?.exports?.(ctx)) ?? []).map((f) => ({ ...f, module: m.key }))));
  return lists.flat();
}

/** Ändringsloggens mening för en moduls tabell. Gäller även avstängda moduler: det som har hänt står kvar. */
export function describeModule(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  for (const h of Object.values(HOOKS)) {
    const text = h.audit?.(entry, lang);
    if (text) return text;
  }
  return null;
}

/** Handlingsplanens egna åtgärder i papperskorgen har ingen modul: de går under den här nyckeln. */
export const TRASH_PLAN = "plan";

/**
 * Papperskorgen (docs/papperskorg.md): det som är borttaget i handlingsplanen och i modulerna som är på, en
 * lista per del. Körs inom enheten.
 */
export async function trashFor(company: { isDemo: boolean; modules: string[] }, lang: Lang): Promise<{ key: string; items: TrashItem[] }[]> {
  return withTrash(async () => {
    const mods = enabledModules(MODULES, company).filter((m) => HOOKS[m.key]?.trash);
    const lists = await Promise.all(mods.map(async (m) => ({ key: m.key, items: await HOOKS[m.key]!.trash!.list(lang) })));
    return [{ key: TRASH_PLAN, items: await trashedActions() }, ...lists].filter((l) => l.items.length > 0);
  });
}

/** Lägger tillbaka en rad ur papperskorgen. Körs i en ändring på enheten, inom `withTrash`. */
export async function restoreFromTrash(db: Db, company: { isDemo: boolean; modules: string[] }, key: string, id: string): Promise<boolean> {
  if (key === TRASH_PLAN) return restoreAction(db, id);
  const mod = enabledModules(MODULES, company).find((m) => m.key === key);
  return (mod && (await HOOKS[mod.key]?.trash?.restore(db, id))) ?? false;
}

/**
 * Rensar det som har legat i papperskorgen i 30 dagar, i alla moduler (också de som är avstängda), och märker
 * filerna som raderade. Körs inom enheten, av morgonens körning.
 */
export async function purgeTrash(now = new Date()): Promise<void> {
  const before = purgeBefore(now);
  await withTrash(() =>
    audited(SYSTEM, async (db) => {
      const paths: string[] = [];
      for (const h of Object.values(HOOKS)) if (h.trash) paths.push(...(await h.trash.purge(db, before)));
      await purgeActions(db, before);
      // Filerna märks som raderade i registret. De tas bort ur lagret av rensningen där (docs/fillagring.md).
      await releaseFiles(db, paths, SYSTEM.name, now);
    }),
  );
}
