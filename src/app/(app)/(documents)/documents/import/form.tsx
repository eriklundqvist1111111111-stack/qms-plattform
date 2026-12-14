"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { fmt } from "@/core/i18n";
import { IMPORT_MAX_BYTES } from "@/modules/documents/import";
import type { DocMessages } from "@/modules/documents/messages";
import { previewImport, runImport, type ImportState, type Preview } from "./actions";

/** Högst så här många namn skrivs ut i en rad. Resten räknas. */
const SHOWN = 8;

function names(list: string[], m: DocMessages): string {
  return list.length <= SHOWN ? list.join(", ") : `${list.slice(0, SHOWN).join(", ")} ${fmt(m.previewMore, { n: list.length - SHOWN })}`;
}

/** Två steg: välj en fil och se vad som kommer in, och läs sedan in. Inget sparas förrän i det andra steget. */
export function ImportForm({ m }: { m: DocMessages }) {
  const [state, action, pending] = useActionState(previewImport, {});
  const [tooBig, setTooBig] = useState(false);
  const [result, setResult] = useState<ImportState>({});
  const [saving, start] = useTransition();
  const preview: Preview | undefined = state.preview;

  if (result.imported !== undefined) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="status" className="rounded-2xl bg-ok-bg p-4 font-semibold text-ok">
          {result.skipped ? fmt(m.importDoneSkipped, { n: result.imported, skipped: result.skipped }) : fmt(m.importDone, { n: result.imported })}
        </p>
        <Link href="/documents" className="btn-primary">{m.toRegister}</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        action={action}
        aria-busy={pending}
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          // En för stor fil stoppas här, innan den skickas.
          const file = new FormData(e.currentTarget).get("file");
          const big = file instanceof File && file.size > IMPORT_MAX_BYTES;
          setTooBig(big);
          setResult({});
          if (big) e.preventDefault();
        }}
      >
        <div>
          <label htmlFor="import-file" className="label">{m.importFile}</label>
          <input id="import-file" name="file" type="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="field h-auto py-2.5 file:mr-3 file:rounded-xl file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:font-semibold file:text-brand-deep" />
        </div>
        {(tooBig || state.error) && <p role="alert" className="font-semibold text-danger">{tooBig ? m.errFileSize : state.error}</p>}
        <button type="submit" disabled={pending} className={`${preview ? "btn-secondary" : "btn-primary"} self-start`}>{m.importPreview}</button>
      </form>

      {preview && !state.error && !tooBig && (
        <section aria-labelledby="preview-title" className="flex flex-col gap-3 border-t border-line pt-5">
          <h2 id="preview-title" className="h2">{m.previewTitle}</h2>
          <p className="text-lg font-semibold">{preview.rows.length ? fmt(m.previewOk, { n: preview.rows.length }) : m.previewNone}</p>
          <ul className="flex flex-col gap-1.5 text-sm">
            {preview.newAreas.length > 0 && <li>{fmt(m.previewNewAreas, { names: names(preview.newAreas, m) })}</li>}
            {preview.newTypes.length > 0 && <li>{fmt(m.previewNewTypes, { names: names(preview.newTypes, m) })}</li>}
            {preview.noOwner.length > 0 && <li>{fmt(m.previewNoOwner, { n: preview.noOwner.length, names: names(preview.noOwner, m) })}</li>}
            {preview.skipped.length > 0 && <li>{fmt(m.previewSkipped, { n: preview.skipped.length, names: names(preview.skipped, m) })}</li>}
            {preview.unknown.length > 0 && <li className="text-muted">{fmt(m.previewUnknown, { names: names(preview.unknown, m) })}</li>}
          </ul>
          {preview.errors.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl bg-danger-bg p-4">
              <p className="font-semibold text-danger">{preview.errors.length === 1 ? m.previewErrorsOne : fmt(m.previewErrors, { n: preview.errors.length })}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {preview.errors.slice(0, 50).map((e) => (
                  <li key={e.line}><b className="font-semibold">{fmt(m.previewLine, { n: e.line })}</b> ({e.label}): {e.text}</li>
                ))}
                {preview.errors.length > 50 && <li>{fmt(m.previewMore, { n: preview.errors.length - 50 })}</li>}
              </ul>
            </div>
          )}
          {preview.rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm leading-5">
                <thead>
                  <tr className="bg-fade-soft text-left text-brand-deep">
                    <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colDocument}</th>
                    <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.area}</th>
                    <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.type}</th>
                    <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.signedAt}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 10).map((r) => (
                    <tr key={r.code} className="border-t border-line first:border-t-0">
                      <td className="px-2 py-2.5 md:px-3">
                        <span className="block font-semibold">{r.title}</span>
                        <small className="text-xs text-muted">{fmt(m.versionOf, { code: r.code, v: r.version })}</small>
                        <small className="block text-xs text-muted md:hidden">{r.area} · {r.type}</small>
                      </td>
                      <td className="hidden px-2 py-2.5 md:table-cell md:px-3">{r.area}</td>
                      <td className="hidden px-2 py-2.5 md:table-cell md:px-3">{r.type}</td>
                      <td className="id px-2 py-2.5 whitespace-nowrap md:px-3">{r.signedAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.rows.length > 10 && <p className="pt-2 text-sm text-muted">{fmt(m.previewMore, { n: preview.rows.length - 10 })}</p>}
            </div>
          )}
          {result.error && <p role="alert" className="font-semibold text-danger">{result.error}</p>}
          {preview.rows.length > 0 && (
            <button type="button" disabled={saving} aria-busy={saving} onClick={() => start(async () => setResult(await runImport(preview.rows)))} className="btn-primary self-start">
              {fmt(m.importRun, { n: preview.rows.length })}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
