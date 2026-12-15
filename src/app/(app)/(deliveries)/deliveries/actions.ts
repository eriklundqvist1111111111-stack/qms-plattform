"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { isModuleOn } from "@/core/modules";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { deliveriesContent } from "@/modules/deliveries/content-for";
import type { DeliveryState } from "@/modules/deliveries/delivery-form";
import { messages } from "@/modules/deliveries/messages";
import { matchSubject, readDelivery } from "@/modules/deliveries/rules";
import { addDelivery, removeDelivery, setPlaces } from "@/modules/deliveries/write";
import { requireModule } from "@/modules/guard";
import { issueReceiver, subjectsFor } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Leveranserna syns också hos leverantörerna, i kravlistorna, i guiden och via QR-koden.
  revalidatePath("/", "layout");
}

/**
 * Sparar en leverans i appen: alla som kan skriva. Finns namnet i leverantörsregistret (när det är på)
 * räknas leveransen dit, och en anmärkning blir en avvikelse om leverantören.
 */
export async function receiveDelivery(_prev: DeliveryState, form: FormData): Promise<DeliveryState> {
  const user = await requireModule("deliveries", { write: true });
  const m = messages[user.lang];
  const read = readDelivery(deliveriesContent(user.pack), form, user.lang);
  if ("error" in read) return { error: m[read.error] };
  const register = (await withUnit(user.unitId, () => subjectsFor(user, "deliveries", user.lang))).find((g) => g.kind === "suppliers");
  const match = register ? matchSubject(read.input.supplier, register.items) : null;
  const subject = match ? { kind: "suppliers", id: match.id, name: match.name } : null;
  // Namnet skrivs som det står i registret, så att samma leverantör inte står på flera sätt.
  const input = match ? { ...read.input, supplier: match.name } : read.input;
  const done = await withRetry(() => asUser(user, (db) => addDelivery(db, input, { by: { id: user.id, name: user.name }, lang: user.lang, source: "app", place: null, subject, receive: issueReceiver(user) })));
  refresh();
  const issue = done.issue;
  const href = !issue ? null : issue.kind === "action" ? `/plan#a-${issue.id}` : isModuleOn(MODULES, user, issue.kind) ? `/${issue.kind}/${issue.id}` : null;
  return { done: { ok: done.ok, issue: issue ? { label: issue.label, href } : null } };
}

/** Tar bort en leverans som lagts in fel. Bara den ansvariga. */
export async function deleteDelivery(id: string): Promise<void> {
  const user = await requireModule("deliveries", { admin: true });
  await asUser(user, (db) => removeDelivery(db, key(id)));
  refresh();
  redirect("/deliveries");
}

/** Väljer på vilka platser leveranser tas emot via QR-koden. Bara den ansvariga. */
export async function savePlaces(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("deliveries", { admin: true });
  const ids = form.getAll("place").flatMap((v) => (typeof v === "string" ? [key(v)] : [])).slice(0, 200);
  await asUser(user, (db) => setPlaces(db, ids));
  refresh();
  return { error: null, done: Date.now() };
}
