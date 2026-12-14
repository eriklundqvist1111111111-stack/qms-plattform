import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { fmt, langOf, MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { themeOf, themeStyle } from "@/core/theme";
import { MODULES } from "@/modules/registry";
import { reportByFixToken } from "@/modules/reports/fix-link";
import { messages } from "@/modules/reports/messages";
import { FixForm } from "./fix-form";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

/**
 * Sidan bakom engångslänken till den som åtgärdar (docs/avvikelser.md). Ingen inloggning. Visar bara
 * det ärende länken gäller, och bara så länge länken gäller.
 */
export default async function FixPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const report = await reportByFixToken(token);
  const company = report?.unit.company;
  if (!report || !company || !isModuleOn(MODULES, company, "reports")) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-8">
        <Logo name={MESSAGES.sv.app.short} />
        <p role="alert" className="text-xl font-semibold">{messages.sv.errLinkGone}</p>
      </main>
    );
  }
  const lang = langOf(company.language);
  const m = messages[lang];
  return (
    <div style={themeStyle(themeOf(company.theme))} lang={lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{company.name}{report.placeName ? ` · ${report.placeName}` : ""}</p>
          <h1 className="h1">{fmt(m.fixPageTitle, { n: report.number })}</h1>
        </div>
        <section aria-label={m.theReport} className="card flex flex-col gap-3 p-5">
          <p className="text-lg leading-7 break-words whitespace-pre-line">{report.text}</p>
          {report.photos.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {report.photos.map((p, i) => (
                <li key={p.id}>
                  <a href={`/fix/${token}/photo/${p.id}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/fix/${token}/photo/${p.id}`} alt={fmt(m.photoAlt, { n: i + 1 })} className="size-28 rounded-2xl border border-line object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="text-muted">{fmt(m.fixPageLead, { company: company.name })}</p>
        <FixForm m={m} token={token} company={company.name} />
      </main>
    </div>
  );
}
