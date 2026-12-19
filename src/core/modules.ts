/**
 * Moduler (docs/moduler.md). En modul beskriver sig själv i `src/modules/<nyckel>/module.ts`, och listan
 * över alla moduler finns i `src/modules/registry.ts`. Här finns bara reglerna, som rena funktioner:
 * grunden känner inte till någon enskild modul.
 *
 * - Företaget har en lista med nycklarna för de moduler som är påslagna (Company.modules).
 * - En avstängd modul syns inte i menyn och dess sidor finns inte. Det som är sparat ligger kvar.
 * - En koppling mellan två moduler gäller bara när båda är på.
 */
import { isIncluded, type Plan } from "./plan";
import type { Lang } from "./i18n";

/** En text på appens båda språk. */
export type Text = Record<Lang, string>;

/** Ikonerna en modul kan välja bland i menyn (src/components/app/icons.tsx). */
export const ICONS = ["blocks", "file-text", "calendar", "alert", "check-square", "thermometer", "shield", "hard-hat", "flame", "graduation-cap", "truck", "wrench", "clipboard-check", "utensils", "building", "package", "siren", "heart", "backpack", "shuffle"] as const;
export type IconName = (typeof ICONS)[number];

export type ModuleLink = {
  /** Nyckeln för den andra modulen. */
  with: string;
  /** Vad som händer när båda är på. */
  text: Text;
};

export type ModuleDef = {
  /** Fast nyckel: sparas i Company.modules och i Action.source, och är modulens adress (/nyckel). Byts aldrig. */
  key: string;
  name: Text;
  /** En rad om vad modulen gör, på sidan Moduler. */
  short: Text;
  menu: { label: Text; icon: IconName };
  /** Modulen har en sökning: menyn visar ett sökfält med den här texten, som leder till /nyckel?q=… */
  search?: Text;
  /** Finns bara för demoföretaget (för något som bara ska visas och testas, inte säljas). */
  demoOnly?: boolean;
  links?: ModuleLink[];
  /**
   * Det modulen kan se själv, som Kom igång-guiden kan fråga efter (docs/guiden.md), t.ex. "documents.any".
   * Varje uppgift börjar med modulens nyckel och en punkt. Kroken `facts` svarar vilka som stämmer.
   */
  facts?: string[];
  /**
   * Underlag som modulen kan visa för ett krav i en kravlista (docs/revision.md), t.ex. "workenv.policy".
   * Varje underlag börjar med modulens nyckel och en punkt. Kroken `evidence` svarar med läget just nu.
   */
  evidence?: string[];
  /**
   * Modulen har något att göra på en plats, utan inloggning (docs/platser.md). Platsens QR-kod leder till
   * `path`/<kod>. `label` är knappen när flera moduler delar på koden, och `sign` raden på skylten.
   */
  place?: { path: string; label: Text; sign: Text };
  /**
   * Modulen har nivån Utökad (src/core/levels.ts): en rad om vad den lägger till, på sidan Moduler. Utan den
   * finns modulen bara i en nivå.
   */
  extended?: Text;
};

type CompanyModules = { isDemo: boolean; modules: string[]; plan?: Plan | null };

/** Adresser som grunden använder. En modul får inte ha en sådan nyckel. */
export const RESERVED_KEYS = new Set(["overview", "plan", "settings", "log", "login", "logout", "demo", "invite", "lang", "api", "manual", "owner", "logo", "p", "r", "fix", "k", "guide", "core", "units", "help", "terms", "privacy"]);

/** Modulerna som finns för företaget, också de som inte ingår i avtalet: de visas under Inställningar → Moduler. */
export function offeredModules(all: ModuleDef[], company: { isDemo: boolean }): ModuleDef[] {
  return all.filter((m) => !m.demoOnly || company.isDemo);
}

/** Modulerna företaget kan slå på: de som ingår i avtalet (src/core/plan.ts). */
export function availableModules(all: ModuleDef[], company: { isDemo: boolean; plan?: Plan | null }): ModuleDef[] {
  return offeredModules(all, company).filter((m) => isIncluded(company, m.key));
}

/** Modulerna som är på, i registrets ordning. */
export function enabledModules(all: ModuleDef[], company: CompanyModules): ModuleDef[] {
  const on = new Set(company.modules);
  return availableModules(all, company).filter((m) => on.has(m.key));
}

export function isModuleOn(all: ModuleDef[], company: CompanyModules, key: string): boolean {
  return enabledModules(all, company).some((m) => m.key === key);
}

/**
 * Den nya listan när en modul slås på eller av. Bara nycklar som finns för företaget sparas, i registrets
 * ordning. Null om modulen inte finns för företaget.
 */
export function toggled(all: ModuleDef[], company: CompanyModules, key: string, on: boolean): string[] | null {
  const available = availableModules(all, company);
  if (!available.some((m) => m.key === key)) return null;
  const next = new Set(company.modules);
  if (on) next.add(key);
  else next.delete(key);
  return available.filter((m) => next.has(m.key)).map((m) => m.key);
}

export type MenuItem = { href: string; label: string; icon: IconName };

/** Modulernas menyval: bara de som är på. */
export function moduleMenu(all: ModuleDef[], company: CompanyModules, lang: Lang): MenuItem[] {
  return enabledModules(all, company).map((m) => ({ href: `/${m.key}`, label: m.menu.label[lang], icon: m.menu.icon }));
}

export type LinkStatus = { text: string; on: boolean; other: string };

/** Modulens kopplingar till andra moduler, och om de gäller just nu. */
export function linkStatus(all: ModuleDef[], company: CompanyModules, mod: ModuleDef, lang: Lang): LinkStatus[] {
  const available = availableModules(all, company);
  return (mod.links ?? []).flatMap((l) => {
    const other = available.find((m) => m.key === l.with);
    return other ? [{ text: l.text[lang], on: isModuleOn(all, company, mod.key) && isModuleOn(all, company, other.key), other: other.name[lang] }] : [];
  });
}

export type PlaceLink = { key: string; href: string; label: string; sign: string };

/** Det som går att göra på en plats: de påslagna modulerna som har något där, i registrets ordning. */
export function placeLinks(all: ModuleDef[], company: CompanyModules, code: string, lang: Lang): PlaceLink[] {
  return enabledModules(all, company).flatMap((m) => (m.place ? [{ key: m.key, href: `${m.place.path}/${code}`, label: m.place.label[lang], sign: m.place.sign[lang] }] : []));
}

/** Var en åtgärd kom ifrån: modulens namn och adress, eller null för en åtgärd som lagts in för hand. */
export function actionSource(all: ModuleDef[], company: CompanyModules, source: string, lang: Lang): { label: string; href: string | null } | null {
  if (source === "manual") return null;
  const mod = all.find((m) => m.key === source);
  if (!mod) return { label: source, href: null };
  // Är modulen avstängd står namnet kvar, men utan länk.
  return { label: mod.name[lang], href: isModuleOn(all, company, mod.key) ? `/${mod.key}` : null };
}

/** Fel i registret (tom lista = i ordning). Körs av ett test. */
export function registryProblems(all: ModuleDef[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of all) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(m.key)) out.push(`${m.key}: nyckeln ska vara små bokstäver, siffror och bindestreck.`);
    if (RESERVED_KEYS.has(m.key)) out.push(`${m.key}: nyckeln används av grunden.`);
    if (seen.has(m.key)) out.push(`${m.key}: nyckeln finns två gånger.`);
    seen.add(m.key);
    for (const f of m.facts ?? []) if (!f.startsWith(`${m.key}.`) || !/^[a-z0-9.-]+$/.test(f)) out.push(`${m.key}: uppgiften ${f} ska börja med modulens nyckel och en punkt.`);
    for (const e of m.evidence ?? []) if (!e.startsWith(`${m.key}.`) || !/^[a-z0-9.-]+$/.test(e)) out.push(`${m.key}: underlaget ${e} ska börja med modulens nyckel och en punkt.`);
    for (const t of [m.name, m.short, m.menu.label, ...(m.search ? [m.search] : []), ...(m.place ? [m.place.label, m.place.sign] : []), ...(m.links ?? []).map((l) => l.text)]) {
      if (!t.sv.trim() || !t.en.trim()) out.push(`${m.key}: en text saknas på svenska eller engelska.`);
    }
  }
  for (const m of all) {
    for (const l of m.links ?? []) {
      if (l.with === m.key || !seen.has(l.with)) out.push(`${m.key}: kopplingen pekar på en modul som inte finns (${l.with}).`);
    }
  }
  return out;
}
