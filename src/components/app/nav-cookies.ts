/**
 * Menyns kakor. De ligger för sig, utanför menyns egen fil: den körs i webbläsaren, och det servern hämtar
 * därifrån är inte texten utan en hänvisning. Då hittade servern aldrig kakan.
 */

/** Kakan som minns om menyn är hopfälld, så att den ritas rätt direkt från servern. */
export const NAV_COOKIE = "qms_nav";
/**
 * På smal skärm är menyn hopfälld bakom en knapp, och fälls ihop igen vid varje sidbyte. Med den här kakan
 * satt till "open" står den utfälld. Den sätts bara av webbläsartesterna (playwright.config.ts), som klickar
 * i menyn på nästan varje sida; menyknappen har ett eget test.
 */
export const MENU_COOKIE = "qms_menu";
