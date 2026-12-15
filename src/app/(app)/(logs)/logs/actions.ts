"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { formObject } from "@/core/form";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { handledFor } from "@/modules/logs/content";
import { logsContent } from "@/modules/logs/content-for";
import type { LogState } from "@/modules/logs/log-form";
import { messages } from "@/modules/logs/messages";
import { firstError, pointSchema, readReadings, strictProblem } from "@/modules/logs/rules";
import { loadPoints } from "@/modules/logs/store";
import { addReadings, createPoint, removeReading, setPointActive, updatePoint } from "@/modules/logs/write";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Loggarna syns också på översikten, i menyn, i handlingsplanen, i kravlistorna och via QR-koden.
  revalidatePath("/", "layout");
}

/** Lägger till en mätpunkt. Bara den ansvariga. En sort med regel får inte en mildare gräns än regeln. */
export async function addPoint(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("logs", { admin: true });
  const m = messages[user.lang];
  const parsed = pointSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const strict = strictProblem(logsContent(user.pack).kinds.find((k) => k.key === parsed.data.kind), parsed.data);
  if (strict) return { error: m[strict] };
  const res = await asUser(user, (db) => createPoint(db, parsed.data));
  if (typeof res === "string") return { error: res === "used" ? m.errUsed : m.errPlaceGone };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editPoint(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("logs", { admin: true });
  const m = messages[user.lang];
  const parsed = pointSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const strict = strictProblem(logsContent(user.pack).kinds.find((k) => k.key === parsed.data.kind), parsed.data);
  if (strict) return { error: m[strict] };
  const res = await asUser(user, (db) => updatePoint(db, key(id), parsed.data));
  if (res !== "ok") return { error: res === "used" ? m.errUsed : res === "place" ? m.errPlaceGone : m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Markerar att en mätpunkt inte används längre, eller används igen. */
export async function pointActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("logs", { admin: true });
  await asUser(user, (db) => setPointActive(db, key(id), active === true));
  refresh();
}

/**
 * Loggar mätvärden i appen: alla som kan skriva. Mätpunkterna hämtas från enheten, och `only` begränsar
 * till en av dem (sidan för en mätpunkt).
 */
export async function logReadings(only: string | null, _prev: LogState, form: FormData): Promise<LogState> {
  const user = await requireModule("logs", { write: true });
  const m = messages[user.lang];
  const content = logsContent(user.pack);
  const points = (await withUnit(user.unitId, () => loadPoints(new Date(), { active: true }))).filter((p) => !only || p.id === key(only));
  const input = readReadings(points.map((p) => ({ id: p.id, min: p.min, max: p.max, handled: handledFor(content, p.kind).map((t) => t[user.lang]) })), form);
  if ("error" in input) return { error: m[input.error] };
  const done = await asUser(user, (db) => addReadings(db, user, input.readings, "app"));
  if (done.saved === 0) return { error: m.errNotFound };
  refresh();
  return { done };
}

/** Tar bort ett mätvärde som lagts in fel. Bara den ansvariga. */
export async function deleteReading(id: string): Promise<void> {
  const user = await requireModule("logs", { admin: true });
  await asUser(user, (db) => removeReading(db, key(id)));
  refresh();
}
