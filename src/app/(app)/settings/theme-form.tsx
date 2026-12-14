"use client";

import { useActionState, useState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Lang, Messages } from "@/core/i18n";
import { DEFAULT_COLORS, DEFAULT_ROLES, FONTS, normalizeHex, PRESETS, rolesStyle, themeProblems, themeRoles, type FontKey, type ThemeColors, type ThemeProblem } from "@/core/theme";
import { saveTheme } from "./actions";

type S = Messages["settings"];
type ColorKey = "from" | "brand" | "to" | "accent";

const same = (a: ThemeColors | null, b: ThemeColors | null) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Företagets utseende: färdiga förslag eller egna val, med en förhandsvisning. Förhandsvisningen sätter
 * samma roller som hela sidan får när utseendet sparas (src/core/theme.ts).
 */
export function ThemeForm({ s, lang, current }: { s: S; lang: Lang; current: ThemeColors | null }) {
  const [state, action, pending] = useActionState(saveTheme, {});
  const [colors, setColors] = useState<ThemeColors | null>(current);
  const shown = colors ?? DEFAULT_COLORS;
  const problem: ThemeProblem | undefined = colors ? themeProblems(colors)[0] : undefined;
  const errors: Record<ThemeProblem, string> = { invalid: s.errColor, "brand-too-light": s.errBrandLight, "from-too-light": s.errFromLight, "to-too-light": s.errToLight };
  // Förhandsvisningen: det valda utseendet, eller standarden när valet inte går att använda.
  const preview: Record<string, string> = { ...rolesStyle(colors && !problem ? themeRoles(colors) : DEFAULT_ROLES), "--font-sans": FONTS[colors && !problem ? colors.font : DEFAULT_COLORS.font].css };
  const set = (key: ColorKey, value: string) => setColors({ ...shown, [key]: normalizeHex(value) ?? value });
  const fields: { key: ColorKey; label: string }[] = [
    { key: "from", label: s.themeFrom },
    { key: "brand", label: s.themeBrand },
    { key: "to", label: s.themeTo },
    { key: "accent", label: s.themeAccent },
  ];

  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-5">
      <input type="hidden" name="standard" value={colors ? "0" : "1"} />
      {(["brand", "from", "to", "accent", "font"] as const).map((k) => (
        <input key={k} type="hidden" name={k} value={shown[k]} />
      ))}

      <fieldset className="flex flex-col gap-2">
        <legend className="label">{s.presets}</legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const on = same(colors, p.colors);
            const sw = p.colors ?? DEFAULT_COLORS;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => setColors(p.colors)}
                className={`flex min-h-12 items-center gap-2.5 rounded-full border bg-card py-1 pr-4 pl-2 text-sm font-semibold ${on ? "border-ink ring-1 ring-ink" : "border-control hover:bg-surface-2"}`}
              >
                <span aria-hidden="true" className="size-8 rounded-full" style={{ backgroundImage: `linear-gradient(100deg, ${sw.from}, ${sw.brand} 55%, ${sw.to})` }} />
                {p.name[lang]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ key, label }) => (
          <div key={key} className="flex flex-col gap-1.5">
            <label htmlFor={`theme-${key}`} className="label mb-0">{label}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={label}
                value={normalizeHex(shown[key]) ?? DEFAULT_COLORS[key]}
                onChange={(e) => set(key, e.target.value)}
                className="size-12 shrink-0 cursor-pointer rounded-lg border border-control bg-card p-1"
              />
              <input id={`theme-${key}`} value={shown[key]} onChange={(e) => set(key, e.target.value)} maxLength={7} spellCheck={false} autoComplete="off" className="field id" />
            </div>
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="theme-font" className="label mb-0">{s.themeFont}</label>
          <select id="theme-font" value={shown.font} onChange={(e) => setColors({ ...shown, font: e.target.value as FontKey })} className="field">
            {(Object.keys(FONTS) as FontKey[]).map((f) => (
              <option key={f} value={f}>{FONTS[f].label}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="text-sm text-muted">
        {s.themeBrandHelp} {s.themeFadeHelp} {s.themeAccentHelp}
      </p>

      <div className="flex flex-col gap-1.5">
        <p className="label mb-0">{s.preview}</p>
        <div data-testid="theme-preview" style={preview} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 font-sans text-ink">
          <div className="bg-fade relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl p-5 text-on-brand">
            <b className="text-2xl leading-[30px]">{s.previewTitle}</b>
            <span aria-hidden="true" className="size-9 rounded-full bg-accent" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="bg-fade shadow-brand flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold text-on-brand">{s.previewActive}</span>
            <span className="btn-primary">{s.previewButton}</span>
            <span className="font-semibold text-brand-text underline">{s.previewLink}</span>
            <span className="bg-soft-card rounded-2xl px-4 py-2.5 text-sm font-semibold text-brand-deep">{s.previewSoft}</span>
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
