/**
 * Alla moduler, i den ordning de står i menyn och på sidan Moduler (docs/moduler.md). En ny modul läggs
 * till här. Grunden (src/core) importerar aldrig härifrån: sidorna skickar listan till grundens regler.
 */
import type { ModuleDef } from "@/core/modules";
import { example } from "./example/module";

export const MODULES: ModuleDef[] = [example];
