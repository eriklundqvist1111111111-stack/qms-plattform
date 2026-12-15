/**
 * Kravlistorna med läge: modulernas underlag och företagets egna bedömningar. Allt går genom spärren
 * (src/core/db.ts), så bara den aktuella enhetens bedömningar syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { Evidence } from "../hooks";
import { requirements, type Requirement, type RequirementList } from "./content";
import { autoStatus, requirementStatus, SOURCE, summarize, type Status, type Summary } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

export type Row = {
  req: Requirement;
  /** Underlaget från de påslagna modulerna. Underlag från en avstängd modul finns inte med. */
  evidence: (Evidence & { module: string })[];
  auto: "ok" | "review" | "missing" | null;
  own: { status: string; note: string; judgedAt: string; judgedByName: string } | null;
  status: Status;
  by: "own" | "auto" | "none";
  stale: boolean;
  action: { id: string; title: string } | null;
};

export type LoadedList = { list: RequirementList; groups: { title: RequirementList["groups"][number]["title"]; rows: Row[] }[]; rows: Row[]; summary: Summary };

/**
 * Listorna med läget för varje krav. `evidence` är underlaget från de påslagna modulerna, som sidan hämtar
 * genom krokarna (`evidenceFor`): modulen känner inte till de andra. Körs inom enheten (`withUnit`).
 */
export async function loadLists(lists: RequirementList[], evidence: Map<string, Evidence & { module: string }>, today = todayIso()): Promise<LoadedList[]> {
  const [judgements, actions] = await Promise.all([
    prisma.requirementJudgement.findMany(),
    prisma.action.findMany({ where: { source: SOURCE, doneAt: null }, select: { id: true, title: true, sourceKey: true } }),
  ]);
  const own = new Map(judgements.map((j) => [`${j.listKey}:${j.reqKey}`, j]));
  const action = new Map(actions.flatMap((a) => (a.sourceKey ? [[a.sourceKey, a] as const] : [])));
  return lists.map((list) => {
    const row = (req: Requirement): Row => {
      const found = (req.evidence ?? []).flatMap((k) => (evidence.has(k) ? [evidence.get(k)!] : []));
      const j = own.get(`${list.key}:${req.key}`) ?? null;
      const auto = autoStatus(found);
      const s = requirementStatus(auto, j ? { status: j.status, judgedAt: toIso(j.judgedAt) } : null, today);
      const a = action.get(req.key);
      return { req, evidence: found, auto, own: j ? { status: j.status, note: j.note, judgedAt: toIso(j.judgedAt), judgedByName: j.judgedByName } : null, ...s, action: a ? { id: a.id, title: a.title } : null };
    };
    const groups = list.groups.map((g) => ({ title: g.title, rows: g.items.map(row) }));
    const rows = groups.flatMap((g) => g.rows);
    return { list, groups, rows, summary: summarize(rows.map((r) => r.status)) };
  });
}

/** Listorna enheten har valt, eller null om inget val är gjort (då gäller de som är med från början). */
export async function chosenLists(): Promise<string[] | null> {
  return (await prisma.complianceSettings.findFirst({ select: { lists: true } }))?.lists ?? null;
}

export function allRequirements(lists: RequirementList[]): Requirement[] {
  return lists.flatMap(requirements);
}
