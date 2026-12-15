/**
 * Spärren mot namn i fritext (docs/grunden.md): hittar ord som ser ut som förnamn och byter dem mot
 * "barn A", "barn B". Hämtad från förskoleappen. Körs i mobilen, utan AI och utan att något skickas iväg.
 * Det är en varning, inte ett stopp: vuxnas namn får stå kvar. Ett branschpaket slår på spärren och säger
 * vilket ord som skrivs i stället (`Pack.privacy`). Rena funktioner.
 *
 * Listan är vanliga förnamn bland barn i Sverige, i små bokstäver. Den kan bli längre.
 */

const NAMES = `
alice alma amanda amira agnes aisha alva anna astrid aya bianca cornelia ebba edith elin elina elise ella ellen
ellie elsa elvira emelie emilia emma ester fatima felicia freja frida greta hanna hedda hedvig hiba hilda ida
ines isabelle josefin julia kajsa layla lea leah leila lilly lily linnea linnéa lisa lykke maja majken maria marie
maryam matilda meja melina mira moa molly märta nellie noor nora nova olivia ronja sara selma signe siri
smilla sofia sophie stella stina svea thea tilda tindra tove tyra vera wilma yasmin ylva zainab
abdullah adam adrian ahmed albin alexander alfred ali alvar alvin amir anton arvid august benjamin bruno carl
casper charlie colin conrad daniel dante david eddie edvin elias elis elliot elton elvin emil erik felix filip
folke gabriel gustav hampus hamza harry hassan henry hugo hussein ibrahim ilyas isak ivar jacob jakob jonathan
josef julian kalle kasper kevin konrad leo leon leopold levi liam lias linus loke lowe lucas ludvig lukas
malte matteo melker melvin milo mio mohamed mohammed muhammad mustafa neo nelson nicolas nils noah noel
olle omar oliver oscar oskar otto pelle rafael samuel sebastian sigge simon sixten tage theo theodor ture
valter vidar viggo vilmer vincent walter wille william wilmer yusuf zakaria
`;

/** Namn som också är vanliga ord (t.ex. saga, klara, axel): räknas bara med stor bokstav mitt i en mening. */
const AMBIGUOUS = `
axel ben frans iris jack juni karl klara lilja lina liv love lova maj max mina minna my nisse saga sol tuva vilja
ville viola
`;

const toSet = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
export const COMMON_NAMES: ReadonlySet<string> = toSet(NAMES);
export const AMBIGUOUS_NAMES: ReadonlySet<string> = toSet(AMBIGUOUS);

export type NameHit = {
  /** Ordet som det står i texten, t.ex. "Kalles". */
  word: string;
  /** Namnet i små bokstäver, t.ex. "kalle". */
  name: string;
  start: number;
  end: number;
  /** Ägandeform: "Kalles" blir "barn A:s". */
  genitive: boolean;
  /** Först i en mening: "Kalle ramlade" blir "Barn A ramlade". */
  sentenceStart: boolean;
};

/** Ett ord är först i en mening när det bara finns mellanslag mellan det och början, en ny rad eller . ! ? : */
function atSentenceStart(text: string, index: number): boolean {
  for (let i = index - 1; i >= 0; i--) {
    const c = text[i]!;
    if (c === " " || c === "\t") continue;
    return /[\n.!?:•–-]/.test(c);
  }
  return true;
}

function isName(lower: string, capitalized: boolean, sentenceStart: boolean): boolean {
  if (COMMON_NAMES.has(lower)) return true;
  return AMBIGUOUS_NAMES.has(lower) && capitalized && !sentenceStart;
}

/**
 * Orden i texten som ser ut som förnamn. `ignore` är namn som får stå, t.ex. den som rapporterar.
 * Ord med bindestreck (Lisa-Marie) räknas som ett namn när alla delar är namn.
 */
export function findNames(text: string, ignore: string[] = []): NameHit[] {
  const skip = new Set(ignore.flatMap((n) => n.toLowerCase().split(/[^\p{L}]+/u)).filter(Boolean));
  const hits: NameHit[] = [];
  for (const m of text.matchAll(/\p{L}+(?:-\p{L}+)*/gu)) {
    const word = m[0];
    const start = m.index;
    if (word.length < 2) continue;
    const capitalized = word[0] !== word[0]!.toLowerCase();
    const sentenceStart = atSentenceStart(text, start);
    const lower = word.toLowerCase();
    const check = (w: string) => w.split("-").every((part) => isName(part, capitalized, sentenceStart));
    let name: string | null = null;
    let genitive = false;
    if (check(lower)) name = lower;
    else if (lower.endsWith("s") && lower.length > 3 && check(lower.slice(0, -1))) {
      name = lower.slice(0, -1);
      genitive = true;
    }
    if (!name || name.split("-").some((part) => skip.has(part))) continue;
    hits.push({ word, name, start, end: start + word.length, genitive, sentenceStart });
  }
  return hits;
}

/** Namnen som de står i texten, utan dubbletter, t.ex. ["Kalle", "Lisa"]. */
export function nameWords(hits: NameHit[]): string[] {
  const seen = new Map<string, string>();
  for (const h of hits) if (!seen.has(h.name)) seen.set(h.name, h.genitive ? h.word.slice(0, -1) : h.word);
  return [...seen.values()];
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Byter namnen mot "barn A", "barn B" och så vidare: samma namn får samma bokstav. Bokstäver som redan
 * används i texten ("barn A") hoppas över. `word` är ordet som skrivs i stället, t.ex. "barn" eller "child".
 */
export function replaceNames(text: string, word = "barn", hits = findNames(text)): string {
  if (!hits.length) return text;
  const used = new Set([...text.matchAll(new RegExp(`\\b${escape(word)} ([A-Z])\\b`, "giu"))].map((m) => m[1]!.toUpperCase()));
  const free = [...LETTERS].filter((l) => !used.has(l));
  const letter = new Map<string, string>();
  for (const h of hits) if (!letter.has(h.name)) letter.set(h.name, free[letter.size] ?? "X");
  let out = "";
  let at = 0;
  for (const h of hits) {
    out += `${text.slice(at, h.start)}${h.sentenceStart ? capital(word) : word} ${letter.get(h.name)}${h.genitive ? ":s" : ""}`;
    at = h.end;
  }
  return out + text.slice(at);
}

/** "barn A" eller "barn A, barn B": vad knappen byter till. */
export function replacementText(text: string, word = "barn", hits = findNames(text)): string {
  const after = replaceNames(text, word, hits);
  const find = (s: string) => [...new Set([...s.matchAll(new RegExp(`\\b${escape(word)} ([A-Z])\\b`, "giu"))].map((m) => m[1]!.toUpperCase()))];
  const before = new Set(find(text));
  const fresh = find(after).filter((l) => !before.has(l));
  return (fresh.length ? fresh : find(after)).map((l) => `${word} ${l}`).join(", ") || `${word} A`;
}
