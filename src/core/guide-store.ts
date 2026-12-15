/**
 * Kom igång-guiden mot databasen (docs/guiden.md): läser svaren, sparar ett svar och håller ordning på
 * åtgärderna i handlingsplanen. Frågorna skickas in av den som anropar, eftersom grunden inte känner till
 * paketen. Allt körs inom enheten. Används också av skript (demon), så inget här får kräva en sida.
 */
import type { Actor, Db } from "./audit";
import { audited } from "./audit";
import { prisma } from "./db";
import { dueDateFor, findQuestion, guideState, GUIDE_SOURCE, type Answer, type GuideArea, type GuideData, type GuideState } from "./guide";
import type { Lang } from "./i18n";

/** Det grunden själv kan se. Modulernas uppgifter står i deras `module.ts`. */
export const CORE_FACTS = ["core.people", "core.places"] as const;

/** Guidens egna ändringar (när appen ser att något är gjort) står i ändringsloggen som "Guiden". */
export const GUIDE_ACTOR: Actor = { id: null, name: "Guiden", email: null };

export async function coreFacts(): Promise<string[]> {
  const [people, places] = await Promise.all([prisma.user.count({ where: { active: true } }), prisma.place.count({ where: { active: true } })]);
  return [...(people >= 2 ? ["core.people"] : []), ...(places >= 1 ? ["core.places"] : [])];
}

export type LoadedGuide = { data: GuideData; state: GuideState };

/** Svaren och läget för enheten. `facts` är det grunden och modulerna ser just nu. */
export async function loadGuide(areas: GuideArea[], facts: string[]): Promise<LoadedGuide> {
  const [answers, done, open] = await Promise.all([
    prisma.guideAnswer.findMany({ select: { questionKey: true, value: true } }),
    prisma.action.findMany({ where: { source: GUIDE_SOURCE, doneAt: { not: null } }, select: { sourceKey: true } }),
    prisma.action.findMany({ where: { source: GUIDE_SOURCE, doneAt: null }, select: { sourceKey: true } }),
  ]);
  const doneKeys = new Set(done.map((a) => a.sourceKey).filter((k): k is string => !!k));
  // En fråga vars åtgärd är klar men som har fått en ny öppen åtgärd räknas inte som klar.
  for (const o of open) if (o.sourceKey) doneKeys.delete(o.sourceKey);
  const data: GuideData = { answers: new Map(answers.map((a) => [a.questionKey, a.value])), facts: new Set(facts), doneKeys };
  return { data, state: guideState(areas, data) };
}

/**
 * Sparar ett svar. Nej och Vet inte ger en öppen åtgärd (högst en per fråga), med den första ansvariga
 * som ansvarig och ett datum efter hur viktig frågan är. Ja bockar av en öppen åtgärd från guiden.
 * Körs i en ändring (`asUser` eller `audited`) för enheten. Svarar false om frågan inte finns.
 */
export async function answerQuestion(db: Db, areas: GuideArea[], key: string, value: Answer, by: { userId: string | null; lang: Lang; doneComment: string }, now = new Date()): Promise<boolean> {
  const q = findQuestion(areas, key);
  if (!q) return false;
  const saved = await db.guideAnswer.findFirst({ where: { questionKey: key }, select: { id: true, value: true } });
  // Samma svar en gång till sparas inte om: annars får ändringsloggen en rad där inget har ändrats.
  if (!saved) await db.guideAnswer.create({ data: { questionKey: key, value, answeredById: by.userId } });
  else if (saved.value !== value) await db.guideAnswer.update({ where: { id: saved.id }, data: { value, answeredById: by.userId } });
  const open = await db.action.findFirst({ where: { source: GUIDE_SOURCE, sourceKey: key, doneAt: null }, select: { id: true } });
  if (value === "YES") {
    if (open) await db.action.update({ where: { id: open.id }, data: { doneAt: now, doneById: by.userId, doneComment: by.doneComment } });
  } else if (!open) {
    const admin = await db.user.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { createdAt: "asc" }, select: { id: true } });
    await db.action.create({
      data: { title: q.action[by.lang], why: q.why[by.lang], source: GUIDE_SOURCE, sourceKey: key, priority: q.priority, dueDate: dueDateFor(q.priority, now), responsibleId: admin?.id ?? by.userId },
    });
  }
  return true;
}

/**
 * Bockar av öppna åtgärder från guiden när appen själv ser att det är gjort (t.ex. att det finns
 * dokument i registret). Körs inom enheten, när guiden öppnas och i morgonens körning. Svarar hur många
 * som bockades av.
 */
export async function syncGuide(areas: GuideArea[], facts: string[], doneComment: string, now = new Date()): Promise<number> {
  const seen = new Set(facts);
  const keys = areas.flatMap((a) => a.questions).filter((q) => q.auto && seen.has(q.auto.fact)).map((q) => q.key);
  if (keys.length === 0) return 0;
  // Läs först: oftast finns inget att göra, och då skrivs inget.
  const open = await prisma.action.count({ where: { source: GUIDE_SOURCE, sourceKey: { in: keys }, doneAt: null } });
  if (open === 0) return 0;
  const done = await audited(GUIDE_ACTOR, (db) => db.action.updateMany({ where: { source: GUIDE_SOURCE, sourceKey: { in: keys }, doneAt: null }, data: { doneAt: now, doneComment } }));
  return done.count;
}
