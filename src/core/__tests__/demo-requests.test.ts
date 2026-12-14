import { describe, expect, it } from "vitest";
import { demoRequestSchema, requestStatus } from "../demo-requests";

describe("anmälan till demon", () => {
  it("behöver namn, företag och en riktig e-postadress", () => {
    expect(demoRequestSchema.parse({ name: "  Kim Ek ", company: " Lindens Mekaniska ", email: " Kim@Example.SE " })).toEqual({ name: "Kim Ek", company: "Lindens Mekaniska", email: "kim@example.se" });
    expect(demoRequestSchema.safeParse({ name: "K", company: "Lindens", email: "kim@example.se" }).success).toBe(false);
    expect(demoRequestSchema.safeParse({ name: "Kim Ek", company: " ", email: "kim@example.se" }).success).toBe(false);
    expect(demoRequestSchema.safeParse({ name: "Kim Ek", company: "Lindens", email: "kim" }).success).toBe(false);
    expect(demoRequestSchema.safeParse({ name: "Kim Ek", company: "Lindens", email: null }).success).toBe(false);
  });

  it("är ny tills länken är skapad, och länken går ut", () => {
    const now = new Date("2026-12-14T12:00:00Z");
    expect(requestStatus({ tokenHash: null, expiresAt: null }, now)).toBe("new");
    expect(requestStatus({ tokenHash: "h", expiresAt: new Date("2026-12-28T12:00:00Z") }, now)).toBe("active");
    expect(requestStatus({ tokenHash: "h", expiresAt: new Date("2026-12-14T12:00:00Z") }, now)).toBe("expired");
    expect(requestStatus({ tokenHash: "h", expiresAt: new Date("2026-12-01T12:00:00Z") }, now)).toBe("expired");
  });
});
