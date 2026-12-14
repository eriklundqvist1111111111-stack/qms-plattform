"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { Messages } from "@/core/i18n";
import { LOGO_MAX_BYTES, LOGO_MAX_SIDE, LOGO_TYPES } from "@/core/logo";
import { deleteLogo, uploadLogo } from "./actions";

type S = Messages["settings"];

/** Förminskar bilden så att den längsta sidan blir högst LOGO_MAX_SIDE. PNG och WebP blir PNG (genomskinlighet), JPG förblir JPG. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), type, 0.9));
}

/** Logotypen under Utseende: ladda upp en bild (som förminskas här i webbläsaren) eller ta bort den. */
export function LogoForm({ s, logo, company }: { s: S; logo: string | null; company: string }) {
  const [state, action, pending] = useActionState(uploadLogo, {});
  const [error, setError] = useState<string | null>(null);
  const [working, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok]);
  const busy = pending || working;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = new FormData(e.currentTarget).get("file");
    setError(null);
    if (!(file instanceof File) || file.size === 0) return setError(s.errLogoMissing);
    if (!(LOGO_TYPES as readonly string[]).includes(file.type)) return setError(s.errLogoType);
    start(async () => {
      let small: Blob;
      try {
        small = await shrink(file);
      } catch {
        return setError(s.errLogoRead);
      }
      if (small.size > LOGO_MAX_BYTES) return setError(s.errLogoSize);
      const form = new FormData();
      form.set("logo", new File([small], "logo", { type: small.type }));
      // Efter väntan på förminskningen behövs en ny övergång, annars vet React inte att sparandet pågår.
      startTransition(() => action(form));
    });
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <div className="flex flex-col gap-1">
        <h3 className="text-[17px] leading-6 font-semibold">{s.logoTitle}</h3>
        <p className="max-w-[62ch] text-sm leading-5 text-muted">{s.logoHelp}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={`${s.logoCurrent}: ${company}`} width={64} height={64} className="size-16 shrink-0 rounded-2xl border border-line bg-card object-contain p-1.5" />
        ) : (
          <p className="text-sm text-muted">{s.logoNone}</p>
        )}
        {logo && (
          <button type="button" disabled={busy} onClick={() => start(() => deleteLogo())} className="min-h-12 text-sm font-semibold text-danger underline">{s.logoRemove}</button>
        )}
      </div>
      <form ref={ref} onSubmit={submit} aria-busy={busy} className="flex flex-col gap-3">
        <div className="sm:max-w-md">
          <label htmlFor="logo-file" className="label">{s.logoFile}</label>
          <input id="logo-file" name="file" type="file" required accept={LOGO_TYPES.join(",")} className="field h-auto py-2.5 file:mr-3 file:rounded-xl file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:font-semibold file:text-brand-deep" />
        </div>
        {(error || state.error) && <p role="alert" className="font-semibold text-danger">{error ?? state.error}</p>}
        {state.ok && !busy && !error && <p role="status" className="font-semibold text-ok">{s.saved}</p>}
        <button type="submit" disabled={busy} className="btn-secondary self-start">{s.logoUpload}</button>
      </form>
    </div>
  );
}
