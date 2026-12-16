"use client";

import { useEffect, useState } from "react";
import { PhotoPicker } from "@/components/app/photo-picker";
import { NameGuard } from "@/components/name-guard";
import { fmt } from "@/core/i18n";
import { findNames } from "@/core/name-guard";
import type { ReportMessages } from "@/modules/reports/messages";
import { enqueue, flush, queued, send } from "@/modules/reports/offline-queue";
import { MAX_PHOTOS, PHOTO_MAX_SIDE } from "@/modules/reports/rules";
import { OTHER, SortPicker, type SortView } from "@/modules/reports/sort-picker";
import type { PrivacyWords } from "@/packs/privacy-for";

const NAME_KEY = "qms-reporter-name";

/**
 * Rapporten via QR-kod: en mening, bilder om man vill, och skicka. Inget konto och ingen inloggning.
 * Saknas täckning sparas rapporten i mobilen och skickas när nätet är tillbaka. `privacy` är paketets regler
 * om personuppgifter: en rad vid texten, och i en förskola en varning när något ser ut som ett barns namn.
 */
export function ReportForm({ m, code, privacy, sorts = [] }: { m: ReportMessages; code: string; privacy: PrivacyWords | null; sorts?: SortView[] }) {
  const [text, setText] = useState("");
  // Paketets sort, "other" för något annat, eller tomt när inget är valt än.
  const [sort, setSort] = useState("");
  const noPhotos = sorts.find((s) => s.key === sort)?.photos === false;
  const [name, setName] = useState("");
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Vad som hände med det senaste: skickat (med nummer) eller sparat i mobilen.
  const [sent, setSent] = useState<{ number: number } | "saved" | null>(null);
  const [waiting, setWaiting] = useState(0);
  // Ett id per rapport: skickas samma rapport två gånger blir det ändå bara ett ärende.
  const [clientId, setClientId] = useState("");
  // Texten som personen redan har fått frågan om: namnet som står kvar får stå (en vuxen), och frågan ställs en gång.
  const [asked, setAsked] = useState("");

  // Skicka det som ligger i kön när sidan öppnas, när nätet kommer tillbaka och var 30:e sekund.
  useEffect(() => {
    setClientId(crypto.randomUUID());
    // Namnet finns kvar till nästa gång, i den här mobilen.
    setName(localStorage.getItem(NAME_KEY) ?? "");
    const tryFlush = async () => {
      await flush().catch(() => 0);
      setWaiting((await queued().catch(() => [])).length);
    };
    void tryFlush();
    window.addEventListener("online", tryFlush);
    const timer = setInterval(tryFlush, 30_000);
    return () => {
      window.removeEventListener("online", tryFlush);
      clearInterval(timer);
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sorts.length > 0 && !sort) return setError(m.errSort);
    if (text.trim().length < 3) return setError(m.errText);
    if (privacy?.names && asked !== text && findNames(text, [name]).length > 0) {
      setAsked(text);
      return setError(privacy.names.again);
    }
    setError(null);
    setSending(true);
    const report = { clientId, code, fields: { text, reporterName: name, sort: sort === OTHER ? "" : sort, website: String(new FormData(e.currentTarget).get("website") ?? "") }, photos: noPhotos ? [] : photos };
    const result = await send(report);
    if (result.ok) {
      setSent({ number: result.number });
    } else if (result.offline) {
      // Går det inte att spara i mobilen heller (t.ex. privat läge) får personen försöka igen.
      const saved = await enqueue({ ...report, queuedAt: Date.now() }).then(() => true, () => false);
      if (saved) {
        setSent("saved");
        setWaiting((await queued().catch(() => [])).length);
      } else setError(m.errSend);
    } else setError(result.error ?? m.errSend);
    if (result.ok || result.offline) localStorage.setItem(NAME_KEY, name.trim());
    setSending(false);
  }

  const waitingLine = waiting > 0 && <p role="note" className="rounded-2xl bg-info-bg px-4 py-3 text-sm font-semibold text-info">{waiting === 1 ? m.waitingOne : fmt(m.waitingMany, { n: waiting })}</p>;

  if (sent !== null) {
    return (
      <div className="flex flex-col gap-4">
        {sent === "saved" ? (
          <div role="status" className="flex flex-col gap-1 rounded-2xl bg-info-bg p-5 text-info">
            <p className="text-xl font-semibold">{m.savedOffline}</p>
            <p>{m.savedOfflineHelp}</p>
          </div>
        ) : (
          <div role="status" className="flex flex-col gap-1 rounded-2xl bg-ok-bg p-5 text-ok">
            <p className="text-xl font-semibold">{m.thanks}</p>
            {sent.number > 0 && <p>{fmt(m.thanksNo, { n: sent.number })}</p>}
          </div>
        )}
        {sent !== "saved" && waitingLine}
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setText("");
            setSort("");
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
      {waitingLine}
      {sorts.length > 0 && <SortPicker label={m.sortLabel} other={m.sortOther} sorts={sorts} value={sort} onChange={setSort} />}
      <div>
        <label htmlFor="rep-text" className="label">{m.text}</label>
        <textarea id="rep-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={4} autoFocus={sorts.length === 0} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{[m.textHelp, privacy?.note].filter(Boolean).join(" ")}</p>
        {privacy?.names && <NameGuard text={text} onReplace={setText} ignore={[name]} words={privacy.names} />}
      </div>
      {!noPhotos && <PhotoPicker photos={photos} onChange={setPhotos} max={MAX_PHOTOS} maxSide={PHOTO_MAX_SIDE} labels={{ title: m.photos, add: m.photoAdd, remove: m.photoRemove, max: fmt(m.photoMax, { n: MAX_PHOTOS }), errRead: m.errPhoto }} />}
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
