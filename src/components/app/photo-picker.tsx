"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { compressImage } from "./compress-image";

type Labels = { title: string; add: string; remove: string; max: string; errRead: string };

/**
 * Väljer upp till `max` bilder och förminskar dem direkt. På mobilen öppnas kameran. Den som använder
 * komponenten håller i bilderna (`photos`) och skickar dem själv.
 */
export function PhotoPicker({ photos, onChange, max, maxSide, labels }: { photos: Blob[]; onChange: (next: Blob[]) => void; max: number; maxSide: number; labels: Labels }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const urls = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy(true);
    const next = [...photos];
    for (const file of Array.from(files)) {
      if (next.length >= max) break;
      try {
        next.push(await compressImage(file, maxSide));
      } catch {
        setError(labels.errRead);
      }
    }
    setBusy(false);
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="label mb-0">{labels.title}</span>
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {urls.map((url, i) => (
            <li key={url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="size-24 rounded-2xl border border-line object-cover" />
              <button type="button" aria-label={`${labels.remove} ${i + 1}`} onClick={() => onChange(photos.filter((_, n) => n !== i))} className="absolute -top-2 -right-2 grid size-12 place-items-center">
                <span className="shadow-float grid size-8 place-items-center rounded-full bg-card text-ink"><X size={16} aria-hidden="true" /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {photos.length < max && (
        <label aria-busy={busy} className="btn-secondary cursor-pointer self-start">
          <Camera size={18} aria-hidden="true" /> {labels.add}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </label>
      )}
      <p className="text-[13px] text-muted">{labels.max}</p>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}
