import { describe, expect, it } from "vitest";
import { needsHelp, sortUnits, totals } from "../units-overview";

const unit = (name: string, urgent: number, open: number, late = 0) => ({ name, urgent, open, late });

describe("alla enheter på en sida", () => {
  it("de som behöver hjälp står först: mest som brådskar, sedan flest öppna åtgärder, sedan namnet", () => {
    const units = [unit("Linden", 0, 2), unit("Eken", 0, 2), unit("Ängen", 2, 1, 1), unit("Björken", 1, 9, 1), unit("Asken", 0, 5)];
    expect(sortUnits(units).map((u) => u.name)).toEqual(["Ängen", "Björken", "Asken", "Eken", "Linden"]);
    // Listan som skickades in ändras inte.
    expect(units[0]!.name).toBe("Linden");
  });

  it("en enhet behöver hjälp när något brådskar där", () => {
    expect([needsHelp(unit("A", 0, 12)), needsHelp(unit("B", 1, 0))]).toEqual([false, true]);
  });

  it("summan räknas över enheterna", () => {
    expect(totals([unit("A", 2, 3, 1), unit("B", 0, 4), unit("C", 1, 1, 1)])).toEqual({ units: 3, help: 2, urgent: 3, late: 2, open: 8 });
    expect(totals([])).toEqual({ units: 0, help: 0, urgent: 0, late: 0, open: 0 });
  });
});
