import Link from "next/link";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { fmt, type Lang, type Messages } from "@/core/i18n";
import { legalText, type LegalSection } from "@/core/legal-text";
import type { Provider } from "@/core/provider";

/**
 * En sida med villkor eller integritet (docs/kunder.md): öppen för alla, utan inloggning. Märkt som utkast
 * tills ägaren har fastställt texterna. Leverantörens uppgifter kommer från ägarsidan.
 */
export function LegalPage({ m, lang, title, lead, sections, provider }: { m: Messages; lang: Lang; title: string; lead: string; sections: LegalSection[]; provider: Provider }) {
  const l = m.legal;
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className="relative mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
        <Link href="/" aria-label={l.back}><Logo name={m.app.short} /></Link>
        <div className="flex flex-col gap-2">
          <h1 className="h1">{title}</h1>
          <p className="text-lg text-muted">{lead}</p>
        </div>
        {!provider.legalOn && <p role="note" className="rounded-2xl bg-warn-bg px-5 py-3 font-semibold text-warn">{l.draft}</p>}
        {sections.map((s) => (
          <section key={s.key} aria-labelledby={`legal-${s.key}`} className="card flex flex-col gap-3 p-6">
            <h2 id={`legal-${s.key}`} className="h2">{s.title[lang]}</h2>
            {s.body.map((p, i) => <p key={i} className="max-w-[75ch]">{legalText(p[lang], provider.name, l.fallback)}</p>)}
          </section>
        ))}
        <section aria-labelledby="legal-provider" className="card flex flex-col gap-2 p-6">
          <h2 id="legal-provider" className="h2">{l.providerTitle}</h2>
          {provider.name ? (
            <address className="flex flex-col not-italic">
              <b className="font-semibold">{provider.name}</b>
              {provider.orgNo && <span>{fmt(l.orgNo, { n: provider.orgNo })}</span>}
              {provider.address && <span>{provider.address}</span>}
              {provider.email && <a href={`mailto:${provider.email}`} className="font-semibold text-brand-text underline">{provider.email}</a>}
              {provider.phone && <span>{provider.phone}</span>}
            </address>
          ) : (
            <p className="text-muted">{l.providerNone}</p>
          )}
        </section>
        <nav aria-label={m.app.short} className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/" className="btn-text">{l.back}</Link>
          <Link href="/privacy" className="btn-text">{l.privacy}</Link>
          <Link href="/terms" className="btn-text">{l.terms}</Link>
        </nav>
      </main>
    </div>
  );
}
