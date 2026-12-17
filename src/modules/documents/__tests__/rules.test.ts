import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { addMonths, dateStatus, daysBetween, isIsoDate, todayIso } from "@/core/dates";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { canApprove, directVersion, keepLabel, keepUntil, withdrawSchema, effectiveDay, isReader, isScheduled, isUpcoming, compareVersions, docStatus, documentSchema, draftSchema, firstError, isCurrent, isPending, monthsLabel, nextVersion, returnSchema, stageLabel, versionSchema } from "../rules";

const m = messages.sv;

describe("datum", () => {
  it("lägger till månader, och stannar på månadens sista dag", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2026-12-14", 12)).toBe("2027-12-14");
    expect(addMonths("2026-12-14", -12)).toBe("2025-12-14");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });

  it("känner igen riktiga datum", () => {
    expect(isIsoDate("2026-12-14")).toBe(true);
    for (const bad of ["2026-02-30", "14/12/2026", "2026-12-14T10:00", ""]) expect(isIsoDate(bad), bad).toBe(false);
  });

  it("räknar dagar, och i dag i svensk tid", () => {
    expect(daysBetween("2026-12-14", "2026-12-24")).toBe(10);
    expect(daysBetween("2026-12-14", "2026-12-02")).toBe(-12);
    // 23.30 UTC är redan nästa dag i Sverige.
    expect(todayIso(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-15");
  });

  it("försenat, snart inom varningstiden, annars planerat", () => {
    expect(dateStatus("2026-12-13", "2026-12-14", 30)).toEqual({ kind: "late", days: -1 });
    expect(dateStatus("2026-12-14", "2026-12-14", 30)).toEqual({ kind: "soon", days: 0 });
    expect(dateStatus("2027-01-13", "2026-12-14", 30)).toEqual({ kind: "soon", days: 30 });
    expect(dateStatus("2027-01-14", "2026-12-14", 30)).toEqual({ kind: "planned", days: 31 });
  });
});

describe("dokumentens regler", () => {
  it("läget står alltid med ett ord", () => {
    expect(docStatus("2026-12-02", false, "2026-12-14", 30, m)).toMatchObject({ kind: "late", tone: "danger", label: "Försenad", days: -12 });
    expect(docStatus("2026-12-14", false, "2026-12-14", 30, m)).toMatchObject({ kind: "soon", tone: "brand", label: "I dag" });
    expect(docStatus("2026-12-21", false, "2026-12-14", 30, m)).toMatchObject({ kind: "soon", label: "Inom 7 dagar" });
    expect(docStatus("2027-06-01", false, "2026-12-14", 30, m)).toMatchObject({ kind: "planned", tone: "neutral", label: "Planerad" });
    // En ersatt version är aldrig försenad.
    expect(docStatus("2020-01-01", true, "2026-12-14", 30, m)).toMatchObject({ kind: "obsolete", label: "Ersatt" });
    expect(docStatus("2026-12-21", false, "2026-12-14", 30, messages.en).label).toBe("Within 7 days");
  });

  it("jämför versionsnummer som siffror", () => {
    expect(compareVersions("2", "10")).toBeLessThan(0);
    expect(compareVersions("1.10", "1.2")).toBeGreaterThan(0);
    expect(compareVersions("3", "3")).toBe(0);
    expect(compareVersions("1.2", "1.2.1")).toBeLessThan(0);
    expect(compareVersions("B", "A")).toBeGreaterThan(0);
  });

  it("föreslår nästa versionsnummer", () => {
    expect(nextVersion("3")).toBe("4");
    expect(nextVersion("1.9")).toBe("1.10");
    expect(nextVersion("A")).toBe("");
  });

  it("skriver giltighetstiden", () => {
    expect([6, 12, 24].map((n) => monthsLabel(n, m))).toEqual(["6 månader", "1 år", "2 år"]);
    expect(monthsLabel(36, messages.en)).toBe("3 years");
  });

  it("kontrollerar det som skickas in, med fel på appens språk", () => {
    const ok = documentSchema.parse({ code: " rut-012 ", title: "Kalibrering", areaId: "a", typeId: "t" });
    expect(ok).toMatchObject({ code: "RUT-012", ownerId: "", location: "" });
    const bad = documentSchema.safeParse({ code: "", title: "x", areaId: "a", typeId: "t" });
    expect(bad.success ? "" : firstError(bad.error, m)).toBe("Skriv ett ID-nummer.");
    const date = versionSchema.safeParse({ version: "1", signedAt: "2026-02-30", validMonths: "12" });
    expect(date.success ? "" : firstError(date.error, messages.en)).toBe("Fill in the date the version was signed.");
    const months = versionSchema.safeParse({ version: "1", signedAt: "2026-02-20", validMonths: "13" });
    expect(months.success ? "" : firstError(months.error, m)).toBe("Välj hur länge versionen gäller.");
    expect(versionSchema.parse({ version: "2", signedAt: "2026-02-20", validMonths: "24" }).validMonths).toBe(24);
  });
});

describe("dokumenten i ändringsloggen", () => {
  const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown, context: unknown = null): AuditEntry => ({ tableName, operation, oldData, newData, context });

  it("ett nytt dokument, med namn i stället för id", () => {
    const t = hooks.audit!(entry("Document", "INSERT", null, { id: "d", code: "RUT-012", title: "Kalibrering", areaId: "a", typeId: "t", ownerId: "u", location: "Kvalitet" }, { area: "Kvalitet", type: "Rutin", owner: "Anna Ek" }), "sv")!;
    expect(t.title).toBe("Lade in dokumentet RUT-012 Kalibrering");
    expect(t.after).toEqual({ area: "Kvalitet", type: "Rutin", owner: "Anna Ek" });
    expect(t.hidden).toEqual(expect.arrayContaining(["areaId", "typeId", "ownerId", "code", "title"]));
    expect(t.labels.owner).toBe("Ägare");
  });

  it("en ny version, och den förra som blev ersatt", () => {
    const ctx = { documentCode: "RUT-012", documentTitle: "Kalibrering" };
    expect(hooks.audit!(entry("DocumentVersion", "INSERT", null, { id: "v", version: "4", signedAt: "2026-12-14", validMonths: 12 }, ctx), "sv")!.title).toBe("Registrerade version 4 av RUT-012");
    const old = { id: "v", version: "3", signedAt: "2025-12-02", validMonths: 12, obsoleteAt: null };
    expect(hooks.audit!(entry("DocumentVersion", "UPDATE", old, { ...old, obsoleteAt: "2026-12-14" }, ctx), "sv")!.title).toBe("Version 3 av RUT-012 ersattes");
    const fixed = hooks.audit!(entry("DocumentVersion", "UPDATE", old, { ...old, validMonths: 24 }, ctx), "en")!;
    expect(fixed.title).toBe("Corrected version 3 of RUT-012");
    expect(fixed.show!("validMonths", 24)).toBe("2 years");
    expect(fixed.show!("signedAt", "2025-12-02T00:00:00")).toBe("2025-12-02");
  });

  it("områden och typer", () => {
    expect(hooks.audit!(entry("DocumentArea", "UPDATE", { id: "a", name: "Kvalitet" }, { id: "a", name: "Kvalitet och miljö" }), "sv")!.title).toBe("Bytte namn på området Kvalitet till Kvalitet och miljö");
    expect(hooks.audit!(entry("DocumentType", "DELETE", { id: "t", name: "Manual" }, null), "sv")!.title).toBe("Tog bort dokumenttypen Manual");
    expect(hooks.audit!(entry("Action", "INSERT", null, { id: "x" }), "sv")).toBeNull();
  });
});

describe("fyra ögon (nivån Utökad)", () => {
  it("bara en godkänd version som inte är ersatt gäller", () => {
    expect(isCurrent({ obsoleteAt: null, stage: "approved" })).toBe(true);
    expect(isCurrent({ obsoleteAt: null, stage: "draft" })).toBe(false);
    expect(isCurrent({ obsoleteAt: null, stage: "review" })).toBe(false);
    expect(isCurrent({ obsoleteAt: new Date(), stage: "approved" })).toBe(false);
    expect([isPending({ stage: "draft" }), isPending({ stage: "review" }), isPending({ stage: "approved" })]).toEqual([true, true, false]);
    expect([stageLabel("draft", messages.sv), stageLabel("review", messages.sv), stageLabel("approved", messages.en), stageLabel("annat", messages.sv)]).toEqual(["Utkast", "På granskning", "Approved", ""]);
  });

  it("den som skrev godkänner aldrig själv, och bara en ansvarig godkänner", () => {
    const v = { stage: "review", createdById: "kim" };
    expect(canApprove({ id: "omar", isAdmin: true }, v)).toBe(true);
    expect(canApprove({ id: "kim", isAdmin: true }, v)).toBe(false);
    expect(canApprove({ id: "omar", isAdmin: false }, v)).toBe(false);
    expect(canApprove({ id: "omar", isAdmin: true }, { ...v, stage: "draft" })).toBe(false);
    expect(canApprove({ id: "omar", isAdmin: true }, { ...v, stage: "approved" })).toBe(false);
  });

  it("utkastet ska ha en orsak, och granskaren en kommentar", () => {
    const ok = { version: " 2 ", validMonths: "12", reason: " Ny lag ", changes: "" };
    expect(draftSchema.parse(ok)).toEqual({ version: "2", validMonths: 12, reason: "Ny lag", changes: "", validFrom: "" });
    expect(draftSchema.parse({ ...ok, validFrom: "2027-02-01" }).validFrom).toBe("2027-02-01");
    expect(draftSchema.safeParse({ ...ok, validFrom: "1 februari" }).error?.issues[0]?.message).toBe("errValidFrom");
    expect(draftSchema.safeParse({ ...ok, reason: "x" }).error?.issues[0]?.message).toBe("errReason");
    expect(draftSchema.safeParse({ ...ok, validMonths: "7" }).error?.issues[0]?.message).toBe("errValid");
    expect(returnSchema.safeParse({ note: " " }).error?.issues[0]?.message).toBe("errReturnNote");
    expect(returnSchema.parse({ note: " Avsnitt 4 " })).toEqual({ note: "Avsnitt 4" });
  });

  it("stegen i ändringsloggen", () => {
    const entry = (operation: string, oldData: unknown, newData: unknown): AuditEntry => ({ tableName: "DocumentVersion", operation, oldData, newData, context: { documentCode: "RUT-012" } });
    const v = { id: "v", version: "4", stage: "draft" };
    expect(hooks.audit!(entry("INSERT", null, v), "sv")!.title).toBe("Skrev ett utkast till version 4 av RUT-012");
    expect(hooks.audit!(entry("UPDATE", v, { ...v, stage: "review" }), "sv")!.title).toBe("Lämnade version 4 av RUT-012 till granskning");
    const approved = hooks.audit!(entry("UPDATE", { ...v, stage: "review" }, { ...v, stage: "approved" }), "sv")!;
    expect(approved.title).toBe("Godkände version 4 av RUT-012");
    expect(approved.show!("stage", "approved")).toBe("Godkänd");
    expect(hooks.audit!(entry("UPDATE", { ...v, stage: "review" }, v), "en")!.title).toBe(messages.en.auditReturned.replace("{v}", "4").replace("{code}", "RUT-012"));
    expect(hooks.audit!(entry("DELETE", { ...v, stage: "review" }, null), "sv")!.title).toBe("Tog bort utkastet till version 4 av RUT-012");
    const sign = hooks.audit!({ tableName: "DocumentSignature", operation: "INSERT", oldData: null, newData: { role: "approver", name: "Omar", label: "RUT-012 v4" }, context: null }, "sv")!;
    expect(sign.title).toBe("Omar skrev under RUT-012 v4 som den som godkände");
  });

  it("gäller från ett datum, men aldrig före dagen versionen godkänns", () => {
    expect(effectiveDay("2027-02-01", "2027-01-10")).toBe("2027-02-01");
    expect(effectiveDay("2027-01-01", "2027-01-10")).toBe("2027-01-10");
    expect(effectiveDay("2027-01-10", "2027-01-10")).toBe("2027-01-10");
    expect([isScheduled({ stage: "scheduled" }), isCurrent({ obsoleteAt: null, stage: "scheduled" }), isPending({ stage: "scheduled" }), isUpcoming({ stage: "scheduled" }), isUpcoming({ stage: "draft" }), isUpcoming({ stage: "approved" })]).toEqual([true, false, false, true, true, false]);
    expect(stageLabel("scheduled", messages.sv)).toBe("Godkänd, gäller senare");
    const entry = (oldData: unknown, newData: unknown): AuditEntry => ({ tableName: "DocumentVersion", operation: "UPDATE", oldData, newData, context: { documentCode: "RUT-012" } });
    expect(hooks.audit!(entry({ version: "4", stage: "review" }, { version: "4", stage: "scheduled", signedAt: "2027-02-01T00:00:00" }), "sv")!.title).toBe("Godkände version 4 av RUT-012, som börjar gälla 2027-02-01");
    expect(hooks.audit!(entry({ version: "4", stage: "scheduled" }, { version: "4", stage: "approved" }), "en")!.title).toBe("Version 4 of RUT-012 took effect");
  });

  it("utvalda läsare, eller alla", () => {
    expect(isReader([], "kim")).toBe(true);
    expect(isReader(["kim", "omar"], "kim")).toBe(true);
    expect(isReader(["omar"], "kim")).toBe(false);
    expect(hooks.audit!({ tableName: "DocumentReader", operation: "INSERT", oldData: null, newData: { name: "Kim", label: "RUT-012" }, context: null }, "sv")!.title).toBe("Kim ska läsa RUT-012");
  });

  it("externa dokument registreras direkt av en ansvarig, egna går genom fyra ögon", () => {
    expect(directVersion(false, { external: false }, false)).toBe("ok");
    expect(directVersion(true, { external: false }, true)).toBe("four-eyes");
    expect(directVersion(true, { external: true }, true)).toBe("ok");
    expect(directVersion(true, { external: true }, false)).toBe("admin");
    const doc = { code: "iso-9001", title: "ISO 9001", areaId: "a", typeId: "t" };
    expect(documentSchema.parse(doc)).toMatchObject({ code: "ISO-9001", external: false, issuer: "" });
    expect(documentSchema.parse({ ...doc, external: "on", issuer: " SIS " })).toMatchObject({ external: true, issuer: "SIS" });
  });

  it("spartiden räknas från dagen något ersattes eller drogs in", () => {
    expect(keepUntil("2026-12-18", 3)).toBe("2029-12-18");
    expect(keepUntil("2024-02-29", 5)).toBe("2029-02-28");
    expect(keepUntil("2026-12-18", 0)).toBeNull();
    expect([keepLabel(0, messages.sv), keepLabel(5, messages.sv), keepLabel(10, messages.en)]).toEqual(["Tills vidare", "5 år", "10 years"]);
    expect(withdrawSchema.safeParse({ reason: "x" }).error?.issues[0]?.message).toBe("errWithdrawReason");
  });

  it("indraget och taget tillbaka i ändringsloggen", () => {
    const entry = (oldData: unknown, newData: unknown): AuditEntry => ({ tableName: "Document", operation: "UPDATE", oldData, newData, context: null });
    const doc = { id: "d", code: "RUT-012", title: "Kalibrering", withdrawnAt: null, withdrawReason: "" };
    const gone = hooks.audit!(entry(doc, { ...doc, withdrawnAt: "2026-12-18T00:00:00", withdrawReason: "Maskinen är såld" }), "sv")!;
    expect(gone.title).toBe("Drog in dokumentet RUT-012");
    expect(gone.labels.withdrawReason).toBe("Varför dras dokumentet in?");
    expect(hooks.audit!(entry({ ...doc, withdrawnAt: "2026-12-18T00:00:00" }, doc), "sv")!.title).toBe("Tog tillbaka dokumentet RUT-012");
    const keep = hooks.audit!({ tableName: "DocumentSettings", operation: "UPDATE", oldData: { keepYears: 0 }, newData: { keepYears: 5 }, context: null }, "sv")!;
    expect([keep.title, keep.show!("keepYears", 5), keep.show!("keepYears", 0)]).toEqual(["Ändrade hur länge gamla dokument sparas", "5 år", "Tills vidare"]);
  });
});
