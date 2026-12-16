import { describe, expect, it } from "vitest";
import { cleanMessage, cleanPlace, cleanStack, fingerprintOf, isControlFlow, jobState, MESSAGE_MAX, scrub } from "../alarm-rules";

describe("larmens regler", () => {
  it("tar bort e-postadresser, id:n och långa nummer ur det som sparas", () => {
    expect(scrub("Unique constraint failed for rut.rektor@exempel.se")).toBe("Unique constraint failed for ‹e-post›");
    expect(scrub("No Document found with id cmb1x2y3z4a5b6c7d8e9f0g1h")).toBe("No Document found with id ‹id›");
    expect(scrub("Personnummer 198001011234 saknas")).toBe("Personnummer ‹nummer› saknas");
    expect(scrub("Kunde inte läsa fältet title på rad 12")).toBe("Kunde inte läsa fältet title på rad 12");
    expect(cleanMessage("  Fel \n på   flera rader ")).toBe("Fel på flera rader");
    expect(cleanMessage("x".repeat(19) + " " + "y ".repeat(600)).length).toBe(MESSAGE_MAX);
    expect(cleanMessage("")).toBe("(inget meddelande)");
  });

  it("sparar bara de översta raderna i spåret", () => {
    const stack = ["Error: Aj", ...Array.from({ length: 20 }, (_, i) => `    at steg${i} (fil.js:${i}:1)`)].join("\n");
    const clean = cleanStack(stack);
    expect(clean.split("\n")).toHaveLength(8);
    expect(clean).not.toContain("Error: Aj");
    expect(cleanStack(undefined)).toBe("");
  });

  it("platsen sparas som mönster: från servern som den är, från webbläsaren utan id:n och koder", () => {
    expect(cleanPlace("/app/(app)/(documents)/documents/[id]/page")).toBe("/(app)/(documents)/documents/[id]");
    expect(cleanPlace("/api/cron/daily/route")).toBe("/api/cron/daily");
    expect(cleanPlace("/owner")).toBe("/owner");
    // Från webbläsaren kommer den riktiga adressen.
    expect(cleanPlace("/documents/cmb1x2y3z4a5b6c7d8e9f0g1h?flik=2", true)).toBe("/documents/[...]");
    expect(cleanPlace("/r/k7fqzw", true)).toBe("/r/[...]");
    expect(cleanPlace("/fix/enLangHemligNyckel", true)).toBe("/fix/[...]");
    expect(cleanPlace("/settings/places", true)).toBe("/settings/places");
    expect(cleanPlace("/compliance/management-review", true)).toBe("/compliance/management-review");
    expect(cleanPlace("", true)).toBe("/");
  });

  it("samma fel känns igen även när siffrorna i meddelandet skiljer", () => {
    const a = fingerprintOf("render", "/documents/[id]", "Rad 12 saknas");
    expect(fingerprintOf("render", "/documents/[id]", "Rad 3456 saknas")).toBe(a);
    expect(fingerprintOf("action", "/documents/[id]", "Rad 12 saknas")).not.toBe(a);
    expect(fingerprintOf("render", "/plan", "Rad 12 saknas")).not.toBe(a);
    expect(fingerprintOf("render", "/documents/[id]", "Något annat")).not.toBe(a);
  });

  it("omdirigering och sidan finns inte räknas inte som fel", () => {
    expect(isControlFlow(Object.assign(new Error("x"), { digest: "NEXT_REDIRECT;replace;/login;307;" }))).toBe(true);
    expect(isControlFlow(Object.assign(new Error("x"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }))).toBe(true);
    expect(isControlFlow(Object.assign(new Error("x"), { digest: "1234567890" }))).toBe(false);
    expect(isControlFlow(new Error("x"))).toBe(false);
    expect(isControlFlow("text")).toBe(false);
  });

  it("morgonkörningen: aldrig, bra, sen och fel", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    const ago = (h: number) => new Date(now.getTime() - h * 3_600_000);
    expect(jobState(null, now)).toBe("never");
    expect(jobState({ lastOkAt: null, lastFailAt: null }, now)).toBe("never");
    expect(jobState({ lastOkAt: ago(6), lastFailAt: null }, now)).toBe("ok");
    expect(jobState({ lastOkAt: ago(27), lastFailAt: null }, now)).toBe("late");
    expect(jobState({ lastOkAt: ago(30), lastFailAt: ago(6) }, now)).toBe("failed");
    expect(jobState({ lastOkAt: ago(6), lastFailAt: ago(30) }, now)).toBe("ok");
    expect(jobState({ lastOkAt: null, lastFailAt: ago(1) }, now)).toBe("failed");
  });
});
