/**
 * Sparar en genomförd kontroll: protokollet, vad bristerna blev och nästa datum. Används av appen, av
 * QR-sidan och av demon, och ligger därför för sig utan något som bara går att köra i appen.
 */
import type { Db } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { imageType, type ImageType } from "@/core/images";
import { fmt, type Lang } from "@/core/i18n";
import type { Issue, IssueRef } from "../hooks";
import { messages } from "./messages";
import { nextDate, type Result } from "./rules";

/** En bild är redan förminskad i mobilen, så gränsen nås sällan. */
export const PHOTO_MAX_BYTES = 1_500_000;

type Photo = { type: ImageType; data: Uint8Array };

/** Bilden till brist nummer i (fältet p<i>), kontrollerad. Null om ingen bild skickades. */
export async function readPhoto(file: FormDataEntryValue | null): Promise<Photo | null | "errPhoto" | "errPhotoBig"> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > PHOTO_MAX_BYTES) return "errPhotoBig";
  const data = new Uint8Array(await file.arrayBuffer());
  const type = imageType(data);
  return type ? { type, data } : "errPhoto";
}

export type RunInput = {
  checklist: { id: string; name: string; interval: string; place: { id: string; name: string } | null };
  results: Result[];
  /** Bilden till en brist, per punktens nummer. */
  photos: Map<number, Photo>;
  note: string;
  by: { id: string; name: string } | { id: null; name: string };
  source: "app" | "qr";
  lang: Lang;
  /** Modulen som tar emot brister (avvikelserna), om någon är på. Annars blir bristen en åtgärd. */
  receive: ((db: Db, issue: Issue, lang: Lang) => Promise<IssueRef>) | null;
  now?: Date;
};

/**
 * Sparar kontrollen i en och samma ändring: varje brist blir ett ärende (om en modul tar emot) eller en
 * åtgärd i handlingsplanen, protokollet sparas med vad bristerna blev, och nästa gång räknas från i dag.
 */
export async function saveRun(db: Db, r: RunInput): Promise<{ id: string; issues: number }> {
  const m = messages[r.lang];
  const now = r.now ?? new Date();
  const results: Result[] = [];
  for (const [i, row] of r.results.entries()) {
    if (row.result !== "issue") {
      results.push(row);
      continue;
    }
    const text = row.note ? fmt(m.issueTextNote, { check: r.checklist.name, item: row.text, note: row.note }) : fmt(m.issueText, { check: r.checklist.name, item: row.text });
    const photo = r.photos.get(i);
    let issue: IssueRef;
    if (r.receive) {
      issue = await r.receive(db, { text, place: r.checklist.place, reporterName: r.by.name, source: r.source, photos: photo ? [photo] : [] }, r.lang);
    } else {
      const action = await db.action.create({ data: { title: row.note ? `${row.text}: ${row.note}`.slice(0, 200) : row.text, why: fmt(m.actionWhy, { check: r.checklist.name }), source: "checks", sourceKey: r.checklist.id } });
      issue = { kind: "action", id: action.id, label: m.actionLabel };
    }
    results.push({ ...row, issue });
  }
  const run = await db.checkRun.create({
    data: {
      checklistId: r.checklist.id, checklistName: r.checklist.name, doneAt: now, doneById: r.by.id, doneByName: r.by.id ? "" : r.by.name,
      source: r.source, placeName: r.checklist.place?.name ?? "", note: r.note, results,
    },
    select: { id: true },
  });
  await db.checklist.update({ where: { id: r.checklist.id }, data: { nextAt: new Date(`${nextDate(todayIso(now), r.checklist.interval)}T00:00:00Z`) } });
  return { id: run.id, issues: results.filter((x) => x.result === "issue").length };
}

