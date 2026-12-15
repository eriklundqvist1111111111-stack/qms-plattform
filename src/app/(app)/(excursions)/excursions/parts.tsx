"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { NameGuard } from "@/components/name-guard";
import { fmt, type Lang } from "@/core/i18n";
import { DepartForm, type SiteView } from "@/modules/excursions/depart-form";
import type { ExcursionsMessages } from "@/modules/excursions/messages";
import { ReturnForm } from "@/modules/excursions/return-form";
import type { CheckItem } from "@/modules/excursions/rules";
import type { PrivacyWords } from "@/packs/privacy-for";
import { comeBack, deleteExcursion, deleteSite, depart, saveChecks, saveSiteForm, type FormState } from "./actions";

const START: FormState = { error: null };
type M = ExcursionsMessages;

/** Före avfärd, i appen: när utflykten är sparad öppnas den, med räkningen vid hemkomst. */
export function AppDepart({ m, lang, sites, checks }: { m: M; lang: Lang; sites: SiteView[]; checks: CheckItem[] }) {
  const router = useRouter();
  return <DepartForm m={m} lang={lang} sites={sites} checks={checks} send={depart} onStarted={(r) => router.push(r.id ? `/excursions/${r.id}` : "/excursions")} />;
}

/** Vid hemkomst, i appen. Sidan läses om när det är sparat, och visar då hur det gick. */
export function AppReturn({ m, id, group, privacy }: { m: M; id: string; group: number; privacy: PrivacyWords | null }) {
  return <ReturnForm m={m} group={group} privacy={privacy} send={comeBack.bind(null, id)} />;
}

/** Tar bort en utflykt som lagts in fel, efter en fråga. */
export function RemoveExcursion({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-secondary self-start" onClick={() => { if (window.confirm(m.confirmRemove)) start(() => deleteExcursion(id)); }}>
      {m.remove}
    </button>
  );
}

export function RemoveSite({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-secondary self-start" onClick={() => { if (window.confirm(m.confirmSiteRemove)) start(() => deleteSite(id)); }}>
      {m.siteRemove}
    </button>
  );
}

type SiteProps = {
  m: M;
  /** Målet som ändras, eller null för ett nytt. */
  site: { id: string; name: string; hazards: string[]; measures: string } | null;
  hazards: { key: string; label: string; tip: string }[];
  privacy: PrivacyWords | null;
};

/** Ett utflyktsmål: namnet, riskerna där (med förslag) och hur förskolan gör. */
export function SiteForm({ m, site, hazards, privacy }: SiteProps) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveSiteForm.bind(null, site?.id ?? null), START);
  const [picked, setPicked] = useState<string[]>(site?.hazards ?? []);
  const [measures, setMeasures] = useState(site?.measures ?? "");
  // När målet är sparat: tillbaka till listan.
  useEffect(() => {
    if (state.done) router.push("/excursions");
  }, [state.done, router]);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="site-name" className="label">{m.siteName}</label>
        <input id="site-name" name="name" defaultValue={site?.name ?? ""} maxLength={100} className="field" aria-describedby="site-name-help" />
        <p id="site-name-help" className="pt-1.5 text-[13px] text-muted">{m.siteNameHelp}</p>
      </div>
      <div className="card flex flex-col p-4">
        {/* Kortet ligger utanför fältgruppen: annars hamnar rubriken mitt på kortets kant. */}
        <fieldset className="flex flex-col gap-1">
          <legend className="pb-1 font-semibold">{m.hazards}</legend>
          {hazards.map((h) => {
            const on = picked.includes(h.key);
            return (
              <div key={h.key} className="flex flex-col">
                <label className="flex min-h-12 cursor-pointer items-center gap-3">
                  <input type="checkbox" name="hazards" value={h.key} checked={on} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, h.key] : p.filter((k) => k !== h.key)))} className="size-5 shrink-0 accent-brand" />
                  <span>{h.label}</span>
                </label>
                {on && <p className="pb-2 pl-8 text-sm text-muted">{fmt(m.tip, { tip: h.tip })}</p>}
              </div>
            );
          })}
        </fieldset>
      </div>
      <div>
        <label htmlFor="site-measures" className="label">{m.measures}</label>
        <textarea id="site-measures" name="measures" value={measures} onChange={(e) => setMeasures(e.target.value)} rows={6} maxLength={4000} className="field leading-relaxed" aria-describedby="site-measures-help" />
        <p id="site-measures-help" className="pt-1.5 text-[13px] text-muted">{[m.measuresHelp, privacy?.note].filter(Boolean).join(" ")}</p>
        {privacy?.names && <NameGuard text={measures} onReplace={setMeasures} words={privacy.names} />}
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? m.saving : m.siteSave}</button>
    </form>
  );
}

/** Förskolans egna punkter i kontrollen före avfärd, en per rad. */
export function OwnChecksForm({ m, own }: { m: M; own: string[] }) {
  const [state, action, pending] = useActionState(saveChecks, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div>
        <label htmlFor="own-checks" className="label">{m.ownLabel}</label>
        <textarea id="own-checks" name="checks" defaultValue={own.join("\n")} rows={4} maxLength={4000} className="field leading-relaxed" aria-describedby="own-checks-help" />
        <p id="own-checks-help" className="pt-1.5 text-[13px] text-muted">{m.ownHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending ? <p role="status" className="font-semibold text-ok">{m.saved}</p> : null}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{pending ? m.saving : m.ownSave}</button>
    </form>
  );
}
