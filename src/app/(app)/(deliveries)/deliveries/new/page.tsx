import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { deliveriesContent } from "@/modules/deliveries/content-for";
import { DeliveryForm } from "@/modules/deliveries/delivery-form";
import { formChecks, formReadings } from "@/modules/deliveries/form-content";
import { messages } from "@/modules/deliveries/messages";
import { suggestions } from "@/modules/deliveries/store";
import { requireModule } from "@/modules/guard";
import { subjectsFor } from "@/modules/hook-registry";
import { receiveDelivery } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newDelivery };
}

/**
 * Ta emot en leverans i appen. Alla som kan skriva. Leverantörerna i registret föreslås (när det är på), och
 * `from` fyller i leverantören när sidan öppnas från leverantörens sida.
 */
export default async function NewDeliveryPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const user = await requireModule("deliveries", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const content = deliveriesContent(user.pack);
  const from = String((await searchParams).from ?? "");
  const { names, supplier } = await withUnit(user.unitId, async () => {
    const register = (await subjectsFor(user, "deliveries", lang)).find((g) => g.kind === "suppliers");
    const picked = register && from.startsWith("suppliers:") ? register.items.find((i) => i.id === from.slice("suppliers:".length)) : undefined;
    return { names: await suggestions(register?.items.map((i) => i.name) ?? []), supplier: picked?.name ?? "" };
  });
  return (
    <>
      <Hero eyebrow={m.title} title={m.newDelivery} summary={m.newLead}>
        <Link href="/deliveries" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="max-w-xl"><DeliveryForm m={m} readings={formReadings(content, m, lang)} checks={formChecks(content, lang)} suggestions={names} supplier={supplier} action={receiveDelivery} /></div>
    </>
  );
}
