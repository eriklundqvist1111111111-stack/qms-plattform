import { ListChecks, ScrollText, Target } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";

/** Startsidan: vad appen är, prova demon eller logga in. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  if (await getSessionUser()) redirect("/overview");
  const { m, lang } = await getT();
  const demoMissing = (await searchParams).demo === "missing";
  const points = [
    { icon: Target, title: m.start.p1Title, text: m.start.p1Text },
    { icon: ListChecks, title: m.start.p2Title, text: m.start.p2Text },
    { icon: ScrollText, title: m.start.p3Title, text: m.start.p3Text },
  ];
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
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
          {demoMissing && <p role="alert" className="font-semibold text-danger">{m.start.demoMissing}</p>}
          <div className="flex flex-col gap-2">
            <a href="/demo" className="btn-primary">{m.start.tryDemo}</a>
            <Link href="/login" className="btn-secondary">{m.start.login}</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
