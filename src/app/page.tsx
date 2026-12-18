import { ClipboardCheck, Compass, Download, FileText, Globe, KeyRound, ListChecks, Lock, MapPin, QrCode, ScrollText, ShieldCheck, Shuffle, SquareCheck, Target } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Deco } from "@/components/app/deco";
import { Icon } from "@/components/app/icons";
import { ClearOfflineCopies } from "@/components/clear-offline";
import { Logo } from "@/components/logo";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { getProvider } from "@/core/provider";
import { MODULES } from "@/modules/registry";
import { PACKS } from "@/packs/registry";
import { DemoForm } from "./demo-form";

/**
 * Startsidan (docs/demo.md): vad appen är och varför, med exempel, delarna, branschpaketen och säkerheten.
 * Logga in står uppe till höger, och demon anmäler man sig till längst ner. Allt som står här ska vara sant om
 * appen: inga påhittade kunder, omdömen eller priser. Delarna och paketen läses ur registren, så att sidan
 * följer med när något läggs till.
 */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  if (await getSessionUser()) redirect("/overview");
  const { m, lang } = await getT();
  const s = m.start;
  const demo = (await searchParams).demo;
  const notice = demo === "missing" ? s.demoMissing : demo === "expired" ? s.demoExpired : null;
  const provider = await getProvider();
  const points = [
    { icon: Target, title: s.p1Title, text: s.p1Text },
    { icon: ListChecks, title: s.p2Title, text: s.p2Text },
    { icon: ScrollText, title: s.p3Title, text: s.p3Text },
  ];
  const examples = [
    { icon: QrCode, tag: s.ex1Tag, title: s.ex1Title, text: s.ex1Text },
    { icon: FileText, tag: s.ex2Tag, title: s.ex2Title, text: s.ex2Text },
    { icon: ClipboardCheck, tag: s.ex3Tag, title: s.ex3Title, text: s.ex3Text },
    { icon: SquareCheck, tag: s.ex4Tag, title: s.ex4Title, text: s.ex4Text },
    { icon: Shuffle, tag: s.ex5Tag, title: s.ex5Title, text: s.ex5Text },
    { icon: Compass, tag: s.ex6Tag, title: s.ex6Title, text: s.ex6Text },
  ];
  const safe = [
    { icon: MapPin, title: s.safe1Title, text: s.safe1Text },
    { icon: Lock, title: s.safe2Title, text: s.safe2Text },
    { icon: KeyRound, title: s.safe3Title, text: s.safe3Text },
    { icon: ShieldCheck, title: s.safe4Title, text: s.safe4Text },
    { icon: Download, title: s.safe5Title, text: s.safe5Text },
    { icon: Globe, title: s.safe6Title, text: s.safe6Text },
  ];
  const shots = [
    { title: s.shot1, text: s.shot1Text },
    { title: s.shot2, text: s.shot2Text },
    { title: s.shot3, text: s.shot3Text },
  ];
  // Delarna som går att slå på för alla (inte de som bara finns i demon).
  const parts = MODULES.filter((mod) => !mod.demoOnly);
  const other = lang === "sv" ? "en" : "sv";

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <ClearOfflineCopies />
      <header className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-5">
        <Logo name={m.app.short} />
        <nav aria-label={m.app.short} className="hidden items-center gap-x-6 md:flex">
          <a href="#how" className="btn-text">{s.navHow}</a>
          <a href="#parts" className="btn-text">{s.navParts}</a>
          <a href="#safe" className="btn-text">{s.navSafe}</a>
        </nav>
        <div className="flex items-center gap-x-3">
          <a href={`/lang/${other}`} className="btn-text" lang={other}>{s.otherLanguage}</a>
          <Link href="/login" className="btn-secondary">{s.login}</Link>
        </div>
      </header>

      <main className="relative mx-auto flex max-w-6xl flex-col gap-16 px-5 pt-4 pb-12 md:gap-24 md:pt-10">
        <section className="grid items-center gap-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-12">
          <div className="flex flex-col gap-6">
            <h1 className="text-[36px] leading-[42px] font-bold tracking-tight text-ink md:text-[52px] md:leading-[58px]">{s.title}</h1>
            <p className="max-w-[52ch] text-lg text-muted md:text-xl">{s.lead}</p>
            <div className="flex flex-wrap gap-3">
              <a href="#demo" className="btn-primary">{s.tryDemo}</a>
              <a href="#how" className="btn-secondary">{s.seeHow}</a>
            </div>
            <p className="text-sm text-muted">{s.heroNote}</p>
          </div>
          {/* En bild av översikten, byggd med appens egna delar. Påhittat innehåll, som i demon. */}
          <figure className="flex flex-col gap-3">
            <div className="glass rounded-[32px] p-3 md:p-4">
              <div className="card flex flex-col p-5 md:p-6">
                <p className="h2 pb-1">{s.shotTitle}</p>
                <ul className="flex flex-col">
                  {shots.map((row) => (
                    <li key={row.title} className="flex items-center justify-between gap-3 border-t border-line py-3.5 first:border-t-0">
                      <span className="flex min-w-0 flex-col">
                        <b className="font-semibold">{row.title}</b>
                        <small className="text-sm text-muted">{row.text}</small>
                      </span>
                      <Chip tone="danger">{s.shotUrgent}</Chip>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <figcaption className="px-2 text-sm text-muted">{s.shotCaption}</figcaption>
          </figure>
        </section>

        <section aria-labelledby="why-title" className="flex flex-col gap-8">
          <div className="flex max-w-3xl flex-col gap-3">
            <h2 id="why-title" className="text-[28px] leading-[34px] font-bold text-ink md:text-[36px] md:leading-[42px]">{s.whyTitle}</h2>
            <p className="text-lg text-muted">{s.whyLead}</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {points.map(({ icon: PointIcon, title, text }) => (
              <li key={title} className="card flex flex-col gap-3 p-6">
                <span className="bg-fade grid size-12 place-items-center rounded-full text-on-brand">
                  <PointIcon size={22} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <b className="text-lg font-semibold">{title}</b>
                <span className="text-muted">{text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" aria-labelledby="how-title" className="flex scroll-mt-6 flex-col gap-8">
          <div className="flex max-w-3xl flex-col gap-3">
            <h2 id="how-title" className="text-[28px] leading-[34px] font-bold text-ink md:text-[36px] md:leading-[42px]">{s.howTitle}</h2>
            <p className="text-lg text-muted">{s.howLead}</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {examples.map(({ icon: ExIcon, tag, title, text }) => (
              <li key={title} className="card flex flex-col gap-3 p-6">
                <span className="flex items-center gap-2.5 text-sm font-semibold text-brand-text">
                  <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand-deep">
                    <ExIcon size={20} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  {tag}
                </span>
                <h3 className="text-lg leading-6 font-semibold">{title}</h3>
                <p className="text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="parts" aria-labelledby="parts-title" className="flex scroll-mt-6 flex-col gap-8">
          <div className="flex max-w-3xl flex-col gap-3">
            <h2 id="parts-title" className="text-[28px] leading-[34px] font-bold text-ink md:text-[36px] md:leading-[42px]">{s.partsTitle}</h2>
            <p className="text-lg text-muted">{s.partsLead}</p>
          </div>
          {/* På mobilen bara namnen, två i bredd: annars blir listan flera skärmar lång. */}
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {parts.map((mod) => (
              <li key={mod.key} className="flex items-center gap-3 rounded-2xl bg-card p-3 sm:items-start sm:gap-3.5 sm:p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-deep"><Icon name={mod.menu.icon} /></span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <b className="text-sm font-semibold sm:text-base">{mod.menu.label[lang]}<span className="sr-only sm:hidden">: {mod.short[lang]}</span></b>
                  <small className="hidden text-sm text-muted sm:block">{mod.short[lang]}</small>
                </span>
              </li>
            ))}
          </ul>
          <div className="bg-soft-card flex flex-col gap-5 rounded-[32px] p-6 md:p-8">
            <div className="flex max-w-3xl flex-col gap-2">
              <h3 className="h2 text-brand-deep">{s.packsTitle}</h3>
              <p className="text-muted">{s.packsLead}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PACKS.map((pack) => (
                <li key={pack.key} className="flex flex-col gap-1 rounded-2xl bg-card p-4">
                  <b className="font-semibold">{pack.name[lang]}</b>
                  <small className="text-sm text-muted">{pack.short[lang]}</small>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="safe" aria-labelledby="safe-title" className="flex scroll-mt-6 flex-col gap-8">
          <div className="flex max-w-3xl flex-col gap-3">
            <h2 id="safe-title" className="text-[28px] leading-[34px] font-bold text-ink md:text-[36px] md:leading-[42px]">{s.safeTitle}</h2>
            <p className="text-lg text-muted">{s.safeLead}</p>
          </div>
          <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {safe.map(({ icon: SafeIcon, title, text }) => (
              <li key={title} className="flex gap-3.5">
                <span className="bg-fade grid size-11 shrink-0 place-items-center rounded-full text-on-brand">
                  <SafeIcon size={20} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <b className="font-semibold">{title}</b>
                  <span className="text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section id="demo" aria-labelledby="demo-title" className="glass grid scroll-mt-6 gap-6 rounded-[32px] p-6 md:grid-cols-2 md:gap-10 md:p-10">
          <div className="flex flex-col gap-3">
            <h2 id="demo-title" className="text-[28px] leading-[34px] font-bold text-ink md:text-[36px] md:leading-[42px]">{s.demoTitle}</h2>
            <p className="text-lg text-muted">{s.demoLead}</p>
            {notice && <p role="alert" className="font-semibold text-danger">{notice}</p>}
          </div>
          <DemoForm m={s} />
        </section>
      </main>

      <footer className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 pt-2 pb-10 text-sm">
        <p className="text-muted">{provider.name ? `${provider.name} · ` : ""}{s.footerLead}</p>
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/privacy" className="text-muted underline">{m.legal.privacy}</Link>
          <Link href="/terms" className="text-muted underline">{m.legal.terms}</Link>
        </p>
      </footer>
    </div>
  );
}
