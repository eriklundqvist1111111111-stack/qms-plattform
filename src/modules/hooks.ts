/**
 * Det en modul kan haka in i grunden (docs/moduler.md). Varje modul lägger sina krokar i sin egen mapp
 * (`src/modules/<nyckel>/hooks.tsx`), och listan finns i `src/modules/hook-registry.ts`. Krokarna körs
 * bara för moduler som är påslagna.
 */
import type { ReactNode } from "react";
import type { Db } from "@/core/audit";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import type { SessionUser } from "@/core/auth";
import { fromIso, toIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import type { Cell, SheetColumn } from "@/core/excel";
import { dayKey, dayStart } from "@/core/format";
import type { ImageType } from "@/core/images";
import type { DueItem } from "@/core/reminders";
import type { Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";

export type HookContext = { user: SessionUser; lang: Lang; now: Date };

/**
 * En brist som en modul lämnar över till en annan, t.ex. från en kontroll till avvikelserna. `subject` är det
 * bristen gäller i en tredje modul, t.ex. leverantören vid en leverans.
 */
export type Issue = { text: string; place: { id: string; name: string } | null; reporterName: string; source: "qr" | "app"; photos: { type: ImageType; data: Uint8Array }[]; subject?: SubjectRef | null };
/** Vad bristen blev: modulens nyckel, radens id och en kort text att visa, t.ex. "Ärende 12". */
export type IssueRef = { kind: string; id: string; label: string };

/** Något med datum som en modul visar i Året, t.ex. en kontroll. Datum som ÅÅÅÅ-MM-DD. */
export type ScheduledItem = { key: string; name: string; detail: string; owner: string | null; nextAt: string; href: string };

/** Det i en modul som en annan moduls rader kan gälla, t.ex. leverantörerna på en avvikelse. */
export type Subjects = { label: string; none: string; items: { id: string; name: string }[] };
/**
 * Det en modul har som andra modulers rader kan hänvisa till, utöver det de gäller: riskerna i riskregistret,
 * som en avvikelse kan kopplas till. `href` är sidan där de sköts, och `ask` frågan som ställs efter en
 * koppling ("Behöver risken bedömas om?").
 */
export type References = Subjects & { title: string; href: string; ask: string; open: string };
/** Det ett ärende gäller i en annan modul: modulens nyckel, radens id och namnet. */
export type SubjectRef = { kind: string; id: string; name: string };
/** En rad i en modul som gäller något i en annan, t.ex. en avvikelse om en leverantör. Dagen som ÅÅÅÅ-MM-DD. */
export type LinkedRow = { subjectId: string; id: string; title: string; detail: string; href: string; day: string; open: boolean };
/**
 * `words` byter orden när raderna inte är ärenden som är öppna eller klara, t.ex. leveranser med eller utan
 * anmärkning: raden i listan och tipset vid bedömningen (med {n} och {open}, räknat på det senaste året), och
 * de två lägena.
 */
export type Linked = { title: string; empty: string; add: { label: string; href: (subjectId: string) => string }; rows: LinkedRow[]; words?: { line: string; hint: string; open: string; closed: string } };

/**
 * Underlag som en modul visar för ett krav (docs/revision.md): läget just nu, en mening om det och var i
 * appen det finns. `ok` = i ordning, `review` = se över, `missing` = brist.
 */
export type EvidenceStatus = "ok" | "review" | "missing";
export type Evidence = { key: string; status: EvidenceStatus; text: string; href: string };
export type EvidenceContext = { lang: Lang; warnDays: number; pack: string };

/** Ett underlag, kort skrivet: `ev("workenv.policy", "ok", "Policyn är fastställd.", "/workenv")`. */
export function ev(key: string, status: EvidenceStatus, text: string, href: string): Evidence {
  return { key, status, text, href };
}

/**
 * En fil i revisionsmappen (docs/revision.md): ett blad med rubriker och rader. `from` och `to` är periodens
 * första och sista dag (ÅÅÅÅ-MM-DD).
 */
export type ExportFile = { name: string; columns: SheetColumn[]; rows: Cell[][] };
export type ExportContext = { lang: Lang; from: string; to: string; warnDays: number; pack: string };

/** Rubrikerna i en fil, skrivna som en text med | emellan, med kolumnernas bredd. */
export function exportColumns(titles: string, widths: number[] = []): SheetColumn[] {
  return titles.split("|").map((title, i) => ({ title, width: widths[i] ?? 20 }));
}

/**
 * Perioden som ett villkor på en tidpunkt i databasen: från första dagen till och med den sista, i svensk
 * tid. Fungerar också för dagar som är sparade utan klockslag.
 */
export function exportRange(ctx: { from: string; to: string }): { gte: Date; lt: Date } {
  return { gte: dayStart(ctx.from), lt: dayStart(toIso(new Date(fromIso(ctx.to).getTime() + 86_400_000))) };
}

/** En tidpunkt som dag i en cell (svensk tid), eller tomt. */
export function exportDay(d: Date | null | undefined): Date | null {
  return d ? fromIso(dayKey(d)) : null;
}

/** En rad i papperskorgen (docs/papperskorg.md): det som togs bort, när och av vem. */
export type TrashItem = { id: string; title: string; detail: string; deletedAt: Date; deletedByName: string | null };

export type ModuleHooks = {
  /**
   * Körs i samma ändring när modulen slås på: lägger in det modulen behöver för att börja (t.ex. förslag
   * på typer). `content` är modulens del av företagets branschpaket, om paketet har någon.
   */
  onEnable?: (db: Db, lang: Lang, content?: unknown) => Promise<void>;
  /** Det modulen vill ha överst på översikten (högst ett par saker; översikten visar tre totalt). */
  todo?: (ctx: HookContext) => Promise<TodoItem[]>;
  /** Siffran vid modulens menyval. */
  badge?: (ctx: HookContext) => Promise<{ count: number; label: string; hot: boolean } | null>;
  /** Modulens egen del av översikten, under "Gör det här först". */
  section?: (ctx: HookContext) => Promise<ReactNode>;
  /** Meningen och fältens namn i ändringsloggen för modulens tabeller. */
  audit?: (entry: AuditEntry, lang: Lang) => ModuleAudit | null;
  /**
   * Tar emot en brist från en annan modul och gör den till sitt eget (avvikelserna gör ett ärende). Körs i
   * den andra modulens ändring. Finns ingen påslagen modul som tar emot blir bristen en vanlig åtgärd.
   */
  receiveIssue?: (db: Db, issue: Issue, lang: Lang) => Promise<IssueRef>;
  /** Har modulen något att göra på den här platsen just nu? Utan kroken: alltid (docs/platser.md). */
  placeAvailable?: (place: { id: string; unitId: string }) => Promise<boolean>;
  /** Det modulen har med datum, som Året visar under sina egna aktiviteter när båda är på. */
  scheduled?: (ctx: HookContext) => Promise<{ title: string; items: ScheduledItem[] } | null>;
  /**
   * Det modulen har med datum som någon ansvarar för, till påminnelserna via e-post
   * (docs/paminnelser.md). Körs inom enheten. Bara titlar och datum, aldrig fritext från en rapport.
   */
  due?: (lang: Lang) => Promise<DueItem[]>;
  /**
   * Vilka av modulens uppgifter (`facts` i module.ts) som stämmer just nu, till Kom igång-guiden
   * (docs/guiden.md). Körs inom enheten.
   */
  facts?: () => Promise<string[]>;
  /**
   * Det modulen har som andra modulers rader kan gälla (docs/moduler.md): leverantörerna, som en avvikelse
   * kan gälla. Körs inom enheten. Kopplingen finns bara när båda modulerna är på.
   */
  subjects?: (lang: Lang) => Promise<Subjects | null>;
  /** Det modulen har som andra modulers rader kan hänvisa till (se `References`). Körs inom enheten. */
  references?: (lang: Lang) => Promise<References | null>;
  /** Modulens rader som gäller något i modulen `kind`, t.ex. avvikelserna om leverantörer. Körs inom enheten. */
  linked?: (kind: string, lang: Lang) => Promise<Linked | null>;
  /**
   * Underlaget modulen har just nu (`evidence` i module.ts), till kravlistorna (docs/revision.md). Körs inom
   * enheten. Modulen svarar alltid för allt sitt underlag: saknas något är det en brist.
   */
  evidence?: (ctx: EvidenceContext) => Promise<Evidence[]>;
  /**
   * Modulens uppgifter för en period, till revisionsmappen (docs/revision.md): en eller ett par filer med
   * det en revisor frågar efter. Körs inom enheten.
   */
  exports?: (ctx: ExportContext) => Promise<ExportFile[]>;
  /**
   * Det modulen kan kopiera till företagets andra enheter (docs/grunden.md, Gemensamma underlag). `read`
   * körs inom enheten det kopieras från, och `write` i en ändring på enheten det kopieras till. Det som
   * redan finns där skrivs aldrig över: `write` svarar med hur mycket som lades till och hur mycket som fanns.
   */
  share?: {
    read: (lang: Lang) => Promise<{ label: string; detail: string; data: unknown } | null>;
    write: (db: Db, data: unknown, by: { id: string; name: string }, lang: Lang) => Promise<{ added: number; skipped: number }>;
  };
  /**
   * Modulens del av papperskorgen (docs/papperskorg.md). Allt körs inom enheten och ser det som är borttaget
   * (`withTrash`). `list` är det som ligger där nu, `restore` lägger tillbaka en rad, och `purge` tar bort
   * det som togs bort före `before` för gott och svarar med filerna som ska bort ur fillagringen.
   */
  trash?: {
    list: (lang: Lang) => Promise<TrashItem[]>;
    restore: (db: Db, id: string) => Promise<boolean>;
    purge: (db: Db, before: Date) => Promise<string[]>;
  };
  /** Modulens exempel i demoföretaget. */
  demo?: (db: Db, ids: DemoIds) => Promise<void>;
};
