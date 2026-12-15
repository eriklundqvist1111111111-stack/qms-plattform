"use client";

import { useState, useTransition, type FormEvent } from "react";
import { fmt, type Lang } from "@/core/i18n";
import type { ExcursionsMessages } from "./messages";
import { perAdult, type CheckItem } from "./rules";

/** Ett utflyktsmål som det visas före avfärd: riskerna med sina förslag, och hur förskolan gör. */
export type SiteView = { id: string; name: string; hazards: { label: string; tip: string }[]; measures: string };
export type DepartResult = { error: string } | { id: string | null; site: string; children: number; adults: number; startedAt: string };

const OTHER = "other";

type Props = {
  m: ExcursionsMessages;
  lang: Lang;
  sites: SiteView[];
  /** Kontrollen före avfärd. Punkterna kommer från servern: formuläret skickar bara vilka som är bockade. */
  checks: CheckItem[];
  send: (form: FormData) => Promise<DepartResult>;
  onStarted: (r: Exclude<DepartResult, { error: string }>) => void;
  /** Bakom platsens QR-kod frågas namnet. `name` är det mobilen minns. */
  qr?: { name: string };
};

/**
 * Före avfärd: vart gruppen ska, hur många barn och vuxna, och kontrollen som ska vara bockad. Används i
 * appen och bakom platsens QR-kod.
 */
export function DepartForm({ m, lang, sites, checks, send, onStarted, qr }: Props) {
  const [siteId, setSiteId] = useState(sites.length ? "" : OTHER);
  const [children, setChildren] = useState("");
  const [adults, setAdults] = useState("");
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const site = sites.find((s) => s.id === siteId);
  const kids = Number(children);
  const grown = Number(adults);
  const whole = (n: number) => Number.isInteger(n) && n >= 1;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const other = String(form.get("siteName") ?? "").trim();
    if (!siteId || (siteId === OTHER && other.length < 2)) return setError(m.errSite);
    if (!whole(kids)) return setError(m.errChildren);
    if (!whole(grown)) return setError(m.errAdults);
    if (done.length < checks.length) return setError(m.errChecks);
    if (qr && String(form.get("name") ?? "").trim().length < 2) return setError(m.errLeader);
    setError(null);
    start(async () => {
      try {
        const res = await send(form);
        if ("error" in res) setError(res.error);
        else onStarted(res);
      } catch {
        setError(m.errOffline);
      }
    });
  }

  const tick = (key: string, on: boolean) => setDone((d) => (on ? [...d.filter((k) => k !== key), key] : d.filter((k) => k !== key)));

  return (
    <form onSubmit={submit} aria-busy={pending} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {sites.length > 0 && (
          <div>
            <label htmlFor="ex-site" className="label">{m.site}</label>
            <select id="ex-site" value={siteId} onChange={(e) => setSiteId(e.target.value)} className="field">
              <option value="">{m.siteChoose}</option>
              {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value={OTHER}>{m.siteOther}</option>
            </select>
            {site && <input type="hidden" name="siteId" value={site.id} />}
          </div>
        )}
        {siteId === OTHER && (
          <div>
            <label htmlFor="ex-site-name" className="label">{sites.length ? m.siteOtherName : m.site}</label>
            <input id="ex-site-name" name="siteName" maxLength={100} className="field" />
          </div>
        )}
        {site && (site.hazards.length > 0 || site.measures) && (
          <div role="note" className="flex flex-col gap-3 rounded-2xl bg-info-bg p-4 text-info">
            {site.hazards.length > 0 && (
              <div>
                <p className="font-semibold">{m.siteRisksHere}</p>
                <ul className="flex list-disc flex-col gap-1 pt-1 pl-5 text-sm">
                  {site.hazards.map((h) => <li key={h.label}><span className="font-semibold">{h.label}.</span> {h.tip}</li>)}
                </ul>
              </div>
            )}
            {site.measures && (
              <div>
                <p className="font-semibold">{m.siteHere}</p>
                <p className="pt-1 text-sm leading-relaxed whitespace-pre-line">{site.measures}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ex-children" className="label">{m.children}</label>
            <input id="ex-children" name="children" value={children} onChange={(e) => setChildren(e.target.value)} inputMode="numeric" maxLength={3} autoComplete="off" className="field" />
          </div>
          <div>
            <label htmlFor="ex-adults" className="label">{m.adults}</label>
            <input id="ex-adults" name="adults" value={adults} onChange={(e) => setAdults(e.target.value)} inputMode="numeric" maxLength={2} autoComplete="off" className="field" />
          </div>
        </div>
        {whole(kids) && whole(grown) && <p className="pt-1.5 text-sm text-muted">{fmt(m.ratio, { n: perAdult(kids, grown, lang) })}</p>}
      </div>

      <div className="card flex flex-col p-4">
        {/* Kortet ligger utanför fältgruppen: annars hamnar rubriken mitt på kortets kant. */}
        <fieldset className="flex flex-col">
          <legend className="pb-1 font-semibold">{m.checksTitle}</legend>
          {checks.map((c) => (
            <label key={c.key} className="flex min-h-12 cursor-pointer items-center gap-3 py-1">
              <input type="checkbox" name="checks" value={c.key} checked={done.includes(c.key)} onChange={(e) => tick(c.key, e.target.checked)} className="size-5 shrink-0 accent-brand" />
              <span>{c.label}</span>
            </label>
          ))}
        </fieldset>
        <p aria-live="polite" className="pt-1 text-sm text-muted">{fmt(m.checkCount, { done: done.length, n: checks.length })}</p>
      </div>

      {qr && (
        <div>
          <label htmlFor="ex-name" className="label">{m.leaderName}</label>
          <input id="ex-name" name="name" defaultValue={qr.name} maxLength={100} autoComplete="name" className="field" aria-describedby="ex-name-help" />
          <p id="ex-name-help" className="pt-1.5 text-[13px] text-muted">{m.leaderHelp}</p>
        </div>
      )}
      {/* Fältet syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas. */}
      {qr && (
        <div aria-hidden="true" className="hidden">
          <label htmlFor="ex-website">Website</label>
          <input id="ex-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
      )}
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? m.saving : m.go}</button>
    </form>
  );
}
