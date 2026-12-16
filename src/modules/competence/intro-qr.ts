/**
 * Introduktionen via platsens QR-kod (docs/kompetens.md): den som är ny eller vikarie går själv igenom
 * punkterna första dagen, utan inloggning. Bara namnet, dagen och punkterna sparas. Rena funktioner.
 * Hämtat från förskoleappens lista för vikarier och kök-appens Första passet.
 */
import { z } from "zod";
import type { Lang } from "@/core/i18n";
import type { IntroPoint } from "./content";

/** Högst så här många introduktioner per enhet och timme, mot skräp om koden har spridits. */
export const QR_MAX_PER_HOUR = 20;

/**
 * Det mobilen skickar: namnet och vilka punkter som är bockade. Vilka punkter som finns kommer från
 * servern (`keys`), aldrig från mobilen. Alla ska vara bockade.
 */
export const introRunSchema = (keys: string[]) =>
  z.object({
    name: z.string().trim().min(2, "errQrName").max(60, "errQrName"),
    checks: z.array(z.string()).max(80).refine((c) => keys.every((k) => c.includes(k)), "errQrChecks"),
  });

/** Punkterna som de visas och sparas, på enhetens språk. */
export function introLabels(points: IntroPoint[], lang: Lang): { key: string; label: string }[] {
  return points.map((p) => ({ key: p.key, label: p.text[lang] }));
}
