/** Läser en genomförd kontroll ur formuläret: svaren, bilderna och anteckningen. Delas av appen och QR-sidan. */
import type { CheckMessages } from "./messages";
import { fmt } from "@/core/i18n";
import { readAnswers, type Result } from "./rules";
import { readPhoto, type RunInput } from "./run-write";

export async function readRun(items: string[], form: FormData, m: CheckMessages): Promise<{ error: string } | { results: Result[]; photos: RunInput["photos"]; note: string }> {
  const answers = readAnswers(items, form);
  if ("missing" in answers) return { error: fmt(m.errMissing, { n: answers.missing }) };
  const photos: RunInput["photos"] = new Map();
  for (const [i, row] of answers.results.entries()) {
    if (row.result !== "issue") continue;
    const photo = await readPhoto(form.get(`p${i}`));
    if (typeof photo === "string") return { error: m[photo] };
    if (photo) photos.set(i, photo);
  }
  return { results: answers.results, photos, note: String(form.get("note") ?? "").trim().slice(0, 2000) };
}
