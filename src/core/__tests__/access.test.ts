import { describe, expect, it } from "vitest";
import { accessOf, canSee, levelFor, roleIn, withLevel, type AccessMap } from "../access";

describe("behörighet per roll och modul", () => {
  it("utan något sparat gäller det som alltid har gällt", () => {
    expect(["ADMIN", "STAFF", "SAFETY_REP", "READER"].map((r) => levelFor(r as "ADMIN", "reports", {}))).toEqual(["write", "write", "write", "read"]);
    expect(roleIn("STAFF", "reports", {})).toBe("STAFF");
  });

  it("den ansvariga har alltid allt, och en läsare kan aldrig få arbeta", () => {
    const access = { ADMIN: { reports: "none" }, READER: { reports: "write" }, STAFF: { reports: "none" } } as unknown as AccessMap;
    expect(levelFor("ADMIN", "reports", access)).toBe("write");
    expect(levelFor("READER", "reports", access)).toBe("read");
    expect(levelFor("STAFF", "reports", access)).toBe("none");
    expect([canSee("STAFF", "reports", access), canSee("STAFF", "checks", access)]).toEqual([false, true]);
    expect(withLevel({}, "READER", "reports", "write")).toBeNull();
    expect(withLevel({}, "ADMIN", "reports", "none")).toBeNull();
    expect(withLevel({}, "STAFF", "reports", "allt" as "none")).toBeNull();
  });

  it("den som bara får se en modul är en läsare där, men inte i de andra", () => {
    const access: AccessMap = { STAFF: { documents: "read" } };
    expect([roleIn("STAFF", "documents", access), roleIn("STAFF", "reports", access), roleIn("ADMIN", "documents", access), roleIn("SAFETY_REP", "documents", access)]).toEqual(["READER", "STAFF", "ADMIN", "SAFETY_REP"]);
  });

  it("bara det som är ändrat sparas, och går man tillbaka till det från början försvinner det", () => {
    let access = withLevel({}, "STAFF", "suppliers", "none")!;
    access = withLevel(access, "STAFF", "documents", "read")!;
    access = withLevel(access, "READER", "suppliers", "none")!;
    expect(access).toEqual({ STAFF: { suppliers: "none", documents: "read" }, READER: { suppliers: "none" } });
    access = withLevel(access, "STAFF", "suppliers", "write")!;
    access = withLevel(access, "READER", "suppliers", "read")!;
    expect(access).toEqual({ STAFF: { documents: "read" } });
    expect(withLevel(access, "STAFF", "documents", "write")).toEqual({});
  });

  it("det som är sparat kontrolleras: okända roller, nycklar och nivåer tas bort", () => {
    expect(accessOf(null)).toEqual({});
    expect(accessOf(["STAFF"])).toEqual({});
    expect(accessOf({ STAFF: { reports: "none", "Inte En Nyckel": "none", checks: "allt" }, ADMIN: { reports: "none" }, CHEF: { reports: "read" }, READER: "none" })).toEqual({ STAFF: { reports: "none" } });
  });
});
