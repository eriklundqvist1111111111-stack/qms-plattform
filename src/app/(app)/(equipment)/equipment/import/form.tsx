"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { fmt } from "@/core/i18n";
import { IMPORT_MAX_BYTES } from "@/modules/equipment/import";
import type { EquipmentMessages } from "@/modules/equipment/messages";
import { previewImport, runImport, type ImportState, type Preview } from "./actions";

/** Högst så här många namn skrivs ut i en rad. Resten räknas. */
const SHOWN = 8;

function names(list: string[], m: EquipmentMessages): string {
  return list.length <= SHOWN ? list.join(", ") : `${list.slice(0, SHOWN).join(", ")} ${fmt(m.imMore, { n: list.length - SHOWN })}`;
}

/** Två steg: välj en fil och se vad som kommer in, och läs sedan in. Inget sparas förrän i det andra steget. */
export function ImportForm({ m }: { m: EquipmentMessages }) {
  const [state, action, pending] = useActionState(previewImport, {});
  const [tooBig, setTooBig] = useState(false);
  const [result, setResult] = useState<ImportState>({});
  const [saving, start] = useTransition();
  const preview: Preview | undefined = state.preview;

  if (result.imported !== undefined) {
    const values = { n: result.imported, equipment: result.equipment ?? 0, skipped: result.skipped ?? 0 };
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="status" className="rounded-2xl bg-ok-bg p-4 font-semibold text-ok">{fmt(result.skipped ? m.imDoneSkipped : m.imDone, values)}</p>
        <Link href="/equipment" className="btn-primary">{m.imToRegister}</Link>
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
          <label htmlFor="import-file" className="label">{m.imFile}</label>
          <input id="import-file" name="file" type="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="field h-auto py-2.5 file:mr-3 file:rounded-xl file:border-0 file:bg-brand-soft file:px-4 file:py-2 file:font-semibold file:text-brand-deep" />
        </div>
        {(tooBig || state.error) && <p role="alert" className="font-semibold text-danger">{tooBig ? m.imErrSize : state.error}</p>}
        <button type="submit" disabled={pending} className={`${preview ? "btn-secondary" : "btn-primary"} self-start`}>{m.imPreview}</button>
      </form>

      {preview && !state.error && !tooBig && (
        <section aria-labelledby="preview-title" className="flex flex-col gap-3 border-t border-line pt-5">
          <h2 id="preview-title" className="h2">{m.imPreviewTitle}</h2>
          <p className="text-lg font-semibold">{preview.rows.length ? fmt(m.imPreviewOk, { n: preview.rows.length }) : m.imPreviewNone}</p>
          <ul className="flex flex-col gap-1.5 text-sm">
            {preview.newEquipment.length > 0 && <li>{fmt(m.imPreviewEquipment, { n: preview.newEquipment.length, names: names(preview.newEquipment, m) })}</li>}
            {preview.newChecks.length > 0 && <li>{fmt(m.imPreviewChecks, { n: preview.newChecks.length, names: names(preview.newChecks, m) })}</li>}
            {preview.skipped > 0 && <li>{fmt(m.imPreviewSkipped, { n: preview.skipped })}</li>}
            {preview.unknown.length > 0 && <li className="text-muted">{fmt(m.imPreviewUnknown, { names: names(preview.unknown, m) })}</li>}
          </ul>
          {preview.errors.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl bg-danger-bg p-4">
              <p className="font-semibold text-danger">{fmt(m.imPreviewErrors, { n: preview.errors.length })}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {preview.errors.slice(0, 50).map((e) => (
                  <li key={e.line}><b className="font-semibold">{fmt(m.imLine, { n: e.line })}</b> ({e.label}): {e.text}</li>
                ))}
                {preview.errors.length > 50 && <li>{fmt(m.imMore, { n: preview.errors.length - 50 })}</li>}
              </ul>
            </div>
          )}
          {preview.rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm leading-5">
                <thead>
                  <tr className="bg-fade-soft text-left text-brand-deep">
                    <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.imEquipment}</th>
                    <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.imCheck}</th>
                    <th className="px-2 py-2.5 font-semibold md:px-3">{m.fieldDoneAt}</th>
                    <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.fieldResult}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 10).map((r) => (
                    <tr key={r.line} className="border-t border-line first:border-t-0">
                      <td className="px-2 py-2.5 md:px-3">
                        <span className="block font-semibold">{r.tag ? `${r.equipment} (${r.tag})` : r.equipment}</span>
                        <small className="block text-xs text-muted md:hidden">{r.check}</small>
                      </td>
                      <td className="hidden px-2 py-2.5 md:table-cell md:px-3">{r.check}</td>
                      <td className="id px-2 py-2.5 whitespace-nowrap md:px-3">{r.doneAt}</td>
                      <td className="px-2 py-2.5 md:px-3">{r.result === "failed" ? m.resultFailed : m.resultOk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.rows.length > 10 && <p className="pt-2 text-sm text-muted">{fmt(m.imMore, { n: preview.rows.length - 10 })}</p>}
            </div>
          )}
          {result.error && <p role="alert" className="font-semibold text-danger">{result.error}</p>}
          {preview.rows.length > 0 && (
            <button type="button" disabled={saving} aria-busy={saving} onClick={() => start(async () => {
              const res = await runImport(preview.rows);
              // Bara de nya raderna skickas in: de som redan fanns räknas från förhandsvisningen.
              setResult(res.imported === undefined ? res : { ...res, skipped: (res.skipped ?? 0) + preview.skipped });
            })} className="btn-primary self-start">{m.imRun}</button>
          )}
        </section>
      )}
    </div>
  );
}
