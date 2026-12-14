/**
 * Kundens färger (docs/utseende.md). Sidorna pekar aldrig på en färg, bara på en roll: `brand` (den
 * viktigaste knappen och det valda menyvalet) och `nav` (menyns fält). Ett företag väljer två färger, och
 * resten räknas fram här så att text alltid går att läsa. Utan val gäller standarden Linje, som står i
 * `src/app/globals.css`. Statusfärgerna (försenad, snart, klar) är desamma för alla.
 *
 * Rena funktioner, så att de går att testa och kan visa en förhandsvisning i webbläsaren.
 */

/** De två färgerna ett företag väljer, som #rrggbb. */
export type ThemeColors = { brand: string; nav: string };

/** Rollerna som sätts på sidan (CSS-variablerna --color-<roll>). */
export type ThemeRoles = {
  brand: string;
  "brand-pressed": string;
  "on-brand": string;
  "brand-text": string;
  nav: string;
  "nav-raised": string;
  "on-nav": string;
  "nav-muted": string;
};

/** Standarden Linje, samma värden som i globals.css. Ett test kontrollerar att de stämmer. */
export const DEFAULT_ROLES: ThemeRoles = {
  brand: "#c8f031",
  "brand-pressed": "#b4dc1e",
  "on-brand": "#121316",
  "brand-text": "#3b6a00",
  nav: "#121316",
  "nav-raised": "#24262b",
  "on-nav": "#f3f3ef",
  "nav-muted": "#a3a6ad",
};

const INK = "#121316";
const WHITE = "#ffffff";
/** Den mörkaste ljusa bakgrunden som länkar står på. */
const GROUND = "#f3f3ef";

/** Minsta kontrast för text (WCAG AA) och för det som bara ska gå att skilja från bakgrunden. */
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

/** Textfärgen på en bakgrund: mörk eller vit, den som syns bäst. */
export function onColor(background: string): string {
  return contrast(INK, background) >= contrast(WHITE, background) ? INK : WHITE;
}

/** Varför färgerna inte går att använda (tom lista = i ordning). */
export type ThemeProblem = "invalid" | "brand-unreadable" | "nav-unreadable" | "too-similar";

export function themeProblems(colors: { brand: unknown; nav: unknown }): ThemeProblem[] {
  const brand = normalizeHex(colors.brand);
  const nav = normalizeHex(colors.nav);
  if (!brand || !nav) return ["invalid"];
  const out: ThemeProblem[] = [];
  // Varken mörk eller vit text går att läsa på en färg mitt emellan.
  if (contrast(onColor(brand), brand) < TEXT_CONTRAST) out.push("brand-unreadable");
  if (contrast(onColor(nav), nav) < TEXT_CONTRAST) out.push("nav-unreadable");
  // Det valda menyvalet ska synas mot menyn.
  if (contrast(brand, nav) < SHAPE_CONTRAST) out.push("too-similar");
  return out;
}

/** Företagets färger, eller null när de saknas eller inte går att använda (då gäller standarden). */
export function themeOf(brand: unknown, nav: unknown): ThemeColors | null {
  const colors = { brand: normalizeHex(brand), nav: normalizeHex(nav) };
  if (!colors.brand || !colors.nav || themeProblems(colors).length) return null;
  return { brand: colors.brand, nav: colors.nav };
}

/** Alla roller, framräknade ur de två färgerna. */
export function themeRoles({ brand, nav }: ThemeColors): ThemeRoles {
  const onNav = onColor(nav);
  const navIsDark = onNav === WHITE;
  // Den dämpade texten i menyn: så nära menyns färg som går med full läsbarhet.
  let navMuted = onNav;
  for (let t = 0.45; t > 0; t -= 0.05) {
    const candidate = mix(onNav, nav, t);
    if (contrast(candidate, nav) >= TEXT_CONTRAST) {
      navMuted = candidate;
      break;
    }
  }
  // Länkar på ljus botten: huvudfärgen om den går att läsa, annars menyns färg, annars en mörkare ton.
  let brandText = contrast(brand, GROUND) >= TEXT_CONTRAST ? brand : contrast(nav, GROUND) >= TEXT_CONTRAST ? nav : brand;
  for (let t = 0.1; contrast(brandText, GROUND) < TEXT_CONTRAST && t <= 1; t += 0.1) brandText = mix(brand, INK, t);
  return {
    brand,
    "brand-pressed": mix(brand, "#000000", 0.1),
    "on-brand": onColor(brand),
    "brand-text": brandText,
    nav,
    "nav-raised": navIsDark ? mix(nav, WHITE, 0.12) : mix(nav, "#000000", 0.07),
    "on-nav": onNav === WHITE ? "#f7f7f5" : INK,
    "nav-muted": navMuted,
  };
}

/** Rollerna som CSS-variabler, att sätta som `style` på sidan. Tomt för standarden. */
export function themeStyle(theme: ThemeColors | null): Record<string, string> {
  if (!theme) return {};
  return Object.fromEntries(Object.entries(themeRoles(theme)).map(([role, value]) => [`--color-${role}`, value]));
}

/** Färdiga förslag under Inställningar. Det första är standarden. */
export const PRESETS: { key: string; name: { sv: string; en: string }; colors: ThemeColors | null }[] = [
  { key: "linje", name: { sv: "Grafit och lime (standard)", en: "Graphite and lime (default)" }, colors: null },
  { key: "petrol", name: { sv: "Petrol och orange", en: "Petrol and orange" }, colors: { brand: "#fbb045", nav: "#02686b" } },
  { key: "green", name: { sv: "Gröna nyanser", en: "Shades of green" }, colors: { brand: "#2e7d5b", nav: "#e3f2ea" } },
  { key: "purple", name: { sv: "Lila", en: "Purple" }, colors: { brand: "#6b3fd4", nav: "#ece4fb" } },
  { key: "navy", name: { sv: "Marinblått och gult", en: "Navy and yellow" }, colors: { brand: "#ffd23f", nav: "#14274e" } },
];
