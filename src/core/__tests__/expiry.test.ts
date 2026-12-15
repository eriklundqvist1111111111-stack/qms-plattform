import { describe, expect, it } from "vitest";
import { expiryChip, expiryCounts, expiryStatus, expiryText, EXPIRY_TONE, isValid } from "../expiry";
import { MESSAGES } from "../i18n";

const m = MESSAGES.sv.expiry;
const today = "2026-12-15";

describe("något som gäller till en viss dag", () => {
  it("gäller, går ut snart, har gått ut eller gäller tills vidare", () => {
    expect(expiryStatus("2027-06-01", today, 30)).toEqual({ kind: "valid", days: 168 });
    expect(expiryStatus("2027-01-14", today, 30)).toEqual({ kind: "soon", days: 30 });
    expect(expiryStatus("2027-01-15", today, 30).kind).toBe("valid");
    // Sista dagen räknas som giltig: det går ut först dagen efter.
    expect(expiryStatus(today, today, 30)).toEqual({ kind: "soon", days: 0 });
    expect(expiryStatus("2026-12-14", today, 30)).toEqual({ kind: "expired", days: -1 });
    expect(expiryStatus(null, today, 30)).toEqual({ kind: "open", days: null });
  });

  it("bara det som har gått ut slutar gälla", () => {
    expect(["2027-06-01", "2026-12-20", "2026-12-01", null].map((d) => isValid(expiryStatus(d, today, 30)))).toEqual([true, true, false, true]);
  });

  it("läget visas med ord, inte bara färg", () => {
    const of = (d: string | null) => expiryStatus(d, today, 30);
    expect([of("2027-06-01"), of("2026-12-20"), of("2026-12-01"), of(null)].map((e) => expiryChip(e, m))).toEqual(["Gäller", "Går ut snart", "Har gått ut", "Gäller"]);
    expect(expiryText(of("2027-06-01"), "1 juni 2027", m)).toBe("Gäller till 1 juni 2027");
    expect(expiryText(of("2026-12-20"), "20 dec", m)).toBe("Går ut 20 dec");
    expect(expiryText(of("2026-12-01"), "1 dec", m)).toBe("Gick ut 1 dec");
    expect(expiryText(of(null), "", m)).toBe("Gäller tills vidare");
    expect(EXPIRY_TONE.expired).toBe("danger");
  });

  it("räknar antal per läge", () => {
    expect(expiryCounts(["2027-06-01", "2026-12-20", "2026-12-01", "2026-11-01", null].map((d) => expiryStatus(d, today, 30)))).toEqual({ valid: 1, soon: 1, expired: 2, open: 1 });
  });
});
