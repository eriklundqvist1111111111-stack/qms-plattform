"use server";

import { audited } from "@/core/audit";
import { prisma } from "@/core/db";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import type { RunState } from "@/modules/checks/run-form";
import { readRun } from "@/modules/checks/run-input";
import { saveRun } from "@/modules/checks/run-write";
import { issueReceiver } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";

/**
 * En kontroll via platsens QR-kod, utan inloggning (docs/kontroller.md). Enheten kommer från platsens kod,
 * och checklistan måste höra till platsen och vara upplagd för QR. Punkterna kommer från checklistan.
 */
export async function runByQr(code: string, id: string, _prev: RunState, form: FormData): Promise<RunState> {
  const place = await placeByCode(code);
  if (!place || !isModuleOn(MODULES, place.company, "checks")) return { error: messages.sv.errGone };
  const m = messages[place.lang];
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (name.length < 2) return { error: m.errRunName };
  const checklist = await withUnit(place.unitId, () =>
    prisma.checklist.findFirst({ where: { id, placeId: place.id, viaQr: true, active: true }, select: { id: true, name: true, interval: true, items: true } }),
  );
  if (!checklist) return { error: m.errGone };
  const input = await readRun(checklist.items, form, m);
  if ("error" in input) return { error: input.error };
  const actor = { id: null, name: fmt(m.viaQrBy, { name }), email: null };
  const run = await withUnit(place.unitId, () =>
    withRetry(() =>
      audited(actor, (db) =>
        saveRun(db, { checklist: { ...checklist, place: { id: place.id, name: place.name } }, ...input, by: { id: null, name }, source: "qr", lang: place.lang, receive: issueReceiver(place.company) }),
      ),
    ),
  );
  return { done: { issues: run.issues } };
}
