"use client";

import { useActionState, useState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Lang, Messages } from "@/core/i18n";
import { DEFAULT_ROLES, normalizeHex, PRESETS, themeProblems, themeRoles, type ThemeColors, type ThemeProblem } from "@/core/theme";
import { saveTheme } from "./actions";

type S = Messages["settings"];

const same = (a: ThemeColors | null, b: ThemeColors | null) => a?.brand === b?.brand && a?.nav === b?.nav;

/**
 * Företagets färger: färdiga förslag eller två egna, med en förhandsvisning. Förhandsvisningen sätter
 * samma roller som hela sidan får när färgerna sparas (src/core/theme.ts).
 */
export function ThemeForm({ s, lang, current }: { s: S; lang: Lang; current: ThemeColors | null }) {
  const [state, action, pending] = useActionState(saveTheme, {});
  const [colors, setColors] = useState<ThemeColors | null>(current);
  const shown: ThemeColors = colors ?? { brand: DEFAULT_ROLES.brand, nav: DEFAULT_ROLES.nav };
  const problem: ThemeProblem | undefined = colors ? themeProblems(colors)[0] : undefined;
  const errors: Record<ThemeProblem, string> = { invalid: s.errColor, "brand-unreadable": s.errBrandUnreadable, "nav-unreadable": s.errNavUnreadable, "too-similar": s.errTooSimilar };
  const roles = colors && !problem ? themeRoles(colors) : DEFAULT_ROLES;
  const preview = Object.fromEntries(Object.entries(roles).map(([role, value]) => [`--color-${role}`, value]));
  const set = (key: keyof ThemeColors, value: string) => setColors({ ...shown, [key]: normalizeHex(value) ?? value });

  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <input type="hidden" name="standard" value={colors ? "0" : "1"} />
      <input type="hidden" name="brand" value={shown.brand} />
      <input type="hidden" name="nav" value={shown.nav} />

      <fieldset className="flex flex-col gap-2">
        <legend className="label">{s.presets}</legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const on = same(colors, p.colors);
            const sw = p.colors ?? { brand: DEFAULT_ROLES.brand, nav: DEFAULT_ROLES.nav };
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => setColors(p.colors)}
                className={`flex min-h-12 items-center gap-2.5 rounded-[10px] border bg-surface px-3 text-sm font-semibold ${on ? "border-ink ring-1 ring-ink" : "border-control hover:bg-sunken"}`}
              >
                <span aria-hidden="true" className="flex overflow-hidden rounded-md border border-line">
                  <span className="size-5" style={{ background: sw.nav }} />
                  <span className="size-5" style={{ background: sw.brand }} />
                </span>
                {p.name[lang]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {(["brand", "nav"] as const).map((key) => (
          <div key={key} className="flex flex-col gap-1.5">
            <label htmlFor={`theme-${key}`} className="label mb-0">{key === "brand" ? s.brandColor : s.navColor}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={key === "brand" ? s.brandColor : s.navColor}
                value={normalizeHex(shown[key]) ?? DEFAULT_ROLES[key]}
                onChange={(e) => set(key, e.target.value)}
                className="size-12 shrink-0 cursor-pointer rounded-md border border-control bg-surface p-1"
              />
              <input id={`theme-${key}`} value={shown[key]} onChange={(e) => set(key, e.target.value)} maxLength={7} spellCheck={false} autoComplete="off" className="field id" />
            </div>
            <p className="text-[13px] leading-[18px] text-muted">{key === "brand" ? s.brandColorHelp : s.navColorHelp}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="label mb-0">{s.preview}</p>
        <div data-testid="theme-preview" style={preview} className="flex flex-wrap overflow-hidden rounded-[10px] border border-line">
          <div className="flex flex-1 basis-48 flex-col gap-1 bg-nav p-3 text-on-nav">
            <span className="flex min-h-10 items-center rounded-[10px] bg-brand px-3 font-semibold text-on-brand">{s.previewActive}</span>
            <span className="flex min-h-10 items-center px-3 font-medium">{s.previewOther}</span>
            <span className="px-3 text-[13px] leading-[18px] text-nav-muted">{s.previewMuted}</span>
          </div>
          <div className="flex flex-1 basis-48 flex-wrap items-center gap-4 bg-surface p-4">
            <span className="btn-primary">{s.previewButton}</span>
            <span className="font-semibold text-brand-text underline">{s.previewLink}</span>
          </div>
        </div>
      </div>

      {problem && <p role="alert" className="font-semibold text-danger">{errors[problem]}</p>}
      {!problem && state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && !pending && same(colors, current) && <p role="status" className="font-semibold text-ok">{s.saved}</p>}
      <button type="submit" disabled={pending || !!problem} className="btn-secondary self-start">{s.saveLook}</button>
    </form>
  );
}
