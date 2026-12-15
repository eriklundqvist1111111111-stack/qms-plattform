/**
 * Leverantörsregistret ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * leverantörer syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { expiryStatus } from "@/core/expiry";
import { byName } from "@/core/sort";
import { nextReview, reviewState, SOURCE } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

const iso = (d: Date | null) => (d ? toIso(d) : null);

/** Alla leverantörer med intygens läge och den senaste bedömningen, och summan för de som används. */
export async function loadSuppliers(warnDays: number, today = todayIso()) {
  const rows = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: { owner: { select: { name: true } }, certs: { orderBy: { name: "asc" } }, reviews: { orderBy: [{ reviewedAt: "desc" }, { createdAt: "desc" }] } },
  });
  const suppliers = byName(rows).map((s) => {
    const certs = byName(s.certs).map((c) => ({ ...c, expiresIso: iso(c.expiresAt), status: expiryStatus(iso(c.expiresAt), today, warnDays) }));
    const latest = s.reviews[0];
    const review = reviewState(s.critical, latest ? { reviewedAt: toIso(latest.reviewedAt), verdict: latest.verdict } : null, today, warnDays);
    return { ...s, certs, review, expired: certs.filter((c) => c.status.kind === "expired").length, soon: certs.filter((c) => c.status.kind === "soon").length };
  });
  const active = suppliers.filter((s) => s.active);
  const total = { expired: 0, soon: 0, late: 0, never: 0 };
  for (const s of active) {
    total.expired += s.expired;
    total.soon += s.soon;
    if (s.review.due === "late") total.late++;
    if (s.review.due === "never") total.never++;
  }
  return { suppliers, active, total };
}

/** Åtgärderna som har kommit från bedömningar, per bedömning. */
export async function reviewActions() {
  const actions = await prisma.action.findMany({ where: { source: SOURCE }, select: { id: true, sourceKey: true, title: true, doneAt: true } });
  return new Map(actions.flatMap((a) => (a.sourceKey ? [[a.sourceKey, a] as const] : [])));
}

/** De som har en inloggning på enheten, till valet av vem som har kontakten. */
export async function loadUsers() {
  return prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}

export type Dated = { key: string; supplierId: string; supplier: string; kind: "cert" | "review"; what: string; date: string; ownerId: string | null; owner: string | null; late: boolean };

/**
 * Det som har ett datum hos de leverantörer som används: intyg som går ut, och nästa bedömning av de
 * viktiga. Till översikten, menyn, Året och påminnelserna. Det som kommer först står först.
 */
export async function dated(today = todayIso()): Promise<Dated[]> {
  const rows = await prisma.supplier.findMany({
    where: { active: true },
    select: { id: true, name: true, critical: true, ownerId: true, owner: { select: { name: true } }, certs: { where: { expiresAt: { not: null } }, select: { id: true, name: true, expiresAt: true } }, reviews: { orderBy: [{ reviewedAt: "desc" }, { createdAt: "desc" }], take: 1, select: { reviewedAt: true } } },
  });
  const out: Dated[] = [];
  for (const s of rows) {
    const base = { supplierId: s.id, supplier: s.name, ownerId: s.ownerId, owner: s.owner?.name ?? null };
    for (const c of s.certs) out.push({ ...base, key: `cert:${c.id}`, kind: "cert", what: c.name, date: toIso(c.expiresAt!), late: toIso(c.expiresAt!) < today });
    const latest = s.reviews[0];
    if (s.critical && latest) {
      const date = nextReview(toIso(latest.reviewedAt));
      out.push({ ...base, key: `review:${s.id}`, kind: "review", what: "", date, late: date < today });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.supplier.localeCompare(b.supplier));
}
