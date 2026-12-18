import { ListChecks, ScrollText, Target } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Deco } from "@/components/app/deco";
import { ClearOfflineCopies } from "@/components/clear-offline";
import { Logo } from "@/components/logo";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { DemoForm } from "./demo-form";

/** Startsidan: vad appen är, logga in, eller anmäl dig till demon (docs/demo.md). */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  if (await getSessionUser()) redirect("/overview");
  const { m, lang } = await getT();
  const demo = (await searchParams).demo;
  const notice = demo === "missing" ? m.start.demoMissing : demo === "expired" ? m.start.demoExpired : null;
  const points = [
    { icon: Target, title: m.start.p1Title, text: m.start.p1Text },
    { icon: ListChecks, title: m.start.p2Title, text: m.start.p2Text },
    { icon: ScrollText, title: m.start.p3Title, text: m.start.p3Text },
  ];
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <ClearOfflineCopies />
      <main className="relative mx-auto flex min-h-screen max-w-md flex-col gap-6 px-5 py-8">
        <div className="flex items-center justify-between gap-4">
          <Logo name={m.app.short} />
          <a href={`/lang/${lang === "sv" ? "en" : "sv"}`} className="btn-text" lang={lang === "sv" ? "en" : "sv"}>{m.start.otherLanguage}</a>
        </div>
        <div className="glass flex flex-col gap-6 rounded-[32px] p-6">
          <div className="flex flex-col gap-3">
            <h1 className="h1">{m.start.title}</h1>
            <p className="text-lg text-muted">{m.start.lead}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {points.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3.5 rounded-2xl bg-card p-4">
                <span className="bg-fade grid size-11 shrink-0 place-items-center rounded-full text-on-brand">
                  <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <b className="font-semibold">{title}</b>
                  <small className="text-sm text-muted">{text}</small>
                </span>
              </li>
            ))}
          </ul>
          <Link href="/login" className="btn-secondary">{m.start.login}</Link>
        </div>
        <section id="demo" aria-labelledby="demo-title" className="glass flex scroll-mt-4 flex-col gap-4 rounded-[32px] p-6">
          <div className="flex flex-col gap-1">
            <h2 id="demo-title" className="h2">{m.start.demoTitle}</h2>
            <p className="text-muted">{m.start.demoLead}</p>
          </div>
          {notice && <p role="alert" className="font-semibold text-danger">{notice}</p>}
          <DemoForm m={m.start} />
        </section>
        <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm md:col-span-full">
          <Link href="/privacy" className="text-muted underline">{m.legal.privacy}</Link>
          <Link href="/terms" className="text-muted underline">{m.legal.terms}</Link>
        </p>
      </main>
    </div>
  );
}
