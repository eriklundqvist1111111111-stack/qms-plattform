import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getT } from "@/core/i18n/server";
import { TERMS } from "@/core/legal-text";
import { getProvider } from "@/core/provider";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.legal.terms };
}

/** Öppen för alla, utan inloggning (docs/kunder.md). */
export default async function Page() {
  const { m, lang } = await getT();
  return <LegalPage m={m} lang={lang} title={m.legal.terms} lead={m.legal.termsLead} sections={TERMS} provider={await getProvider()} />;
}
