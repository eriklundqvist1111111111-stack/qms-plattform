import "server-only";
import type { SessionUser } from "@/core/auth";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import type { AgendaPoint } from "@/modules/compliance/content";
import { reviewAgenda } from "@/modules/compliance/content-for";
import { messages } from "@/modules/compliance/messages";
import { countDecisions } from "@/modules/compliance/review";
import { evidenceSource } from "@/modules/compliance/source";
import { decisionsOf, loadReviews, type DecisionRow, type LoadedReview } from "@/modules/compliance/store";
import { listsFor } from "../load";

export type AgendaRow = { point: AgendaPoint; figures: string[] };

/**
 * Dagordningen med siffrorna från appen just nu, och de gjorda genomgångarna. Siffrorna är samma underlag
 * som kravlistorna visar: sidan hämtar det från de påslagna modulerna genom krokarna. En punkt kan också
 * visa besluten från förra genomgången, eller läget i kravlistorna.
 */
export async function agendaFor(user: SessionUser, lang: Lang): Promise<{ agenda: AgendaRow[]; reviews: LoadedReview[]; previous: DecisionRow[] }> {
  const m = messages[lang];
  const source = evidenceSource(m, lang);
  const { lists, evidence } = await listsFor(user, lang);
  const { reviews, previous } = await withUnit(user.unitId, async () => {
    const reviews = await loadReviews();
    return { reviews, previous: reviews[0] ? await decisionsOf(reviews[0]) : [] };
  });
  const before = (): string[] => {
    if (!reviews[0]) return [m.figPrevNone];
    const n = countDecisions(previous.map((d) => d.state));
    return [fmt(m.figPrev, n), ...previous.filter((d) => d.state !== "done").map((d) => fmt(m.figPrevOpen, { title: d.title }))];
  };
  const agenda = reviewAgenda(user.pack).map((point) => ({
    point,
    figures: [
      ...(point.show === "previous" ? before() : []),
      ...(point.show === "lists" ? lists.map((l) => fmt(m.figList, { list: l.list.name[lang], ...l.summary })) : []),
      ...(point.evidence ?? []).flatMap((k) => (evidence.has(k) ? [fmt(m.evidenceLine, { module: source(evidence.get(k)!), text: evidence.get(k)!.text })] : [])),
    ],
  }));
  return { agenda, reviews, previous };
}
