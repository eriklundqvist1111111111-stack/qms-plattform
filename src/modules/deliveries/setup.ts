/**
 * Demons leveranser. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import type { IssueRef, SubjectRef } from "../hooks";
import { DEFAULT_CONTENT } from "./defaults";
import type { SavedCheck } from "./rules";

/**
 * Sex leveranser till verkstaden de senaste veckorna, tagna emot i Lagret, där leveranser tas emot via
 * QR-koden. En har en anmärkning: plåten med fel mått, som redan är en av demons avvikelser (`about.issue`,
 * knuten i src/modules/demo.ts). Inga åtgärder eller nya ärenden läggs in: testerna räknar dem.
 */
export async function demo(db: Db, { people, now }: DemoIds, about: { supplier?: SubjectRef | null; issue?: IssueRef | null } = {}): Promise<void> {
  const lagret = await db.place.findFirst({ where: { name: "Lagret" }, select: { id: true, name: true } });
  if (lagret) await db.deliveryPlace.create({ data: { placeId: lagret.id, placeName: lagret.name } });
  const ago = (days: number, hour: number) => {
    const d = new Date(now.getTime() - days * 86_400_000);
    d.setUTCHours(hour, 20, 0, 0);
    return d > now ? now : d;
  };
  const checks = (wrong: string[] = []): SavedCheck[] => DEFAULT_CONTENT.checks.map((c) => ({ key: c.key, text: c.text.sv, ok: !wrong.includes(c.key) }));
  const steel = about.supplier ?? null;
  const rows = [
    { supplier: steel?.name ?? "Stålgrossisten Norr AB", subject: steel, what: "Plåt 3 mm, 20 st", days: 23, qr: true },
    { supplier: "Verktygsbolaget", subject: null, what: "Borr och slipskivor", days: 17, qr: false },
    { supplier: steel?.name ?? "Stålgrossisten Norr AB", subject: steel, what: "Plåt 2 mm, 40 st", days: 9, qr: false, wrong: ["ratt-vara"], outcome: "part", note: "Tio plåtar var 2 mm för korta. De skickades tillbaka med bilen." },
    { supplier: "Ytbehandling i Umeå AB", subject: null, what: "Lackerade konsoler, 60 st", days: 6, qr: false },
    { supplier: "Verktygsbolaget", subject: null, what: "Skyddshandskar", days: 3, qr: true },
    { supplier: steel?.name ?? "Stålgrossisten Norr AB", subject: steel, what: "Fyrkantsrör 40 mm", days: 1, qr: true },
  ];
  await db.delivery.createMany({
    data: rows.map((r, i) => {
      const issue = r.wrong ? (about.issue ?? null) : null;
      return {
        supplierName: r.supplier, subjectKind: r.subject?.kind ?? "", subjectId: r.subject?.id ?? "", what: r.what, readings: [], checks: checks(r.wrong),
        outcome: r.outcome ?? "all", ok: !r.wrong, note: r.note ?? "", placeId: lagret?.id ?? null, placeName: lagret?.name ?? "",
        doneById: r.qr ? null : i % 2 ? people.staff : people.safety, doneByName: r.qr ? "Johan Berg" : i % 2 ? "Johan Berg" : "Lena Holm", source: r.qr ? "qr" : "app",
        issueKind: issue?.kind ?? "", issueId: issue?.id ?? "", issueLabel: issue?.label ?? "", receivedAt: ago(r.days, 8),
      };
    }),
  });
}
