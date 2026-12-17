import { describe, expect, it } from "vitest";
import { isExtended, levelOf, levelsOf, withLevel } from "../levels";

describe("nivåer", () => {
  it("allt är Enkel tills något annat är sparat", () => {
    expect(levelsOf(null)).toEqual({});
    expect(levelOf({ levels: {} }, "reports")).toBe("simple");
    expect(levelOf({ levels: levelsOf({ reports: "extended" }) }, "reports")).toBe("extended");
    expect(isExtended({ levels: { reports: "extended" } }, "documents")).toBe(false);
  });

  it("det som inte är känt i det sparade räknas som Enkel", () => {
    expect(levelsOf({ reports: "extended", documents: "simple", risks: "max", "Dålig nyckel": "extended", x: "extended", n: 1 })).toEqual({ reports: "extended" });
    for (const raw of ["extended", ["reports"], 3, undefined]) expect(levelsOf(raw)).toEqual({});
  });

  it("bara det som inte är Enkel sparas", () => {
    expect(withLevel({}, "reports", "extended")).toEqual({ reports: "extended" });
    expect(withLevel({ reports: "extended" }, "documents", "extended")).toEqual({ reports: "extended", documents: "extended" });
    expect(withLevel({ reports: "extended", documents: "extended" }, "reports", "simple")).toEqual({ documents: "extended" });
    expect(withLevel({ reports: "extended" }, "reports", "simple")).toBeNull();
    expect(withLevel({}, "reports", "simple")).toBeNull();
  });
});
