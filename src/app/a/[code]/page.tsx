import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { themeStyle } from "@/core/theme";
import { GuestFilter } from "@/modules/allergens/guest-filter";
import { ALLERGENS, allergenText } from "@/modules/allergens/list";
import { messages } from "@/modules/allergens/messages";
import { byHeading } from "@/modules/allergens/rules";
import { guestListByCode } from "@/modules/allergens/store";
import { MODULES } from "@/modules/registry";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Allergenlistan för gästerna, bakom QR-koden (docs/allergener.md), utan inloggning: rätterna med sina
 * allergener. Sidan visar bara rätterna: inga namn på personer, och inget går att ändra. Den säger alltid
 * att gästen ska säga till om sin allergi när hen beställer.
 */
export default async function GuestAllergensPage({ params }: { params: Promise<{ code: string }> }) {
  const list = await guestListByCode((await params).code);
  if (!list || !isModuleOn(MODULES, list.company, "allergens")) notFound();
  const m = messages[list.lang];
  const groups = byHeading(list.dishes.map((d) => ({ id: d.id, name: d.name, heading: d.heading, allergens: d.allergens, text: allergenText(d.allergens, list.lang, m), guestNote: d.guestNote })));
  return (
    <div style={themeStyle(list.theme)} lang={list.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[list.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{list.companyName}</p>
          <h1 className="h1">{m.guestTitle}</h1>
          <p className="rounded-2xl bg-info-bg px-4 py-3 font-semibold text-info">{m.guestAsk}</p>
        </div>
        {list.dishes.length === 0 ? <p className="text-muted">{m.guestNone}</p> : (
          <>
            <p className="text-muted">{m.guestLead}</p>
            <GuestFilter m={m} options={ALLERGENS.map((a) => ({ key: a.key, name: a.name[list.lang] }))} groups={groups} />
          </>
        )}
      </main>
    </div>
  );
}
