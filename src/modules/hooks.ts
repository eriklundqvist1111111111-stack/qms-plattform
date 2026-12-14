/**
 * Det en modul kan haka in i grunden (docs/moduler.md). Varje modul lägger sina krokar i sin egen mapp
 * (`src/modules/<nyckel>/hooks.tsx`), och listan finns i `src/modules/hook-registry.ts`. Krokarna körs
 * bara för moduler som är påslagna.
 */
import type { ReactNode } from "react";
import type { Db } from "@/core/audit";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import type { SessionUser } from "@/core/auth";
import type { DemoIds } from "@/core/demo";
import type { Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";

export type HookContext = { user: SessionUser; lang: Lang; now: Date };

export type ModuleHooks = {
  /** Körs i samma ändring när modulen slås på: lägger in det modulen behöver för att börja (t.ex. förslag på typer). */
  onEnable?: (db: Db, lang: Lang) => Promise<void>;
  /** Det modulen vill ha överst på översikten (högst ett par saker; översikten visar tre totalt). */
  todo?: (ctx: HookContext) => Promise<TodoItem[]>;
  /** Siffran vid modulens menyval. */
  badge?: (ctx: HookContext) => Promise<{ count: number; label: string; hot: boolean } | null>;
  /** Modulens egen del av översikten, under "Gör det här först". */
  section?: (ctx: HookContext) => Promise<ReactNode>;
  /** Meningen och fältens namn i ändringsloggen för modulens tabeller. */
  audit?: (entry: AuditEntry, lang: Lang) => ModuleAudit | null;
  /** Modulens exempel i demoföretaget. */
  demo?: (db: Db, ids: DemoIds) => Promise<void>;
};
