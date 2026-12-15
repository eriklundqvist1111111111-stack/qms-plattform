/**
 * Demons aktiviteter. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";

/** En försenad, en som ska göras snart och tre planerade, med historik på de som har gjorts förut. */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const today = todayIso(now);
  const shift = (days: number) => new Date(fromIso(today).getTime() + days * 86_400_000).toISOString().slice(0, 10);
  // `next` är dagar från i dag till nästa gång; `done` är hur många gånger den har gjorts förut.
  const list: { name: string; months: number; next: number; owner: keyof typeof people; note: string; done: number; doneNote?: string }[] = [
    { name: "Skyddsrond", months: 3, next: -6, owner: "safety", note: "Hela verkstaden och lagret. Protokollet sparas under Arbetsmiljö / Skyddsronder.", done: 2, doneNote: "Tre brister, alla inlagda i handlingsplanen." },
    { name: "Kontroll av brandskyddet", months: 1, next: 4, owner: "staff", note: "Släckare, utrymningsvägar och nödbelysning.", done: 1, doneNote: "Utan anmärkning." },
    // Ledningens genomgång är inte med här: den görs under Revision, som visar nästa gång i Året.
    { name: "Uppföljning av kvalitetsmålen", months: 12, next: 45, owner: "admin", note: "Målen står i verksamhetshandboken, avsnitt 2.", done: 1, doneNote: "Leveranser i tid: 94 procent." },
    { name: "Internrevision", months: 12, next: 100, owner: "admin", note: "", done: 0 },
    { name: "Medarbetarsamtal", months: 12, next: 200, owner: "admin", note: "", done: 0 },
  ];
  for (const a of list) {
    const nextAt = shift(a.next);
    const activity = await db.activity.create({ data: { name: a.name, note: a.note, intervalMonths: a.months, nextAt: fromIso(nextAt), ownerId: people[a.owner] } });
    for (let i = a.done; i >= 1; i--) {
      await db.activityCompletion.create({ data: { activityId: activity.id, doneAt: fromIso(addMonths(nextAt, -a.months * i)), note: a.doneNote ?? "", userId: people[a.owner] } });
    }
  }
}
