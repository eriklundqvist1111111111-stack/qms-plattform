"use client";

import { ArrowRight, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Chip } from "@/components/app/chip";
import type { Answer } from "@/core/guide";
import { fmt } from "@/core/i18n";
import { saveAnswer } from "../actions";

type Q = { key: string; text: string; action: string; why: string; answer: Answer | null; auto: string | null; link: { href: string; label: string } | null };
type Words = { yes: string; no: string; unsure: string; question: string; becomes: string; autoBadge: string; saveFailed: string };

/** Frågorna i ett område. Varje svar sparas direkt; Nej och Vet inte visar vilken åtgärd det blir. */
export function AreaQuestions({ questions, readOnly, words }: { questions: Q[]; readOnly: boolean; words: Words }) {
  const [answers, setAnswers] = useState<Record<string, Answer | null>>(() => Object.fromEntries(questions.map((q) => [q.key, q.answer])));
  const [error, setError] = useState<string | null>(null);
  const [saving, startTransition] = useTransition();
  const options: { value: Answer; label: string }[] = [
    { value: "YES", label: words.yes },
    { value: "NO", label: words.no },
    { value: "UNSURE", label: words.unsure },
  ];

  function pick(key: string, value: Answer) {
    const before = answers[key] ?? null;
    if (before === value) return;
    setAnswers((a) => ({ ...a, [key]: value }));
    setError(null);
    startTransition(async () => {
      const err = await saveAnswer(key, value).catch(() => words.saveFailed);
      if (err) {
        setError(err);
        setAnswers((a) => ({ ...a, [key]: before }));
      }
    });
  }

  return (
    // aria-busy medan svaren sparas (testerna väntar på det innan de lämnar sidan).
    <div className="flex flex-col gap-3" aria-busy={saving} data-testid="guide-questions">
      {questions.map((q, i) => {
        const cur = q.auto ? "YES" : (answers[q.key] ?? null);
        const locked = readOnly || !!q.auto;
        return (
          <fieldset key={q.key} className="card flex min-w-0 flex-col gap-3 p-5">
            <legend className="sr-only">{fmt(words.question, { n: i + 1 })}</legend>
            <p className="leading-snug font-semibold" id={`q-${q.key}`}>{q.text}</p>
            <div className="grid max-w-md grid-cols-3 gap-2" role="group" aria-labelledby={`q-${q.key}`}>
              {options.map((o) => {
                const on = cur === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    disabled={locked}
                    onClick={() => pick(q.key, o.value)}
                    className={`min-h-12 rounded-xl border-2 px-2 text-[15px] font-semibold ${on ? "border-brand bg-brand text-on-brand" : "border-line bg-card text-ink enabled:hover:border-brand"} disabled:cursor-default ${locked && !on ? "opacity-60" : ""}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            {q.auto && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <Chip tone="ok">{words.autoBadge}</Chip>
                {q.auto}
              </p>
            )}
            {!q.auto && (cur === "NO" || cur === "UNSURE") && (
              <div className="flex gap-2.5 rounded-xl bg-warn-bg p-3.5">
                <ClipboardList size={20} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                <div className="flex min-w-0 flex-col gap-1 text-sm">
                  <p className="font-bold text-warn">{fmt(words.becomes, { action: q.action })}</p>
                  <p className="leading-snug">{q.why}</p>
                  {q.link && (
                    <Link href={q.link.href} className="mt-1 flex min-h-12 items-center gap-1.5 self-start font-bold text-brand-text underline">
                      {q.link.label} <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </fieldset>
        );
      })}
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}
