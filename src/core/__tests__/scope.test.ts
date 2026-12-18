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
    expect(scopeArgs("Place", "findMany", { where: { source: "example" } }, scope)).toEqual({ where: { source: "example", unitId: "unit-a" } });
    expect(scopeArgs("Place", "count", undefined, scope)).toEqual({ where: { unitId: "unit-a" } });
  });

  it("skriver över en enhet som koden försöker läsa", () => {
    expect(scopeArgs("Place", "findMany", { where: { unitId: "unit-b" } }, scope)).toEqual({ where: { unitId: "unit-a" } });
  });

  it("sätter enheten på nya rader", () => {
    expect(scopeArgs("Place", "create", { data: { title: "A", source: "manual" } }, scope)).toEqual({ data: { title: "A", source: "manual", unitId: "unit-a" } });
  });

  it("stoppar nya rader för en annan enhet", () => {
    expect(() => scopeArgs("Place", "create", { data: { title: "A", source: "manual", unitId: "unit-b" } }, scope)).toThrow(ScopeError);
  });

  it("filtrerar ändringar och stoppar flytt till en annan enhet", () => {
    expect(scopeArgs("Place", "update", { where: { id: "r1" }, data: { title: "B" } }, scope)).toEqual({
      where: { id: "r1", unitId: "unit-a" },
      data: { title: "B" },
    });
    expect(() => scopeArgs("Place", "update", { where: { id: "r1" }, data: { unitId: "unit-b" } }, scope)).toThrow(ScopeError);
  });

  it("utan enhet går det bara att läsa", () => {
    expect(scopeArgs("Place", "findUnique", { where: { id: "x" } }, { unscoped: true })).toEqual({ where: { id: "x" } });
    expect(() => scopeArgs("Place", "create", { data: {} }, { unscoped: true })).toThrow(ScopeError);
  });

  it("rör inte gemensamma tabeller", () => {
    const args = { where: { id: "s" } };
    expect(scopeArgs("Session", "findUnique", args, scope)).toBe(args);
  });

  // Papperskorgen (trash.ts): det som är borttaget syns inte, om inte papperskorgen själv frågar.
  it("döljer det som ligger i papperskorgen, med och utan enhet", () => {
    expect(scopeArgs("Action", "findMany", { where: { source: "manual" } }, { unitId: "unit-a" })).toEqual({ where: { source: "manual", unitId: "unit-a", deletedAt: null } });
    expect(scopeArgs("Report", "updateMany", { where: { id: "r1" }, data: { title: "B" } }, { unitId: "unit-a" })).toEqual({ where: { id: "r1", unitId: "unit-a", deletedAt: null }, data: { title: "B" } });
    expect(scopeArgs("Report", "findFirst", { where: { id: "x" } }, { unscoped: true })).toEqual({ where: { id: "x", deletedAt: null } });
    // Det som hör till en borttagen rad följer med genom sin koppling, utan att ta bort villkor som redan finns.
    expect(scopeArgs("ReportPhoto", "findFirst", { where: { id: "p1" } }, { unitId: "unit-a" })).toEqual({ where: { id: "p1", unitId: "unit-a", AND: [{ report: { deletedAt: null } }] } });
    expect(scopeArgs("DocumentFile", "count", { where: { AND: [{ size: 1 }] } }, { unitId: "unit-a" })).toEqual({ where: { unitId: "unit-a", AND: [{ size: 1 }, { version: { document: { deletedAt: null } } }] } });
    // Papperskorgens egen sida ser allt, men fortfarande bara sin enhet.
    expect(scopeArgs("Document", "findMany", { where: { deletedAt: { not: null } } }, { unitId: "unit-a" }, true)).toEqual({ where: { deletedAt: { not: null }, unitId: "unit-a" } });
    expect(scopeArgs("Action", "findMany", undefined, { unscoped: true }, true)).toBeUndefined();
  });
});
