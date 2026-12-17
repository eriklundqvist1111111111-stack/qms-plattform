/**
 * Nivåer (docs/moduler.md): en modul kan ha två nivåer, som företaget väljer under Inställningar → Moduler.
 * **Enkel** är förvalet och det som alltid har funnits. **Utökad** lägger till mer, för den som behöver det.
 * Uppgifterna är desamma i båda nivåerna: ett företag som byter nivå behåller allt. Ren räkning utan databas.
 */
export const LEVELS = ["simple", "extended"] as const;
export type ModuleLevel = (typeof LEVELS)[number];

/** Det som är sparat: bara moduler som inte är Enkel. */
export type LevelMap = Record<string, "extended">;

/** Läser det sparade värdet. Allt som inte är känt räknas som Enkel. */
export function levelsOf(raw: unknown): LevelMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([key, v]) => /^[a-z]{2,30}$/.test(key) && v === "extended")) as LevelMap;
}

/** Nivån för en modul. Saknas uppgiften om nivåer (t.ex. i en körning utan inloggning) gäller Enkel. */
export function levelOf(company: { levels?: LevelMap }, key: string): ModuleLevel {
  return company.levels?.[key] === "extended" ? "extended" : "simple";
}

export const isExtended = (company: { levels?: LevelMap }, key: string) => levelOf(company, key) === "extended";

/** Det nya värdet att spara när en modul byter nivå. Null = Enkel överallt. */
export function withLevel(levels: LevelMap, key: string, level: ModuleLevel): LevelMap | null {
  const next = { ...levels };
  if (level === "extended") next[key] = "extended";
  else delete next[key];
  return Object.keys(next).length ? next : null;
}
