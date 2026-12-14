"use client";

import { useEffect, useState } from "react";
import { PhotoPicker } from "@/components/app/photo-picker";
import { fmt } from "@/core/i18n";
import type { ReportMessages } from "@/modules/reports/messages";
import { MAX_PHOTOS, PHOTO_MAX_SIDE } from "@/modules/reports/rules";

const NAME_KEY = "qms-reporter-name";

/** Rapporten via QR-kod: en mening, bilder om man vill, och skicka. Inget konto och ingen inloggning. */
export function ReportForm({ m, code }: { m: ReportMessages; code: string }) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  // Ett id per rapport: skickas samma rapport två gånger blir det ändå bara ett ärende.
  const [clientId, setClientId] = useState("");
  useEffect(() => {
    setClientId(crypto.randomUUID());
    // Namnet finns kvar till nästa gång, i den här mobilen.
    setName(localStorage.getItem(NAME_KEY) ?? "");
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (text.trim().length < 3) return setError(m.errText);
    setError(null);
    setSending(true);
    const form = new FormData();
    form.set("code", code);
    form.set("text", text);
    form.set("reporterName", name);
    form.set("clientId", clientId);
    form.set("website", String(new FormData(e.currentTarget).get("website") ?? ""));
    photos.forEach((p, i) => form.append("photo", p, `bild-${i + 1}.jpg`));
    try {
      const res = await fetch("/api/report", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { number?: number; error?: string };
      if (!res.ok) return setError(body.error ?? m.errSend);
      localStorage.setItem(NAME_KEY, name.trim());
      setSent(body.number ?? 0);
    } catch {
      setError(m.errSend);
    } finally {
      setSending(false);
    }
  }

  if (sent !== null) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className="flex flex-col gap-1 rounded-2xl bg-ok-bg p-5 text-ok">
          <p className="text-xl font-semibold">{m.thanks}</p>
          {sent > 0 && <p>{fmt(m.thanksNo, { n: sent })}</p>}
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setText("");
            setPhotos([]);
            setClientId(crypto.randomUUID());
            setSent(null);
          }}
        >
          {m.another}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} aria-busy={sending} noValidate className="flex flex-col gap-4">
      <div>
        <label htmlFor="rep-text" className="label">{m.text}</label>
        <textarea id="rep-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={4} autoFocus className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.textHelp}</p>
      </div>
      <PhotoPicker photos={photos} onChange={setPhotos} max={MAX_PHOTOS} maxSide={PHOTO_MAX_SIDE} labels={{ title: m.photos, add: m.photoAdd, remove: m.photoRemove, max: fmt(m.photoMax, { n: MAX_PHOTOS }), errRead: m.errPhoto }} />
      <div>
        <label htmlFor="rep-name" className="label">{m.reporterName}</label>
        <input id="rep-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.reporterHelp}</p>
      </div>
      {/* Syns inte för människor: en robot som fyller i fältet sorteras bort. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="rep-website">Website</label>
        <input id="rep-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={sending || !clientId} className="btn-primary">{sending ? m.sending : m.send}</button>
    </form>
  );
}
