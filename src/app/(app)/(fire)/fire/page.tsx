import type { Metadata } from "next";
import Link from "next/link";
import { Chip, type Tone } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isModuleOn } from "@/core/modules";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { fireContent } from "@/modules/fire/content-for";
import { messages } from "@/modules/fire/messages";
import { dueStatus, filled, SECTIONS, trainingDue, type Section } from "@/modules/fire/rules";
import { loadFire, warnDaysFor } from "@/modules/fire/store";
import { requireModule } from "@/modules/guard";
import { MODULES } from "@/modules/registry";
import { ResponsibilityForm, TextSectionForm, TrainingForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Brandskyddet: så har vi det (fem delar), kontrollen och utrymningsövningarna. */
export default async function FirePage() {
  const user = await requireModule("fire");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const today = todayIso(now);
  const { data, warnDays } = await withUnit(user.unitId, async () => ({ data: await loadFire(), warnDays: await warnDaysFor(user.unitId) }));
  const info = data.info;
  const done = filled(info);
  const admin = isAdmin(user.role);
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);

  /** Läget för ett datum som kommer: planerat, snart eller försenat. */
  const chipFor = (nextIso: string): { tone: Tone; label: string; late: boolean } => {
    const s = dueStatus(nextIso, today, warnDays);
    if (s.kind === "late") return { tone: "danger", label: m.statusLate, late: true };
    if (s.kind === "soon") return { tone: "brand", label: s.days === 0 ? m.statusToday : fmt(m.statusSoon, { n: s.days }), late: false };
    return { tone: "ok", label: m.statusOk, late: false };
  };

  const training = info?.trainingAt ? { at: toIso(info.trainingAt), next: trainingDue(toIso(info.trainingAt)) } : null;
  const trainingChip = training ? chipFor(training.next) : null;
  const lastDrill = data.drills[0];
  const drillChip = lastDrill ? chipFor(toIso(lastDrill.nextAt)) : null;
  const ownerLine = info?.owner === "own" ? m.ownerLineOwn : info?.owner === "landlord" ? m.ownerLineLandlord : info?.owner === "shared" ? m.ownerLineShared : null;

  const title: Record<Section, string> = { responsibility: m.secResponsibility, equipment: m.secEquipment, assembly: m.secAssembly, rules: m.secRules, training: m.secTraining };
  const short: Record<Section, string> = { responsibility: m.responsibilityShort, equipment: m.equipmentShort, assembly: m.assemblyShort, rules: m.rulesShort, training: m.trainingShort };

  /** Det som är sparat i en del, som text att läsa. */
  const body = (section: Section) => {
    if (!done[section] || !info) return <p className="text-muted">{m.none}</p>;
    if (section === "responsibility") {
      return (
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{ownerLine}</p>
          {info.ownerNote && <p className="whitespace-pre-line">{info.ownerNote}</p>}
          {info.landlord && <p className="text-sm text-muted">{fmt(m.landlordLine, { name: info.landlord })}</p>}
          {info.leadName && <p className="text-sm text-muted">{fmt(m.leadLine, { name: info.leadName })}</p>}
        </div>
      );
    }
    if (section === "training") {
      return (
        <div className="flex flex-col gap-1">
          <p>{fmt(trainingChip?.late ? m.trainingLineLate : m.trainingLine, { day: day(training!.at), next: day(training!.next) })}</p>
          {info.trainingNote && <p className="text-sm text-muted">{info.trainingNote}</p>}
        </div>
      );
    }
    return <p className="leading-relaxed whitespace-pre-line">{info[section]}</p>;
  };

  const form = (section: Section) => {
    if (section === "responsibility") return <ResponsibilityForm m={m} info={{ owner: info?.owner ?? "", ownerNote: info?.ownerNote ?? "", landlord: info?.landlord ?? "", leadName: info?.leadName ?? "" }} />;
    if (section === "training") return <TrainingForm m={m} trainingAt={training?.at ?? ""} trainingNote={info?.trainingNote ?? ""} today={today} />;
    if (section === "equipment") return <TextSectionForm m={m} section="equipment" label={m.equipment} help={m.equipmentHelp} value={info?.equipment ?? ""} rows={3} />;
    if (section === "assembly") return <TextSectionForm m={m} section="assembly" label={m.assembly} help={m.assemblyHelp} value={info?.assembly ?? ""} rows={1} />;
    // Reglerna börjar med förslaget, som företaget ändrar.
    return <TextSectionForm m={m} section="rules" label={m.rules} help={m.rulesHelp} value={info?.rules || fireContent(user.pack).rules[lang]} rows={8} />;
  };

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={fmt(m.summary, { n: SECTIONS.filter((s) => done[s]).length })}>
        <Link href="/fire/print" className="btn-on-fade">{m.print}</Link>
        {canWrite(user.role) && <Link href="/fire/drills" className="btn-light">{m.drillsOpen}</Link>}
      </Hero>

      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map((section) => {
          const chip = section === "training" && trainingChip ? trainingChip : { tone: (done[section] ? "ok" : "neutral") as Tone, label: done[section] ? m.statusOk : m.statusTodo };
          return (
            <section key={section} id={section} aria-labelledby={`fire-${section}-title`} className={`card flex min-w-0 scroll-mt-24 flex-col gap-3 p-6 ${section === "rules" ? "md:col-span-2" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 id={`fire-${section}-title`} className="h2">{title[section]}</h2>
                <Chip tone={chip.tone}>{chip.label}</Chip>
              </div>
              <p className="text-sm text-muted">{short[section]}</p>
              {body(section)}
              {admin && (
                <details className="rounded-2xl bg-surface-2 px-4">
                  <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{done[section] ? m.change : m.fillIn}</summary>
                  {form(section)}
                </details>
              )}
            </section>
          );
        })}

        <section aria-labelledby="fire-drills-title" className="card flex min-w-0 flex-col gap-3 p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id="fire-drills-title" className="h2">{m.drillsTitle}</h2>
            {drillChip && <Chip tone={drillChip.tone}>{drillChip.late ? m.statusLate : drillChip.tone === "ok" ? m.statusPlanned : drillChip.label}</Chip>}
          </div>
          <p className="text-sm text-muted">{m.drillsShort}</p>
          <p>{lastDrill ? fmt(drillChip?.late ? m.drillLastLate : m.drillLast, { day: day(toIso(lastDrill.heldAt)), next: day(toIso(lastDrill.nextAt)) }) : m.drillsNone}</p>
          <div className="mt-auto pt-1"><Link href="/fire/drills" className="btn-secondary">{m.drillsOpen}</Link></div>
        </section>

        {/* Kopplingen till Kontroller visas bara när den modulen är på. */}
        {isModuleOn(MODULES, user, "checks") && (
          <section aria-labelledby="fire-check-title" className="bg-soft-card flex min-w-0 flex-col gap-3 rounded-2xl p-6">
            <h2 id="fire-check-title" className="h2 text-brand-deep">{m.checkTitle}</h2>
            <p>{m.checkText}</p>
            <div className="mt-auto pt-1"><Link href="/checks" className="btn-secondary">{m.checkLink}</Link></div>
          </section>
        )}
      </div>
    </>
  );
}
