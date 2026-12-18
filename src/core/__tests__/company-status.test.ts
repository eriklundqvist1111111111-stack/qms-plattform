import { describe, expect, it } from "vitest";
import { endsSoon, matchesFilter, noticeOf, standingOf, type StatusFields } from "../company-status";

const now = new Date("2026-12-16T12:00:00Z");
const day = (n: number) => new Date(Date.UTC(2026, 11, 16 + n));
const c = (over: Partial<StatusFields>): StatusFields => ({ status: "ACTIVE", activeUntil: null, isDemo: false, ...over });

describe("kundens läge", () => {
  it("aktiv, pausad och avslutad är vad ägaren har satt", () => {
    expect(standingOf(c({}), now)).toBe("active");
    expect(standingOf(c({ status: "PAUSED" }), now)).toBe("paused");
    expect(standingOf(c({ status: "CLOSED" }), now)).toBe("closed");
    // Ett datum ändrar inte ett pausat eller avslutat företag.
    expect(standingOf(c({ status: "PAUSED", activeUntil: day(30) }), now)).toBe("paused");
    expect(standingOf(c({ status: "CLOSED", activeUntil: day(30) }), now)).toBe("closed");
  });

  it("prov gäller till och med sista dagen, sedan är företaget pausat", () => {
    expect(standingOf(c({ status: "TRIAL", activeUntil: day(10) }), now)).toBe("trial");
    expect(standingOf(c({ status: "TRIAL", activeUntil: day(0) }), now)).toBe("trial");
    expect(standingOf(c({ status: "TRIAL", activeUntil: day(-2) }), now)).toBe("paused");
    // Prov utan slutdag gäller tills ägaren ändrar.
    expect(standingOf(c({ status: "TRIAL" }), now)).toBe("trial");
  });

  it("en aktiv kund med ett datum är varnad, och pausas när dagen har gått", () => {
    expect(standingOf(c({ activeUntil: day(5) }), now)).toBe("active");
    expect(standingOf(c({ activeUntil: day(0) }), now)).toBe("active");
    expect(standingOf(c({ activeUntil: day(-2) }), now)).toBe("paused");
  });

  it("demoföretagen är alltid aktiva", () => {
    for (const status of ["TRIAL", "PAUSED", "CLOSED"] as const) expect(standingOf(c({ status, isDemo: true, activeUntil: day(-9) }), now)).toBe("active");
    expect(noticeOf(c({ status: "PAUSED", isDemo: true }), now)).toBeNull();
  });

  it("den ansvariga får veta om prov, varning och paus, annars ingenting", () => {
    expect(noticeOf(c({}), now)).toBeNull();
    expect(noticeOf(c({ status: "TRIAL", activeUntil: day(10) }), now)).toEqual({ kind: "trial", until: day(10) });
    expect(noticeOf(c({ status: "TRIAL" }), now)).toEqual({ kind: "trial", until: null });
    expect(noticeOf(c({ activeUntil: day(5) }), now)).toEqual({ kind: "warning", until: day(5) });
    expect(noticeOf(c({ status: "PAUSED" }), now)).toEqual({ kind: "paused", until: null });
    expect(noticeOf(c({ activeUntil: day(-2) }), now)).toEqual({ kind: "paused", until: null });
  });

  it("går ut snart: prov eller avtal som slutar inom trettio dagar, hos den som fungerar som vanligt i dag", () => {
    expect(endsSoon(c({ status: "TRIAL", activeUntil: day(10) }), now)).toBe(true);
    expect(endsSoon(c({ activeUntil: day(29) }), now)).toBe(true);
    expect(endsSoon(c({ activeUntil: day(60) }), now)).toBe(false);
    // Utan datum går inget ut, och den som redan är pausad eller avslutad visas för sig.
    expect(endsSoon(c({}), now)).toBe(false);
    expect(endsSoon(c({ activeUntil: day(-3) }), now)).toBe(false);
    expect(endsSoon(c({ status: "PAUSED", activeUntil: day(5) }), now)).toBe(false);
    expect(endsSoon(c({ status: "CLOSED", activeUntil: day(5) }), now)).toBe(false);
  });

  it("valet i kundlistan: ett läge, det som går ut snart, eller alla", () => {
    const trial = c({ status: "TRIAL", activeUntil: day(10) });
    expect(["all", "soon", "trial", "active", "paused", "closed", "annat"].map((show) => matchesFilter(trial, show, now))).toEqual([true, true, true, false, false, false, true]);
    // Ett prov vars dag har gått räknas som pausat, också i listan.
    const expired = c({ status: "TRIAL", activeUntil: day(-3) });
    expect([matchesFilter(expired, "paused", now), matchesFilter(expired, "trial", now), matchesFilter(expired, "soon", now)]).toEqual([true, false, false]);
  });
});
