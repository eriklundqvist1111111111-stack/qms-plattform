import { describe, expect, it } from "vitest";
import { dayKey, dayParts, formatDay, formatStamp, formatToday, isOverdue, parseDay } from "../format";
import { canReadLog, canWrite, isAdmin, ROLES } from "../roles";

describe("rollerna", () => {
  it("läsaren ser allt men ändrar inget", () => {
    expect(ROLES.filter(canWrite)).toEqual(["ADMIN", "STAFF", "SAFETY_REP"]);
    expect(canReadLog("READER")).toBe(true);
  });

  it("bara den ansvariga sköter användare och moduler", () => {
    expect(ROLES.filter(isAdmin)).toEqual(["ADMIN"]);
  });

  it("personal och skyddsombud läser inte ändringsloggen", () => {
    expect(ROLES.filter(canReadLog)).toEqual(["ADMIN", "READER"]);
  });
});

describe("datum", () => {
  const now = new Date("2026-12-14T09:00:00Z");

  it("skrivs på appens språk, med år när det inte är i år", () => {
    expect(formatDay(new Date("2026-12-05T11:00:00Z"), now, "sv")).toBe("5 dec");
    expect(formatDay(new Date("2026-12-05T11:00:00Z"), now, "en")).toBe("5 Dec");
    expect(formatDay(new Date("2027-01-06T11:00:00Z"), now, "sv")).toBe("6 jan 2027");
    expect(formatToday(now, "sv")).toBe("Måndag 14 december");
    expect(formatToday(now, "en")).toBe("Monday 14 December");
  });

  it("räknas i svensk tid", () => {
    // 23.30 UTC är redan nästa dag i Sverige.
    expect(dayKey(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-15");
    expect(formatStamp(new Date("2026-12-14T12:01:00Z"))).toBe("2026-12-14 13:01");
  });

  it("försenad först dagen efter", () => {
    expect(isOverdue(new Date("2026-12-14T11:00:00Z"), now)).toBe(false);
    expect(isOverdue(new Date("2026-12-13T11:00:00Z"), now)).toBe(true);
    expect(isOverdue(null, now)).toBe(false);
  });

  it("läser datumfält", () => {
    expect(dayKey(parseDay("2026-12-23")!)).toBe("2026-12-23");
    expect(parseDay("23/12")).toBeNull();
    expect(parseDay("")).toBeNull();
  });
});

describe("datumrutan", () => {
  it("visar månaden kort och dagen", () => {
    expect(dayParts(new Date("2027-01-06T11:00:00Z"), "sv")).toEqual({ month: "JAN", day: "6" });
    expect(dayParts(new Date("2026-12-23T11:00:00Z"), "en")).toEqual({ month: "DEC", day: "23" });
  });
});
