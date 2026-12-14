import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { SCOPED_MODELS, SHARED_MODELS } from "../scoped-models";
import { ScopeError, scopeArgs } from "../scope";

const scope = { unitId: "unit-a" };

describe("spärren för enheter", () => {
  it("listan över enhetens tabeller stämmer med databasen", () => {
    for (const m of Prisma.dmmf.datamodel.models) {
      // Ändringsloggen har en enhet som kan vara tom (hela företaget) och läses bara genom audit-store.ts.
      const hasUnit = m.fields.some((f) => f.name === "unitId" && f.isRequired);
      expect(hasUnit ? SCOPED_MODELS.has(m.name) : SHARED_MODELS.has(m.name), m.name).toBe(true);
    }
  });

  it("filtrerar läsningar på enheten", () => {
    expect(scopeArgs("Action", "findMany", { where: { source: "example" } }, scope)).toEqual({ where: { source: "example", unitId: "unit-a" } });
    expect(scopeArgs("Action", "count", undefined, scope)).toEqual({ where: { unitId: "unit-a" } });
  });

  it("skriver över en enhet som koden försöker läsa", () => {
    expect(scopeArgs("Action", "findMany", { where: { unitId: "unit-b" } }, scope)).toEqual({ where: { unitId: "unit-a" } });
  });

  it("sätter enheten på nya rader", () => {
    expect(scopeArgs("Action", "create", { data: { title: "A", source: "manual" } }, scope)).toEqual({ data: { title: "A", source: "manual", unitId: "unit-a" } });
  });

  it("stoppar nya rader för en annan enhet", () => {
    expect(() => scopeArgs("Action", "create", { data: { title: "A", source: "manual", unitId: "unit-b" } }, scope)).toThrow(ScopeError);
  });

  it("filtrerar ändringar och stoppar flytt till en annan enhet", () => {
    expect(scopeArgs("Action", "update", { where: { id: "r1" }, data: { title: "B" } }, scope)).toEqual({
      where: { id: "r1", unitId: "unit-a" },
      data: { title: "B" },
    });
    expect(() => scopeArgs("Action", "update", { where: { id: "r1" }, data: { unitId: "unit-b" } }, scope)).toThrow(ScopeError);
  });

  it("utan enhet går det bara att läsa", () => {
    expect(scopeArgs("Action", "findUnique", { where: { id: "x" } }, { unscoped: true })).toEqual({ where: { id: "x" } });
    expect(() => scopeArgs("Action", "create", { data: {} }, { unscoped: true })).toThrow(ScopeError);
  });

  it("rör inte gemensamma tabeller", () => {
    const args = { where: { id: "s" } };
    expect(scopeArgs("Session", "findUnique", args, scope)).toBe(args);
  });
});
