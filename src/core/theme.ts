/**
 * Kundens utseende (docs/utseende.md). Sidorna pekar aldrig på en färg, bara på en roll: `brand`
 * (knappar, länkar och det valda menyvalet), toningen `grad-1` → `grad-2` → `grad-3` (rubrikfältet och
 * det valda menyvalet), `brand-soft` (ljusa plattor) och så vidare. Ett företag väljer huvudfärgen,
 * toningens början och slut, en accentfärg och ett typsnitt. Resten räknas fram här, så att text alltid
 * går att läsa. Utan val gäller standarden, som står i `src/app/globals.css`. Statusfärgerna (försenad,
 * klar med flera) är desamma för alla.
 *
 * Rena funktioner, så att de går att testa och kan visa en förhandsvisning i webbläsaren.
 */

export const FONTS = {
  space: { label: "Space Grotesk", css: "var(--font-space), ui-sans-serif, system-ui, sans-serif" },
  poppins: { label: "Poppins", css: "var(--font-poppins), ui-sans-serif, system-ui, sans-serif" },
} as const;
export type FontKey = keyof typeof FONTS;
export const DEFAULT_FONT: FontKey = "space";

/** Det ett företag väljer. Färgerna skrivs som #rrggbb. */
export type ThemeColors = {
  /** Huvudfärgen: knappar, länkar och mitten av toningen. */
  brand: string;
  /** Toningens början och slut. Samma som huvudfärgen ger en jämn färg. */
  from: string;
  to: string;
  /** En liten accent i dekoren. Aldrig text. */
  accent: string;
  font: FontKey;
};

/** Färgrollerna som sätts på sidan (CSS-variablerna --color-<roll>). */
export type ThemeRoles = {
  brand: string;
  "brand-deep": string;
  "brand-soft": string;
  "on-brand": string;
  "brand-text": string;
  deco: string;
  accent: string;
  "grad-1": string;
  "grad-2": string;
  "grad-3": string;
  surface: string;
  "surface-2": string;
  ink: string;
  muted: string;
  line: string;
  control: string;
};

/** Standarden (designsystemet Skyld app workshop), samma värden som i globals.css. Ett test jämför dem. */
export const DEFAULT_ROLES: ThemeRoles = {
  brand: "#6b3fd4",
  "brand-deep": "#4a2a9e",
  "brand-soft": "#ece4fb",
  "on-brand": "#ffffff",
  "brand-text": "#6b3fd4",
  deco: "#6b3fd4",
  accent: "#f2a65a",
  "grad-1": "#b0368f",
  "grad-2": "#6b3fd4",
  "grad-3": "#2a7184",
  surface: "#fbf8f4",
  "surface-2": "#f3ede6",
  ink: "#241b2f",
  muted: "#5f5668",
  line: "#e2d9cf",
  control: "#8b8193",
};

/** Standarden som det ett företag väljer, för förhandsvisningen. */
export const DEFAULT_COLORS: ThemeColors = { brand: DEFAULT_ROLES.brand, from: DEFAULT_ROLES["grad-1"], to: DEFAULT_ROLES["grad-3"], accent: DEFAULT_ROLES.accent, font: DEFAULT_FONT };

const WHITE = "#ffffff";
const BLACK = "#000000";

/** Minsta kontrast för text (WCAG AA) och för kanter som ska gå att se. */
export const TEXT_CONTRAST = 4.5;
export const SHAPE_CONTRAST = 3;

type Rgb = [number, number, number];

/** En färg som #rrggbb med små bokstäver, eller null om texten inte är en sådan färg. */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(v) ? v : null;
}

function rgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function hex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;
}

/** Blandar två färger: 0 ger `a`, 1 ger `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return hex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as Rgb);
}

function luminance(color: string): number {
  const [r, g, b] = rgb(color).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrasten mellan två färger enligt WCAG, från 1 (samma) till 21 (svart mot vitt). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Gör färgen mörkare tills den har kontrasten `min` mot alla bakgrunderna. */
function darkenUntil(color: string, backgrounds: string[], min: number): string {
  let out = color;
  for (let t = 0.05; backgrounds.some((bg) => contrast(out, bg) < min) && t <= 1; t += 0.05) out = mix(color, BLACK, t);
  return out;
}

/** Varför valet inte går att använda (tom lista = i ordning). Vit text ska gå att läsa på hela toningen. */
export type ThemeProblem = "invalid" | "brand-too-light" | "from-too-light" | "to-too-light";

export function themeProblems(input: unknown): ThemeProblem[] {
  const t = parse(input);
  if (!t) return ["invalid"];
  const out: ThemeProblem[] = [];
  if (contrast(WHITE, t.brand) < TEXT_CONTRAST) out.push("brand-too-light");
  if (contrast(WHITE, t.from) < TEXT_CONTRAST) out.push("from-too-light");
  if (contrast(WHITE, t.to) < TEXT_CONTRAST) out.push("to-too-light");
  return out;
}

/** Läser ett val med rätt form, utan att bedöma färgerna. */
function parse(input: unknown): ThemeColors | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const o = input as Record<string, unknown>;
  const brand = normalizeHex(o.brand);
  const from = normalizeHex(o.from);
  const to = normalizeHex(o.to);
  const accent = normalizeHex(o.accent);
  if (!brand || !from || !to || !accent || typeof o.font !== "string" || !Object.hasOwn(FONTS, o.font)) return null;
  return { brand, from, to, accent, font: o.font as FontKey };
}

/** Företagets utseende ur databasen, eller null när det saknas eller inte går att använda (då gäller standarden). */
export function themeOf(input: unknown): ThemeColors | null {
  return themeProblems(input).length ? null : parse(input);
}

/** Alla färgroller, framräknade ur det företaget har valt. */
export function themeRoles(t: ThemeColors): ThemeRoles {
  // Sidans ljusa ytor får en svag ton av huvudfärgen, och texten en mörk ton av den.
  const surface = mix(WHITE, t.brand, 0.04);
  const surface2 = mix(WHITE, t.brand, 0.085);
  const brandSoft = mix(t.brand, WHITE, 0.86);
  const ink = mix("#1a1a1e", t.brand, 0.18);
  const lightGrounds = [WHITE, surface, surface2, brandSoft];
  return {
    brand: t.brand,
    // Mörka fält och text på ljusa plattor.
    "brand-deep": darkenUntil(mix(t.brand, BLACK, 0.27), lightGrounds, TEXT_CONTRAST),
    "brand-soft": brandSoft,
    "on-brand": WHITE,
    // Länkar på ljus botten: huvudfärgen om den går att läsa där, annars en mörkare ton.
    "brand-text": darkenUntil(t.brand, lightGrounds, TEXT_CONTRAST),
    deco: t.brand,
    accent: t.accent,
    "grad-1": t.from,
    "grad-2": t.brand,
    "grad-3": t.to,
    surface,
    "surface-2": surface2,
    ink,
    muted: darkenUntil(mix(ink, WHITE, 0.27), lightGrounds, TEXT_CONTRAST),
    line: mix(WHITE, mix(t.brand, "#808080", 0.35), 0.17),
    control: darkenUntil(mix(ink, WHITE, 0.5), lightGrounds, SHAPE_CONTRAST),
  };
}

/** Rollerna och typsnittet som CSS-variabler, att sätta som `style` på sidan. Tomt för standarden. */
export function themeStyle(theme: ThemeColors | null): Record<string, string> {
  if (!theme) return {};
  return { ...rolesStyle(themeRoles(theme)), "--font-sans": FONTS[theme.font].css };
}

export function rolesStyle(roles: ThemeRoles): Record<string, string> {
  return Object.fromEntries(Object.entries(roles).map(([role, value]) => [`--color-${role}`, value]));
}

/** Färdiga förslag under Inställningar. Det första är standarden. */
export const PRESETS: { key: string; name: { sv: string; en: string }; colors: ThemeColors | null }[] = [
  { key: "standard", name: { sv: "Lila (standard)", en: "Purple (default)" }, colors: null },
  { key: "petrol", name: { sv: "Petrol", en: "Petrol" }, colors: { brand: "#06777b", from: "#06777b", to: "#2e5f8f", accent: "#fbb045", font: "poppins" } },
  { key: "green", name: { sv: "Skogsgrön", en: "Forest green" }, colors: { brand: "#2e7d5b", from: "#3d7a2e", to: "#1f6f7a", accent: "#f2c14e", font: "space" } },
  { key: "blue", name: { sv: "Marinblå", en: "Navy" }, colors: { brand: "#2f5bb7", from: "#6a3fb8", to: "#1f7a8c", accent: "#f2a65a", font: "space" } },
  { key: "wine", name: { sv: "Vinröd", en: "Wine red" }, colors: { brand: "#a3324a", from: "#b0368f", to: "#7a3fa0", accent: "#f2c14e", font: "space" } },
  { key: "graphite", name: { sv: "Grafit", en: "Graphite" }, colors: { brand: "#3a3f4a", from: "#3a3f4a", to: "#5b6170", accent: "#c8f031", font: "space" } },
];
