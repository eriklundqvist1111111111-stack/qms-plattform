"use client";

import { upload } from "@vercel/blob/client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fileProblem, safeFileName } from "@/core/file-rules";
import { fmt } from "@/core/i18n";
import type { DocMessages } from "@/modules/documents/messages";
import { acknowledgeDocument, addPaperAck, attachUploaded, mustRead, removePaperAck, removeUploaded, setFileUpload, type FormState } from "./actions";

type Props = {
  m: DocMessages;
  versionId: string;
  version: string;
  /** Början på filens plats i lagringen: enheten och versionen. Servern kontrollerar den. */
  prefix: string;
  /** "blob" i drift: webbläsaren laddar upp direkt till fillagringen. "local" lokalt och i testerna. */
  store: "blob" | "local";
};

/** Laddar upp en fil till en version av ett dokument, och kopplar den till versionen när den är uppe. */
export function FileUpload({ m, versionId, version, prefix, store }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const busy = pending || percent !== null;

  async function send() {
    const file = input.current?.files?.[0];
    if (!file) return setError(m.fileChoose);
    const name = safeFileName(file.name);
    const problem = fileProblem(name, file.size);
    if (problem) return setError(problem === "type" ? m.errUploadType : problem === "size" ? m.errUploadSize : m.errFileEmpty);
    setError(null);
    setPercent(0);
    // En slumpad del i platsen, så att den inte går att gissa.
    const random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    const pathname = `${prefix}${random}/${name}`;
    try {
      if (store === "blob") {
        await upload(pathname, file, { access: "private", handleUploadUrl: "/api/documents/upload", clientPayload: versionId, multipart: file.size > 8 * 1024 * 1024, onUploadProgress: (p) => setPercent(Math.round(p.percentage)) });
      } else {
        const form = new FormData();
        form.set("versionId", versionId);
        form.set("pathname", pathname);
        form.set("file", file);
        if (!(await fetch("/api/documents/upload-local", { method: "POST", body: form })).ok) throw new Error("upload");
      }
    } catch {
      setPercent(null);
      return setError(m.errFileUpload);
    }
    start(async () => {
      const err = await attachUploaded(versionId, pathname, name).catch(() => m.errFileUpload);
      setPercent(null);
      setError(err);
    });
  }

  return (
    <div aria-busy={busy} className="flex flex-col gap-3">
      <div>
        <label htmlFor="doc-file" className="label">{m.fileChoose}</label>
        <input ref={input} id="doc-file" type="file" disabled={busy} aria-describedby="doc-file-help" accept=".pdf,.docx,.xlsx,.pptx,.odt,.txt,.png,.jpg,.jpeg" className="field py-2.5 file:mr-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-4 file:py-1.5 file:font-semibold file:text-brand-deep" />
        <p id="doc-file-help" className="pt-1.5 text-[13px] text-muted">{fmt(m.fileHelp, { v: version })}</p>
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="button" disabled={busy} onClick={send} className="btn-primary self-start">{percent !== null ? fmt(m.fileUploading, { n: percent }) : m.fileUpload}</button>
    </div>
  );
}

/** Tar bort filen från en version, efter en fråga. */
export function RemoveFile({ m, id }: { m: DocMessages; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} className="btn-text text-sm" onClick={() => { if (window.confirm(m.fileConfirmRemove)) start(() => removeUploaded(id)); }}>
      {m.fileRemove}
    </button>
  );
}

/** Slår på eller av uppladdning av filer för företaget. */
export function UploadSwitch({ m, on }: { m: DocMessages; on: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await setFileUpload(!on)))} className={`${on ? "btn-secondary" : "btn-primary"} self-start`}>
        {on ? m.uploadTurnOff : m.uploadTurnOn}
      </button>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** Slår på eller av att personalen ska kvittera dokumentet. */
export function MustReadSwitch({ m, id, on }: { m: DocMessages; id: string; on: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => mustRead(id, !on))} className={on ? "btn-text self-start text-sm" : "btn-secondary self-start"}>
      {on ? m.ackTurnOff : m.ackTurnOn}
    </button>
  );
}

/** Den inloggade kvitterar att hen har läst den gällande versionen. */
export function AckButton({ m, id, version }: { m: DocMessages; id: string; version: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await acknowledgeDocument(id)))} className="btn-primary self-start">{fmt(m.ackMine, { v: version })}</button>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** Skriver in en kvittens för någon utan inloggning. */
export function PaperAckForm({ m, id }: { m: DocMessages; id: string }) {
  const [state, action, pending] = useActionState(addPaperAck.bind(null, id), { error: null } as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-md flex-col gap-3 pb-4">
      <div>
        <label htmlFor="ack-name" className="label">{m.ackAddName}</label>
        <input id="ack-name" name="name" required minLength={2} maxLength={100} autoComplete="off" className="field" aria-describedby="ack-name-help" />
        <p id="ack-name-help" className="pt-1.5 text-[13px] text-muted">{m.ackAddHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.ackAdd}</button>
    </form>
  );
}

/** Tar bort en inskriven kvittens, efter en fråga. */
export function RemoveAck({ m, id, name }: { m: DocMessages; id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-text text-sm" onClick={() => { if (window.confirm(m.ackConfirmRemove)) start(() => removePaperAck(id)); }}>
      {fmt(m.ackRemove, { name })}
    </button>
  );
}
