/**
 * Det modulerna lägger in när de slås på, per nyckel. Ligger för sig, utan något som bara går att köra i
 * appen, så att skript (nytt företag, demon) kan använda det. Sidorna använder samma funktioner genom
 * krokarna (hook-registry.ts).
 */
import type { Db } from "@/core/audit";
import type { Lang } from "@/core/i18n";
import { onEnable as documents } from "./documents/setup";

export const ON_ENABLE: Record<string, (db: Db, lang: Lang, content?: unknown) => Promise<void>> = { documents };
