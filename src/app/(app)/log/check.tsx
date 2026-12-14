"use client";

import { ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";
import type { Verification } from "@/core/audit-store";
import { fmt, type Messages } from "@/core/i18n";
import { checkLog } from "./actions";

export function CheckLog({ t }: { t: Messages["log"] }) {
  const [result, setResult] = useState<Verification | null>(null);
  const [pending, start] = useTransition();
  return (
    <div aria-busy={pending} className="flex flex-col items-start gap-3">
      <button type="button" disabled={pending} onClick={() => start(async () => setResult(await checkLog()))} className="btn-secondary">
        <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" /> {t.check}
      </button>
      {result && result.brokenSeq === null && (
        <div role="status" className="flex flex-col gap-1 rounded-[10px] bg-ok-bg p-3 text-ok">
          <p className="font-semibold">{fmt(t.checkOk, { n: result.entries })}</p>
          {result.lastHash && (
            <p className="text-sm">
              {t.lastHash} <span className="id break-all">{result.lastHash}</span>
            </p>
          )}
        </div>
      )}
      {result && result.brokenSeq !== null && (
        <p role="alert" className="rounded-[10px] bg-danger-bg p-3 font-semibold text-danger">{fmt(t.checkBroken, { seq: result.brokenSeq })}</p>
      )}
    </div>
  );
}
