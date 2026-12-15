import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { placeholders } from "@/core/i18n";
import { contentProblems, type SuppliersContent } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { certSchema, countLinked, firstError, nextReview, reviewSchema, reviewState, supplierSchema, verdictLabel, verdictTone } from "../rules";

const m = messages.sv;
const c = DEFAULT_CONTENT;
const today = "2026-12-15";
const keys = c.review.map((p) => p.key);

describe("modulens innehåll", () => {
  it("är i ordning: fyra förslag på intyg och fem punkter i bedömningen, på båda språken", () => {
    expect(contentProblems(c)).toEqual([]);
    expect(c.certs.map((x) => x.key)).toEqual(["avtal", "iso-9001", "iso-14001", "forsakring"]);
    expect(keys).toEqual(["kvalitet", "tid", "kontakt", "villkor", "intyg"]);
  });

  it("hittar dubbla nycklar och saknad text", () => {
    const bad: SuppliersContent = { certs: [c.certs[0]!, c.certs[0]!, { key: "x y", name: { sv: "Bara svenska", en: "" } }], review: [{ key: "tid", label: { sv: "Text", en: "" } }] };
    const problems = contentProblems(bad).join("\n");
    for (const part of ["(avtal)", "(x y)", "förslaget x y saknar namn", "punkten tid saknar"]) expect(problems).toContain(part);
    expect(contentProblems({ certs: [], review: [] })).toEqual(["suppliers: bedömningens punkter saknas."]);
  });

  it("texterna har samma platshållare på båda språken", () => {
    for (const key of Object.keys(messages.sv) as (keyof typeof messages.sv)[]) expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.sv[key]));
  });
});

describe("det som skickas in", () => {
  it("en leverantör behöver bara ett namn", () => {
    expect(supplierSchema.parse({ name: "  Stålgrossisten Norr AB " })).toEqual({ name: "Stålgrossisten Norr AB", supplies: "", contact: "", phone: "", email: "", note: "", critical: false, ownerId: "" });
    expect(supplierSchema.parse({ name: "Stål AB", critical: "1", email: "order@stal.example" })).toMatchObject({ critical: true, email: "order@stal.example" });
    const error = (fields: Record<string, unknown>) => {
      const r = supplierSchema.safeParse({ name: "Stål AB", ...fields });
      return r.success ? "" : firstError(r.error, m);
    };
    expect(error({ name: "S" })).toBe(m.errName);
    expect(error({ email: "order@stal" })).toBe(m.errEmail);
    expect(error({ email: "inte en adress" })).toBe(m.errEmail);
  });

  it("ett intyg har ett namn, och ett slutdatum om det finns ett", () => {
    expect(certSchema.parse({ name: "Avtal" })).toEqual({ name: "Avtal", expiresAt: "", location: "" });
    expect(certSchema.parse({ name: "ISO 9001-certifikat", expiresAt: "2028-02-29", location: "Mappen Leverantörer" })).toMatchObject({ expiresAt: "2028-02-29" });
    const bad = certSchema.safeParse({ name: "Avtal", expiresAt: "2027-02-30" });
    expect(bad.success ? "" : firstError(bad.error, m)).toBe(m.errExpiresAt);
    const noName = certSchema.safeParse({ name: "" });
    expect(noName.success ? "" : firstError(noName.error, m)).toBe(m.errCertName);
  });

  it("en bedömning kan inte ligga i framtiden, och en anmärkning behöver en kommentar", () => {
    const schema = reviewSchema(keys, today);
    const error = (fields: Record<string, unknown>) => {
      const r = schema.safeParse({ reviewedAt: today, verdict: "approved", ...fields });
      return r.success ? "" : firstError(r.error, m);
    };
    expect(error({})).toBe("");
    expect(error({ reviewedAt: "2026-12-16" })).toBe(m.errReviewedAt);
    expect(error({ verdict: "kanske" })).toBe(m.errVerdict);
    expect(error({ verdict: undefined })).toBe(m.errVerdict);
    expect(error({ verdict: "remarks" })).toBe(m.errComment);
    expect(error({ verdict: "rejected", comment: "  " })).toBe(m.errComment);
    expect(error({ verdict: "rejected", comment: "Tre sena leveranser." })).toBe("");
    // Bara punkter som finns sparas, i listans ordning.
    expect(schema.parse({ reviewedAt: today, verdict: "approved", checks: ["tid", "påhittad", "kvalitet"] })).toEqual({ reviewedAt: today, verdict: "approved", checks: ["kvalitet", "tid"], comment: "", actionTitle: "" });
  });
});

describe("läget", () => {
  it("en viktig leverantör bedöms en gång om året", () => {
    expect(nextReview("2026-02-28")).toBe("2027-02-28");
    expect(reviewState(true, null, today, 30)).toEqual({ verdict: null, reviewedAt: null, next: null, due: "never" });
    expect(reviewState(true, { reviewedAt: "2026-06-01", verdict: "approved" }, today, 30)).toEqual({ verdict: "approved", reviewedAt: "2026-06-01", next: "2027-06-01", due: "planned" });
    expect(reviewState(true, { reviewedAt: "2026-01-10", verdict: "remarks" }, today, 30)).toMatchObject({ verdict: "remarks", next: "2027-01-10", due: "soon" });
    // Sista dagen räknas inte som försenad.
    expect(reviewState(true, { reviewedAt: "2025-12-15", verdict: "approved" }, today, 30).due).toBe("soon");
    expect(reviewState(true, { reviewedAt: "2025-12-14", verdict: "approved" }, today, 30).due).toBe("late");
  });

  it("övriga leverantörer har inget datum att hålla, men omdömet syns", () => {
    expect(reviewState(false, null, today, 30).due).toBe("none");
    expect(reviewState(false, { reviewedAt: "2020-01-01", verdict: "rejected" }, today, 30)).toEqual({ verdict: "rejected", reviewedAt: "2020-01-01", next: null, due: "none" });
  });

  it("omdömet visas med ord och med en färg som betyder samma sak", () => {
    expect([verdictLabel("approved", m), verdictLabel("remarks", m), verdictLabel("rejected", m)]).toEqual(["Godkänd", "Godkänd med anmärkning", "Inte godkänd"]);
    expect([verdictTone("approved"), verdictTone("remarks"), verdictTone("rejected")]).toEqual(["ok", "warn", "danger"]);
  });

  it("avvikelserna räknas per leverantör: det senaste året, och de som är öppna", () => {
    const rows = [{ day: "2026-12-01", open: true }, { day: "2025-12-15", open: false }, { day: "2025-12-14", open: false }, { day: "2024-03-01", open: true }];
    expect(countLinked(rows, today)).toEqual({ year: 2, open: 2, openYear: 1 });
    expect(countLinked([], today)).toEqual({ year: 0, open: 0, openYear: 0 });
  });
});

describe("ändringsloggen", () => {
  const entry = (tableName: string, operation: AuditEntry["operation"], oldData: unknown, newData: unknown) => ({ tableName, operation, oldData, newData }) as AuditEntry;

  it("säger vad som hände med en leverantör, ett intyg och en bedömning", () => {
    const title = (e: AuditEntry) => hooks.audit!(e, "sv")?.title;
    expect(title(entry("Supplier", "INSERT", null, { name: "Stål AB" }))).toBe("Lade till leverantören Stål AB");
    expect(title(entry("Supplier", "UPDATE", { name: "Stål AB", active: true }, { name: "Stål AB", active: false }))).toBe("Markerade att Stål AB inte används längre");
    expect(title(entry("Supplier", "UPDATE", { name: "Stål AB", active: true }, { name: "Stål AB", active: true, critical: true }))).toBe("Ändrade leverantören Stål AB");
    expect(title(entry("SupplierCert", "INSERT", null, { name: "Avtal", supplierName: "Stål AB" }))).toBe("Lade till Avtal för Stål AB");
    expect(title(entry("SupplierCert", "DELETE", { name: "Avtal", supplierName: "Stål AB" }, null))).toBe("Tog bort Avtal för Stål AB");
    expect(title(entry("SupplierReview", "INSERT", null, { supplierName: "Stål AB", verdict: "remarks" }))).toBe("Bedömde Stål AB: godkänd med anmärkning");
    expect(hooks.audit!(entry("Staff", "INSERT", null, {}), "sv")).toBeNull();
  });

  it("visar bedömningens punkter som text och datum utan klockslag, och gömmer id:n", () => {
    const review = hooks.audit!(entry("SupplierReview", "INSERT", null, {}), "sv")!;
    expect(review.show!("checks", ["tid", "kvalitet"])).toBe("Levererar i tid; Levererar det vi har beställt, med rätt kvalitet");
    expect(review.show!("checks", [])).toBe("–");
    expect(review.show!("reviewedAt", "2026-06-01T00:00:00.000Z")).toBe("2026-06-01");
    expect(review.hidden).toEqual(["supplierId", "supplierName", "doneById", "verdict"]);
    expect(hooks.audit!(entry("SupplierCert", "UPDATE", {}, {}), "sv")!.show!("expiresAt", "2027-03-10T00:00:00.000Z")).toBe("2027-03-10");
    expect(hooks.audit!(entry("Supplier", "UPDATE", {}, {}), "sv")!.hidden).toEqual(["ownerId"]);
  });
});
