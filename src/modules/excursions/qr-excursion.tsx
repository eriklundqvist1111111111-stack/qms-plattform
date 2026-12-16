"use client";

import { useEffect, useState } from "react";
import { formatStamp } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import type { PrivacyWords } from "@/packs/privacy-for";
import { DepartForm, type DepartResult, type SiteView } from "./depart-form";
import type { ExcursionsMessages } from "./messages";
import { ReturnForm } from "./return-form";
import type { CheckItem } from "./rules";

/** Mobilen minns namnet mellan gångerna, som på de andra sidorna utan inloggning. */
const NAME_KEY = "qms-reporter-name";
/** Utflykten som pågår, i mobilen som startade den: nyckeln som krävs för att räkna in barnen, och det som visas. */
type Ongoing = { key: string; site: string; children: number; adults: number; startedAt: string };

type Props = { m: ExcursionsMessages; lang: Lang; code: string; sites: SiteView[]; checks: CheckItem[]; privacy: PrivacyWords | null };

async function post(fields: Record<string, string>, form: FormData): Promise<{ status: number; body: Record<string, unknown> }> {
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await fetch("/api/excursions", { method: "POST", body: form });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

/**
 * Utflykten bakom platsens QR-kod, utan inloggning. Sidan visar aldrig vilka utflykter som pågår: det vet
 * bara mobilen som startade en, och den har nyckeln som krävs för att räkna in barnen. Någon som är
 * inloggad kan alltid avsluta utflykten i appen.
 */
export function QrExcursion({ m, lang, code, sites, checks, privacy }: Props) {
  const store = `qms-excursion-${code}`;
  const [ready, setReady] = useState(false);
  const [ongoing, setOngoing] = useState<Ongoing | null>(null);
  const [name, setName] = useState("");
  const [thanks, setThanks] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(store) ?? "null") as Ongoing | null;
      if (saved && typeof saved.key === "string") setOngoing(saved);
      setName(localStorage.getItem(NAME_KEY) ?? "");
    } catch {
      // Går det inte att läsa i mobilen (t.ex. privat läge) börjar sidan från början.
    }
    setReady(true);
  }, [store]);

  function clear() {
    try {
      localStorage.removeItem(store);
    } catch {
      // Inget att ta bort.
    }
    setOngoing(null);
  }

  async function startIt(form: FormData): Promise<DepartResult> {
    const key = crypto.randomUUID();
    const leader = String(form.get("name") ?? "").trim();
    const { status, body } = await post({ op: "start", code, key }, form);
    if (status !== 200 || typeof body.startedAt !== "string") return { error: typeof body.error === "string" ? body.error : m.errSave };
    const started: Ongoing = { key, site: String(body.site ?? ""), children: Number(body.children), adults: Number(body.adults), startedAt: body.startedAt };
    try {
      localStorage.setItem(store, JSON.stringify(started));
      localStorage.setItem(NAME_KEY, leader);
    } catch {
      // Utan minne i mobilen går utflykten ändå att avsluta, så länge sidan är öppen.
    }
    setName(leader);
    setOngoing(started);
    return { id: null, site: started.site, children: started.children, adults: started.adults, startedAt: started.startedAt };
  }

  async function comeBack(form: FormData): Promise<string | null> {
    if (!ongoing) return m.errNotFound;
    const { status, body } = await post({ op: "return", code, key: ongoing.key, name }, form);
    if (status === 200) return null;
    if (body.gone === true) {
      clear();
      setGone(true);
      return null;
    }
    return typeof body.error === "string" ? body.error : m.errSave;
  }

  if (!ready) return null;

  if (gone || thanks) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className={`rounded-2xl p-5 text-xl font-semibold ${gone ? "bg-info-bg text-info" : "bg-ok-bg text-ok"}`}>{gone ? m.errNotFound : thanks}</p>
        <button type="button" className="btn-secondary self-start" onClick={() => { setGone(false); setThanks(null); }}>{m.qrAnother}</button>
      </div>
    );
  }

  if (ongoing) {
    return (
      <div className="flex flex-col gap-5">
        <div role="status" className="flex flex-col gap-1 rounded-2xl bg-info-bg p-5 text-info">
          <p className="text-xl font-semibold">{fmt(m.qrOngoing, { site: ongoing.site })}</p>
          <p>{fmt(m.ongoingLine, { children: ongoing.children, adults: ongoing.adults, time: formatStamp(new Date(ongoing.startedAt)).slice(11) })}</p>
          <p className="text-sm">{m.qrKeep}</p>
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="h2">{m.returnTitle}</h2>
          <p className="text-muted">{m.returnLead}</p>
        </div>
        <ReturnForm
          m={m} group={ongoing.children} privacy={privacy} send={comeBack}
          onDone={(returned) => {
            const all = returned === ongoing.children;
            clear();
            setThanks(all ? m.qrDone : m.qrDoneDiff);
          }}
        />
      </div>
    );
  }

  return (
    <DepartForm
      m={m} lang={lang} sites={sites} checks={checks} qr={{ name }} send={startIt}
      // Utflykten som pågår sätts när servern har svarat (startIt): då finns nyckeln sparad i mobilen.
      onStarted={() => undefined}
    />
  );
}
