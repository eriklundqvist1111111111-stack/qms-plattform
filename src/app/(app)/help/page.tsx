import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { helpFor } from "@/core/help-text";
import { getT } from "@/core/i18n/server";
import { enabledModules } from "@/core/modules";
import { getProvider } from "@/core/provider";
import { isAdmin } from "@/core/roles";
import { MODULES } from "@/modules/registry";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.help.title };
}

/** Hjälp och kontakt (docs/kunder.md): korta svar om det företaget har påslaget, och hur man når leverantören. */
export default async function HelpPage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const h = m.help;
  const admin = isAdmin(user.role);
  const items = helpFor(enabledModules(MODULES, user).map((mod) => mod.key), admin);
  const provider = await getProvider();
  // Länkar till sidor som bara den ansvariga kommer in på visas bara för den ansvariga.
  const open = (href?: string) => !!href && (admin || !href.startsWith("/settings/"));
  return (
    <>
      <Hero title={h.title} summary={h.lead} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="help-questions" className="card flex min-w-0 flex-[999_1_420px] flex-col p-6">
          <h2 id="help-questions" className="h2 pb-2">{h.questions}</h2>
          {items.map((it) => (
            <details key={it.key} className="border-t border-line first-of-type:border-t-0">
              <summary className="flex min-h-12 cursor-pointer items-center py-2 font-semibold">{it.q[lang]}</summary>
              <div className="flex flex-col gap-3 pb-4">
                <p className="max-w-[75ch]">{it.a[lang]}</p>
                {open(it.href) && it.link && <Link href={it.href!} className="btn-secondary self-start">{it.link[lang]}</Link>}
              </div>
            </details>
          ))}
        </section>
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-6">
          <section aria-labelledby="help-contact" className="bg-soft-card flex flex-col gap-2 rounded-2xl p-6">
            <h2 id="help-contact" className="h2 text-brand-deep">{h.contact}</h2>
            {provider.email || provider.phone ? (
              <>
                <p className="text-sm text-muted">{admin ? h.contactLead : h.contactAdmin}</p>
                {provider.name && <b className="font-semibold">{provider.name}</b>}
                {provider.email && <p>{h.email}: <a href={`mailto:${provider.email}`} className="font-semibold text-brand-text underline">{provider.email}</a></p>}
                {provider.phone && <p>{h.phone}: {provider.phone}</p>}
              </>
            ) : (
              <p className="text-muted">{h.contactNone}</p>
            )}
          </section>
          <section aria-labelledby="help-more" className="card flex flex-col gap-1 p-6">
            <h2 id="help-more" className="h2">{h.more}</h2>
            <Link href="/privacy" className="btn-text self-start">{m.legal.privacy}</Link>
            <Link href="/terms" className="btn-text self-start">{m.legal.terms}</Link>
          </section>
        </div>
      </div>
    </>
  );
}
