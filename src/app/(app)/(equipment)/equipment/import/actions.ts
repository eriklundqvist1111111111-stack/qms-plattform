"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asUser } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { readFirstSheet, type Cell } from "@/core/excel";
import { withUnit } from "@/core/scope";
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS, importRowSchema, parseSheet, recordKey, type ImportRow, type RowError } from "@/modules/equipment/import";
import { planImport, saveImport } from "@/modules/equipment/import-store";
import { messages } from "@/modules/equipment/messages";
import { requireModule } from "@/modules/guard";

export type Preview = { rows: ImportRow[]; errors: RowError[]; unknown: string[]; skipped: number; newEquipment: string[]; newChecks: string[] };
export type PreviewState = { error?: string; preview?: Preview };
export type ImportState = { error?: string; imported?: number; skipped?: number; equipment?: number };

/** Läser filen och visar vad som skulle komma in. Inget sparas. Bara den ansvariga. */
export async function previewImport(_prev: PreviewState, form: FormData): Promise<PreviewState> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: m.imErrMissing };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { error: m.imErrType };
  if (file.size > IMPORT_MAX_BYTES) return { error: m.imErrSize };
  let cells: Cell[][];
  try {
    cells = await readFirstSheet(await file.arrayBuffer());
  } catch {
    return { error: m.imErrRead };
  }
  const parsed = parseSheet(cells, m, todayIso());
  if ("fileError" in parsed) return { error: parsed.fileError };
  const plan = await withUnit(user.unitId, () => planImport(parsed.rows));
  return { preview: { ...plan, errors: parsed.errors, unknown: parsed.unknown } };
}

/**
 * Läser in raderna från förhandsvisningen. De kommer från webbläsaren och kontrolleras därför en gång till
 * här, och det som redan finns i registret hoppas över.
 */
export async function runImport(rows: ImportRow[]): Promise<ImportState> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const checked = z.array(importRowSchema).min(1).max(IMPORT_MAX_ROWS).safeParse(rows);
  if (!checked.success) return { error: m.imChanged };
  const today = todayIso();
  if (checked.data.some((r) => r.doneAt > today) || new Set(checked.data.map(recordKey)).size !== checked.data.length) return { error: m.imChanged };
  try {
    // Många rader i en och samma ändring: antingen kommer allt in eller inget.
    const result = await asUser(user, (db) => saveImport(db, checked.data, user), 120_000);
    revalidatePath("/", "layout");
    return result;
  } catch (e) {
    // Någon annan hann lägga in samma utrustning under tiden.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: m.imChanged };
    throw e;
  }
}
