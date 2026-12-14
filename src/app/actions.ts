"use server";

import { addDemoRequest } from "@/core/demo-request-store";
import { demoRequestSchema } from "@/core/demo-requests";
import { getT } from "@/core/i18n/server";

export type DemoState = { error?: string; sentTo?: string };

/** Anmälan till demon från startsidan. Inget öppnas direkt: ägaren skickar en personlig länk. */
export async function requestDemo(_prev: DemoState, form: FormData): Promise<DemoState> {
  const { m, lang } = await getT();
  const parsed = demoRequestSchema.safeParse({ name: form.get("name"), company: form.get("company"), email: form.get("email") });
  if (!parsed.success) return { error: m.start.demoErr };
  // Fältet "website" syns inte för människor. En robot som fyller i det får samma svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return { sentTo: parsed.data.email };
  const result = await addDemoRequest(parsed.data, { language: lang === "en" ? "EN" : "SV", limit: true });
  return result === "busy" ? { error: m.start.demoBusy } : { sentTo: parsed.data.email };
}
