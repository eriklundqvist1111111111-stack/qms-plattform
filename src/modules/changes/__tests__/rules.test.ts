import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { contentProblems } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { actionKey, assessmentOf, canApprove, canDrive, changeNo, doneSchema, followUpSchema, stageTone, proposalSchema, readAssessment, rejectSchema, stageLabel, todosOf } from "../rules";

const m = messages.sv;
const questions = DEFAULT_CONTENT.questions;

describe("ändringshanteringens regler", () => {
  it("modulens eget innehåll är i ordning, och fel i ett pakets innehåll upptäcks", () => {
    expect(contentProblems(DEFAULT_CONTENT)).toEqual([]);
    expect(questions.map((q) => q.key)).toEqual(["dokument", "risker", "utbildning", "utrustning", "omvarld"]);
    expect(contentProblems({ questions: [] })).toHaveLength(1);
    expect(contentProblems({ questions: [questions[0]!, questions[0]!] })).toHaveLength(1);
    expect(contentProblems({ questions: [{ key: "Fel nyckel", label: { sv: "a", en: "" }, help: { sv: "a", en: "a" } }] })).toHaveLength(2);
  });

  it("förslaget ska säga vad som ändras", () => {
    const ok = { title: " Ny svets ", what: "En MIG-svets ersätter den gamla", plannedAt: "2027-03-01" };
    expect(proposalSchema.parse(ok)).toEqual({ title: "Ny svets", what: "En MIG-svets ersätter den gamla", why: "", plannedAt: "2027-03-01", responsibleId: "" });
    expect(proposalSchema.safeParse({ ...ok, title: "x" }).error?.issues[0]?.message).toBe("errTitle");
    expect(proposalSchema.safeParse({ ...ok, what: "" }).error?.issues[0]?.message).toBe("errWhat");
    expect(proposalSchema.safeParse({ ...ok, plannedAt: "i mars" }).error?.issues[0]?.message).toBe("errDate");
    expect(rejectSchema.safeParse({ reason: " " }).error?.issues[0]?.message).toBe("errRejectReason");
  });

  it("bedömningen: varje fråga ska ha ett svar, och ett Ja en rad om vad som ska göras", () => {
    const form = (values: Record<string, string>) => (name: string) => values[name] ?? "";
    const allNo = Object.fromEntries(questions.map((q) => [`a-${q.key}`, "no"]));
    expect(readAssessment(questions, form({}))).toEqual({ ok: false, error: "errAnswer", key: "dokument" });
    expect(readAssessment(questions, form({ ...allNo, "a-risker": "kanske" }))).toEqual({ ok: false, error: "errAnswer", key: "risker" });
    expect(readAssessment(questions, form({ ...allNo, "a-risker": "yes", "t-risker": " " }))).toEqual({ ok: false, error: "errTodo", key: "risker" });
    const read = readAssessment(questions, form({ ...allNo, "a-risker": "yes", "t-risker": " Riskbedöm svetsröken ", "t-dokument": "ska inte med", "a-okand": "yes" }));
    expect(read).toMatchObject({ ok: true, value: { dokument: { answer: "no", todo: "" }, risker: { answer: "yes", todo: "Riskbedöm svetsröken" } } });
    // Bara innehållets frågor kommer med, aldrig något annat som skickas.
    expect(read.ok && Object.keys(read.value)).toEqual(questions.map((q) => q.key));
    expect(read.ok && todosOf(read.value)).toEqual([{ key: "risker", todo: "Riskbedöm svetsröken" }]);
    expect(assessmentOf({ risker: { answer: "yes", todo: "a" }, trasig: { answer: "kanske" }, dokument: "nej" })).toEqual({ risker: { answer: "yes", todo: "a" } });
    expect(assessmentOf(null)).toEqual({});
    expect(actionKey("c1", "risker")).toBe("c1:risker");
  });

  it("den som föreslog godkänner aldrig själv, och bara en ansvarig godkänner", () => {
    const c = { stage: "assessed", proposedById: "kim" };
    expect(canApprove({ id: "omar", isAdmin: true }, c)).toBe(true);
    expect(canApprove({ id: "kim", isAdmin: true }, c)).toBe(false);
    expect(canApprove({ id: "omar", isAdmin: false }, c)).toBe(false);
    expect(canApprove({ id: "omar", isAdmin: true }, { ...c, stage: "proposed" })).toBe(false);
    expect(canApprove({ id: "omar", isAdmin: true }, { ...c, stage: "doing" })).toBe(false);
    expect([changeNo(7), stageLabel("assessed", m), stageLabel("doing", messages.en)]).toEqual(["Ä-7", "Väntar på godkännande", "Approved, in progress"]);
  });

  it("stegen i ändringsloggen, med frågorna utskrivna", () => {
    const entry = (operation: string, oldData: unknown, newData: unknown): AuditEntry => ({ tableName: "Change", operation, oldData, newData, context: null });
    const c = { id: "c", number: 7, title: "Ny svets", stage: "proposed", assessment: null, riskNote: "" };
    const a = { ...c, stage: "assessed", assessment: { risker: { answer: "yes", todo: "Riskbedöm svetsröken" }, dokument: { answer: "no", todo: "" } } };
    expect(hooks.audit!(entry("INSERT", null, c), "sv")!.title).toBe("Föreslog ändringen Ä-7 Ny svets");
    expect(hooks.audit!(entry("UPDATE", c, { ...c, what: "Nytt" }), "sv")!.title).toBe("Ändrade förslaget Ä-7 Ny svets");
    const assessed = hooks.audit!(entry("UPDATE", c, a), "sv")!;
    expect(assessed.title).toBe("Bedömde ändringen Ä-7 Ny svets");
    expect(assessed.show!("assessment", a.assessment)).toBe("Ger ändringen nya risker, eller ändrar den risker som redan är bedömda? Ja: Riskbedöm svetsröken · Behöver dokument, rutiner eller instruktioner ändras? Nej");
    expect(assessed.show!("stage", "assessed")).toBe("Väntar på godkännande");
    expect(hooks.audit!(entry("UPDATE", a, { ...a, stage: "doing" }), "sv")!.title).toBe("Godkände ändringen Ä-7 Ny svets");
    expect(hooks.audit!(entry("UPDATE", a, { ...a, stage: "rejected" }), "en")!.title).toBe("Rejected the change Ä-7 Ny svets");
    expect(hooks.audit!({ tableName: "Action", operation: "INSERT", oldData: null, newData: {}, context: null }, "sv")).toBeNull();
  });

  it("genomförd och uppföljd: vem som får, och vad som ska fyllas i", () => {
    expect(canDrive({ id: "kim", isAdmin: false, canWrite: true }, { responsibleId: "kim" })).toBe(true);
    expect(canDrive({ id: "kim", isAdmin: false, canWrite: true }, { responsibleId: "omar" })).toBe(false);
    expect(canDrive({ id: "kim", isAdmin: false, canWrite: false }, { responsibleId: "kim" })).toBe(false);
    expect(canDrive({ id: "rut", isAdmin: true, canWrite: true }, { responsibleId: null })).toBe(true);
    expect(doneSchema.safeParse({ followUpAt: "snart" }).error?.issues[0]?.message).toBe("errDate");
    expect(followUpSchema.safeParse({ note: "Fungerar bra" }).error?.issues[0]?.message).toBe("errFollowUpAnswer");
    expect(followUpSchema.safeParse({ ok: "yes", note: " " }).error?.issues[0]?.message).toBe("errFollowUpNote");
    expect(followUpSchema.parse({ ok: "no", note: " Röken blev värre " })).toEqual({ ok: "no", note: "Röken blev värre" });
    expect([stageLabel("followup", m), stageLabel("closed", m), stageTone("closed"), stageTone("followup")]).toEqual(["Genomförd, följs upp", "Stängd", "ok", "brand"]);
    const entry = (oldData: unknown, newData: unknown): AuditEntry => ({ tableName: "Change", operation: "UPDATE", oldData, newData, context: null });
    const c = { id: "c", number: 7, title: "Ny svets", stage: "doing" };
    expect(hooks.audit!(entry(c, { ...c, stage: "followup" }), "sv")!.title).toBe("Markerade ändringen Ä-7 Ny svets som genomförd");
    const closed = hooks.audit!(entry({ ...c, stage: "followup" }, { ...c, stage: "closed", followUpOk: true }), "sv")!;
    expect([closed.title, closed.show!("followUpOk", true), closed.show!("followUpOk", false)]).toEqual(["Följde upp och stängde ändringen Ä-7 Ny svets", "Ja", "Nej"]);
    expect(hooks.audit!(entry({ ...c, stage: "followup" }, { ...c, stage: "proposed" }), "sv")!.title).toBe("Följde upp ändringen Ä-7 Ny svets: tillbaka till bedömning");
  });
});
