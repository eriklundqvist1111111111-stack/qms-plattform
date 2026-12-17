/**
 * Kom igång-guiden (docs/guiden.md): frågor som besvaras med Ja, Nej eller Vet inte. Frågorna kommer
 * från företagets branschpaket; svaren sparas per enhet (GuideAnswer). Ett Nej eller Vet inte blir en
 * åtgärd i handlingsplanen. En fråga som appen själv kan se svaret på besvaras av sig själv.
 * Bara rena funktioner här, så att de går att testa utan databas.
 */
import type { Lang } from "./i18n";
import type { Text } from "./modules";

export type Answer = "YES" | "NO" | "UNSURE";
export const ANSWERS: Answer[] = ["YES", "NO", "UNSURE"];

/** Källan på åtgärderna från guiden (Action.source). */
export const GUIDE_SOURCE = "guide";

export type GuideQuestion = {
  /** Fast nyckel, sparas i databasen: "område.fråga". Byts aldrig på en fråga som är i bruk. */
  key: string;
  text: Text;
  /** Åtgärden i handlingsplanen vid Nej eller Vet inte. */
  action: Text;
  /** Kort förklaring till varför det behövs. */
  why: Text;
  /** 1 = viktigast. Styr ordningen på översikten och när åtgärden ska vara klar. */
  priority: 1 | 2 | 3;
  /** Frågan ställs bara när den här modulen är på. */
  needs?: string;
  /** Appen kan se svaret: när uppgiften (`fact`) stämmer är svaret Ja, och `text` säger vad appen ser. */
  auto?: { fact: string; text: Text };
  /** Var i appen det görs. Visas vid Nej och Vet inte. `needs`: bara när den modulen är på. */
  link?: { href: string; label: Text; needs?: string };
};

export type GuideArea = { slug: string; name: Text; intro: Text; questions: GuideQuestion[] };

/** Områdena och frågorna som gäller för företaget: frågor om en avstängd modul ställs inte. */
export function activeAreas(areas: GuideArea[], modulesOn: string[]): GuideArea[] {
  const on = new Set(modulesOn);
  return areas
    .map((a) => ({ ...a, questions: a.questions.filter((q) => !q.needs || on.has(q.needs)).map((q) => (q.link?.needs && !on.has(q.link.needs) ? { ...q, link: undefined } : q)) }))
    .filter((a) => a.questions.length > 0);
}

export function findQuestion(areas: GuideArea[], key: string): GuideQuestion | undefined {
  for (const a of areas) {
    const q = a.questions.find((x) => x.key === key);
    if (q) return q;
  }
  return undefined;
}

export function findArea(areas: GuideArea[], slug: string): GuideArea | undefined {
  return areas.find((a) => a.slug === slug);
}

/** Området efter `slug`, eller null efter det sista. */
export function areaAfter(areas: GuideArea[], slug: string): GuideArea | null {
  const i = areas.findIndex((a) => a.slug === slug);
  return i >= 0 ? (areas[i + 1] ?? null) : null;
}

/** Dagar till en ny åtgärd ska vara klar, efter hur viktig frågan är. */
export const DUE_DAYS: Record<GuideQuestion["priority"], number> = { 1: 30, 2: 60, 3: 90 };

export function dueDateFor(priority: GuideQuestion["priority"], now = new Date()): Date {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + DUE_DAYS[priority]);
  return d;
}

export type GuideData = {
  /** Sparade svar, per frågans nyckel. */
  answers: Map<string, Answer>;
  /** Det appen ser just nu, t.ex. "documents.any". */
  facts: Set<string>;
  /** Frågor vars åtgärd från guiden är klar (och som inte har en ny öppen). */
  doneKeys: Set<string>;
};

export type QuestionState = {
  /** Svaret som gäller: appens eget Ja går före det sparade. Null = inte besvarad. */
  answer: Answer | null;
  /** Appen har besvarat frågan själv. */
  auto: boolean;
  /** På plats: svaret är Ja, eller åtgärden från guiden är klar. */
  inPlace: boolean;
};

export function questionState(q: GuideQuestion, data: GuideData): QuestionState {
  const auto = !!q.auto && data.facts.has(q.auto.fact);
  const answer = auto ? "YES" : (data.answers.get(q.key) ?? null);
  return { answer, auto, inPlace: answer === "YES" || (answer !== null && data.doneKeys.has(q.key)) };
}

export type Tone = "ok" | "some" | "work" | "started" | "todo";

export type AreaStatus = { slug: string; inPlace: number; total: number; answered: number; tone: Tone };

/**
 * Läget i ett område. Inget besvarat = Inte påbörjat; något kvar att besvara = Påbörjat. När allt är
 * besvarat: alla på plats = På plats; minst hälften = Lite kvar; annars Jobba med.
 */
export function areaStatus(area: GuideArea, data: GuideData): AreaStatus {
  let inPlace = 0;
  let answered = 0;
  for (const q of area.questions) {
    const s = questionState(q, data);
    if (s.answer) answered++;
    if (s.inPlace) inPlace++;
  }
  const total = area.questions.length;
  const tone: Tone = answered === 0 ? "todo" : answered < total ? "started" : inPlace === total ? "ok" : inPlace * 2 >= total ? "some" : "work";
  return { slug: area.slug, inPlace, total, answered, tone };
}

export type GuideState = {
  areas: AreaStatus[];
  answered: number;
  total: number;
  inPlace: number;
  /** Första området med en obesvarad fråga, eller null när allt är besvarat. */
  next: string | null;
};

export function guideState(areas: GuideArea[], data: GuideData): GuideState {
  const list = areas.map((a) => areaStatus(a, data));
  const sum = (pick: (a: AreaStatus) => number) => list.reduce((n, a) => n + pick(a), 0);
  return { areas: list, answered: sum((a) => a.answered), total: sum((a) => a.total), inPlace: sum((a) => a.inPlace), next: list.find((a) => a.answered < a.total)?.slug ?? null };
}

/** Fel i guidens frågor (tom lista = i ordning). Körs av ett test för varje paket. */
export function guideProblems(areas: GuideArea[], moduleKeys: Set<string>, factKeys: Set<string>): string[] {
  const out: string[] = [];
  const slugs = new Set<string>();
  const keys = new Set<string>();
  const both = (t: Text | undefined) => !!t && !!t.sv.trim() && !!t.en.trim();
  for (const a of areas) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(a.slug)) out.push(`${a.slug}: områdets adress ska vara små bokstäver, siffror och bindestreck.`);
    if (slugs.has(a.slug)) out.push(`${a.slug}: området finns två gånger.`);
    slugs.add(a.slug);
    if (!both(a.name) || !both(a.intro)) out.push(`${a.slug}: namn eller inledning saknas på svenska eller engelska.`);
    if (a.questions.length === 0) out.push(`${a.slug}: området har inga frågor.`);
    for (const q of a.questions) {
      if (!/^[a-z][a-z0-9-]*\.[a-z0-9-]+$/.test(q.key) || q.key.length > 80) out.push(`${q.key}: nyckeln ska se ut som "område.fråga".`);
      if (keys.has(q.key)) out.push(`${q.key}: nyckeln finns två gånger.`);
      keys.add(q.key);
      if (!both(q.text) || !both(q.action) || !both(q.why)) out.push(`${q.key}: frågan, åtgärden eller förklaringen saknas på svenska eller engelska.`);
      if (q.action.sv.length > 200 || q.action.en.length > 200) out.push(`${q.key}: åtgärden är för lång för handlingsplanen.`);
      if (![1, 2, 3].includes(q.priority)) out.push(`${q.key}: vikten ska vara 1, 2 eller 3.`);
      if (q.needs && !moduleKeys.has(q.needs)) out.push(`${q.key}: frågan kräver en modul som inte finns (${q.needs}).`);
      if (q.auto && (!factKeys.has(q.auto.fact) || !both(q.auto.text))) out.push(`${q.key}: uppgiften som appen ska se finns inte (${q.auto.fact}), eller saknar text.`);
      if (q.link && (!q.link.href.startsWith("/") || !both(q.link.label) || (q.link.needs !== undefined && !moduleKeys.has(q.link.needs)))) out.push(`${q.key}: länken går inte att använda.`);
    }
  }
  return out;
}

/**
 * Guidens åtgärder på det språk som är valt nu. Titeln och förklaringen sparas när åtgärden skapas, på det
 * språk som gällde då. Byter företaget språk efteråt skulle de stå kvar på det gamla. Därför visas frågans
 * text på det valda språket, så länge ingen har skrivit om titeln för hand.
 */
export function guideActionWords<T extends { title: string; why?: string | null; source?: string | null; sourceKey?: string | null }>(action: T, areas: GuideArea[], lang: Lang): T {
  if (action.source !== GUIDE_SOURCE || !action.sourceKey) return action;
  const q = findQuestion(areas, action.sourceKey);
  if (!q) return action;
  const same = (text: Text, value: string | null | undefined) => value === text.sv || value === text.en;
  return { ...action, title: same(q.action, action.title) ? q.action[lang] : action.title, ...(action.why !== undefined && same(q.why, action.why) ? { why: q.why[lang] } : {}) };
}
