import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { prisma } from "@/core/db";
import { MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { messages } from "@/modules/checks/messages";
import { RunForm } from "@/modules/checks/run-form";
import { issueReceiver } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { runByQr } from "../actions";

export const metadata: Metadata = { robots: { index: false } };

/** Gör en kontroll via platsens QR-kod, utan inloggning. Checklistan måste höra till platsen och vara upplagd för QR. */
export default async function QrRunPage({ params }: { params: Promise<{ code: string; id: string }> }) {
  const { code, id } = await params;
  const place = await placeByCode(code);
  if (!place || !isModuleOn(MODULES, place.company, "checks")) notFound();
  const m = messages[place.lang];
  const checklist = await withUnit(place.unitId, () => prisma.checklist.findFirst({ where: { id, placeId: place.id, viaQr: true, active: true }, select: { id: true, name: true, note: true, items: true } }));
  if (!checklist) notFound();
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName} · {place.name}</p>
          <h1 className="h1">{checklist.name}</h1>
          <p className="text-muted">{checklist.note || m.runLead}</p>
        </div>
        <RunForm m={m} items={checklist.items} action={runByQr.bind(null, place.code, checklist.id)} photos={issueReceiver(place.company) !== null} askName />
      </main>
    </div>
  );
}
