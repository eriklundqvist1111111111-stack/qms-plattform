"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asUser } from "@/core/audit";
import { readFirstSheet, type Cell } from "@/core/excel";
import { withUnit } from "@/core/scope";
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS, importRowSchema, parseSheet, type ImportRow, type RowError } from "@/modules/documents/import";
import { planImport, saveImport } from "@/modules/documents/import-store";
import { messages } from "@/modules/documents/messages";
import { requireModule } from "@/modules/guard";

export type Preview = { rows: ImportRow[]; errors: RowError[]; unknown: string[]; skipped: string[]; newAreas: string[]; newTypes: string[]; noOwner: string[] };
export type PreviewState = { error?: string; preview?: Preview };
export type ImportState = { error?: string; imported?: number; skipped?: number };

/** Läser filen och visar vad som skulle komma in. Inget sparas. Bara den ansvariga. */
export async function previewImport(_prev: PreviewState, form: FormData): Promise<PreviewState> {
  const user = await requireModule("documents", { admin: true });
  const m = messages[user.lang];
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: m.errFileMissing };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { error: m.errFileType };
  if (file.size > IMPORT_MAX_BYTES) return { error: m.errFileSize };
  let cells: Cell[][];
  try {
    cells = await readFirstSheet(await file.arrayBuffer());
  } catch {
    return { error: m.errFileRead };
  }
  const parsed = parseSheet(cells, m);
  if ("fileError" in parsed) return { error: parsed.fileError };
  const plan = await withUnit(user.unitId, () => planImport(parsed.rows));
  return { preview: { rows: plan.rows, errors: parsed.errors, unknown: parsed.unknown, skipped: plan.skipped, newAreas: plan.newAreas, newTypes: plan.newTypes, noOwner: plan.noOwner } };
}

/**
 * Läser in raderna från förhandsvisningen. De kommer från webbläsaren och kontrolleras därför en gång
 * till här, och det som redan finns i registret hoppas över.
 */
export async function runImport(rows: ImportRow[]): Promise<ImportState> {
  const user = await requireModule("documents", { admin: true });
  const m = messages[user.lang];
  const checked = z.array(importRowSchema).min(1).max(IMPORT_MAX_ROWS).safeParse(rows);
  if (!checked.success) return { error: m.importChanged };
  if (new Set(checked.data.map((r) => r.code)).size !== checked.data.length) return { error: m.importChanged };
  try {
    // Många rader i en och samma ändring: antingen kommer allt in eller inget.
    const result = await asUser(user, (db) => saveImport(db, checked.data, user.id), 120_000);
    revalidatePath("/", "layout");
    return result;
  } catch (e) {
    // Någon annan hann lägga in samma ID-nummer eller namn under tiden.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: m.importChanged };
    throw e;
  }
}
