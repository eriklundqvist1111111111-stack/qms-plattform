import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { placeholders } from "@/core/i18n";
import { contentProblems, type WorkEnvContent } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { assignmentSchema, assignmentState, canAdopt, dueStatus, firstError, nextDue, partSchema, partText, readAnswers, readResults, repKnown, repSchema, summary } from "../rules";

const m = messages.sv;
const c = DEFAULT_CONTENT;

describe("modulens innehåll", () => {
  it("är i ordning: fem delar i policyn, åtta uppgifter och tretton punkter, på båda språken", () => {
    expect(contentProblems(c)).toEqual([]);
    expect([c.policy.length, c.tasks.length, c.review.length]).toEqual([5, 8, 13]);
  });

  it("hittar dubbla nycklar, saknad text och tomma listor", () => {
    const bad: WorkEnvContent = { policy: [c.policy[0]!, c.policy[0]!], tasks: [{ key: "x y", label: { sv: "Bara svenska", en: "" } }], review: [] };
    const problems = contentProblems(bad).join("\n");
    for (const part of ["(syfte)", "(x y)", "uppgiften x y saknar", "uppföljningens punkter saknas"]) expect(problems).toContain(part);
  });

  it("texterna har samma platshållare på båda språken", () => {
    for (const key of Object.keys(messages.sv) as (keyof typeof messages.sv)[]) expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.sv[key]));
  });
});

describe("policyn", () => {
  const part = c.policy[0]!;

  it("visar förslaget tills något är sparat", () => {
    expect(partText(null, part, "sv")).toBe(part.template.sv);
    expect(partText({}, part, "en")).toBe(part.template.en);
    expect(partText({ syfte: "Vår egen text." }, part, "sv")).toBe("Vår egen text.");
    expect(partText({ syfte: 12 }, part, "sv")).toBe(part.template.sv);
  });

  it("går att fastställa först när alla delar är klara", () => {
    const all = c.policy.map((p) => p.key);
    expect(canAdopt(c.policy, [])).toBe(false);
    expect(canAdopt(c.policy, all.slice(1))).toBe(false);
    expect(canAdopt(c.policy, all)).toBe(true);
    expect(canAdopt([], [])).toBe(false);
  });

  it("en del behöver en text", () => {
    expect(partSchema.safeParse({ key: "syfte", text: "  Vi vill att alla mår bra.  ", done: "1" }).data).toEqual({ key: "syfte", text: "Vi vill att alla mår bra.", done: true });
    const short = partSchema.safeParse({ key: "syfte", text: "Kort" });
    expect(short.success ? null : firstError(short.error, m)).toBe(m.errPartText);
  });
});

describe("skyddsombudet", () => {
  it("ett eget eller regionalt behöver ett namn; utan skyddsombud sparas inget namn", () => {
    expect(repSchema.safeParse({ kind: "own", name: "Lena Holm", contact: "" }).data).toEqual({ kind: "own", name: "Lena Holm", contact: "" });
    const none = repSchema.safeParse({ kind: "regional", name: "" });
    expect(none.success ? null : firstError(none.error, m)).toBe(m.errRepName);
    expect(repSchema.safeParse({ kind: "none", name: "Gammalt namn", contact: "070" }).data).toEqual({ kind: "none", name: "", contact: "" });
    const bad = repSchema.safeParse({ kind: "kanske" });
    expect(bad.success ? null : firstError(bad.error, m)).toBe(m.errRepKind);
  });

  it("räknas som ordnat när det finns ett namn", () => {
    expect(repKnown(null)).toBe(false);
    expect(repKnown({ kind: "none", name: "" })).toBe(false);
    expect(repKnown({ kind: "regional", name: "Kim Ek, IF Metall" })).toBe(true);
  });
});

describe("uppgiftsfördelningen", () => {
  const keys = c.tasks.map((t) => t.key);
  const base = { assigneeId: "u1", assigneeRole: "Verkstadschef", assignedBy: "Anna Ek, vd", area: "Hela verksamheten", tasks: ["ronder"], validFrom: "2026-12-15", confirmed: "1" };
  const error = (fields: Record<string, unknown>) => {
    const r = assignmentSchema(keys).safeParse(fields);
    return r.success ? null : firstError(r.error, m);
  };

  it("kräver vem, roll, vem som fördelar, var, minst en uppgift, datum och bekräftelsen", () => {
    expect(error(base)).toBeNull();
    expect(error({ ...base, assigneeId: "", assigneeName: "" })).toBe(m.errAssignee);
    expect(error({ ...base, assigneeId: "", assigneeName: "Kim Konsult" })).toBeNull();
    expect(error({ ...base, assigneeRole: "" })).toBe(m.errRole);
    expect(error({ ...base, assignedBy: " " })).toBe(m.errAssignedBy);
    expect(error({ ...base, area: "" })).toBe(m.errArea);
    expect(error({ ...base, tasks: [] })).toBe(m.errTasks);
    expect(error({ ...base, tasks: [], otherTasks: "Beställa skyddsskor" })).toBeNull();
    expect(error({ ...base, validFrom: "i morgon" })).toBe(m.errValidFrom);
    expect(error({ ...base, confirmed: undefined })).toBe(m.errConfirm);
  });

  it("bara uppgifter som finns sparas, en gång var", () => {
    expect(assignmentSchema(keys).parse({ ...base, tasks: ["ronder", "ronder", "påhittad", "risker"] }).tasks).toEqual(["ronder", "risker"]);
    // Bara påhittade uppgifter är samma sak som inga.
    expect(error({ ...base, tasks: ["påhittad"] })).toBe(m.errTasks);
  });

  it("läget: kvitterad, väntar, på papper eller avslutad", () => {
    const d = new Date();
    expect(assignmentState({ assigneeId: "u1", acknowledgedAt: null, endedAt: null })).toBe("waiting");
    expect(assignmentState({ assigneeId: "u1", acknowledgedAt: d, endedAt: null })).toBe("acknowledged");
    expect(assignmentState({ assigneeId: null, acknowledgedAt: null, endedAt: null })).toBe("paper");
    expect(assignmentState({ assigneeId: "u1", acknowledgedAt: d, endedAt: d })).toBe("ended");
  });
});

describe("den årliga uppföljningen", () => {
  const points = c.review.slice(0, 3);
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };

  it("alla punkter ska ha ett svar, och punkterna kommer från modulen", () => {
    expect(readAnswers(points, form({ a0: "ok", a1: "issue" }), "sv")).toEqual({ missing: 1 });
    expect(readAnswers(points, form({ a0: "ok", a1: "kanske", a2: "na" }), "sv")).toEqual({ missing: 1 });
    const read = readAnswers(points, form({ a0: "ok", n0: "sparas inte", a1: "issue", n1: " Görs inte alltid. ", a2: "na", a7: "ok" }), "sv");
    expect(read).toEqual({
      results: [
        { key: "riskbedomning", text: points[0]!.text.sv, result: "ok", note: "" },
        { key: "forandringar", text: points[1]!.text.sv, result: "issue", note: "Görs inte alltid." },
        { key: "atgarder", text: points[2]!.text.sv, result: "na", note: "" },
      ],
    });
    if ("results" in read) expect(summary(read.results)).toEqual({ ok: 1, issue: 1, na: 1 });
  });

  it("rader som inte går att läsa ger en tom lista", () => {
    expect(readResults([{ key: "a", text: "A", result: "ok" }])).toEqual([{ key: "a", text: "A", result: "ok", note: "" }]);
    expect(readResults("trasigt")).toEqual([]);
    expect(readResults([{ key: "a", text: "A", result: "kanske" }])).toEqual([]);
  });

  it("görs om ett år efter den senaste", () => {
    expect(nextDue("2026-08-17")).toBe("2027-08-17");
    expect(dueStatus("2025-12-01", "2026-12-15", 30)).toMatchObject({ kind: "late", nextAt: "2026-12-01" });
    expect(dueStatus("2026-01-05", "2026-12-15", 30).kind).toBe("soon");
    expect(dueStatus("2026-08-17", "2026-12-15", 30).kind).toBe("planned");
  });
});

describe("ändringsloggens meningar", () => {
  const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown): AuditEntry => ({ tableName, operation, oldData, newData, context: null });
  const text = (e: AuditEntry) => hooks.audit!(e, "sv")!;

  it("policyn: påbörjad, ändrad, fastställd och öppnad igen, utan själva texten", () => {
    expect(text(entry("WorkPolicy", "INSERT", null, { doneParts: [] })).title).toBe("Började skriva arbetsmiljöpolicyn");
    const changed = text(entry("WorkPolicy", "UPDATE", { doneParts: [], adoptedAt: null }, { doneParts: ["syfte", "ansvar"], adoptedAt: null }));
    expect(changed.title).toBe("Ändrade arbetsmiljöpolicyn");
    expect(changed.hidden).toContain("content");
    expect(changed.show!("doneParts", ["syfte", "ansvar"])).toBe("Därför har vi en arbetsmiljöpolicy, Ansvar");
    expect(text(entry("WorkPolicy", "UPDATE", { adoptedAt: null }, { adoptedAt: "2026-12-15T08:00:00" })).title).toBe("Fastställde arbetsmiljöpolicyn");
    expect(text(entry("WorkPolicy", "UPDATE", { adoptedAt: "2026-12-15T08:00:00" }, { adoptedAt: null })).title).toBe("Öppnade arbetsmiljöpolicyn för ändring");
  });

  it("fördelningen: till vem, kvittensen och avslutet, med uppgifterna i ord", () => {
    const a = { assigneeName: "Johan Berg", tasks: ["ronder", "handelser"], acknowledgedAt: null, endedAt: null };
    const added = text(entry("TaskAssignment", "INSERT", null, a));
    expect(added.title).toBe("Fördelade arbetsmiljöuppgifter till Johan Berg");
    expect(added.show!("tasks", a.tasks)).toBe("Skyddsronder och andra kontroller, Ta emot och utreda rapporter om olyckor, tillbud och risker");
    expect(text(entry("TaskAssignment", "UPDATE", a, { ...a, acknowledgedAt: "2026-12-15T08:00:00" })).title).toBe("Johan Berg kvitterade sina arbetsmiljöuppgifter");
    expect(text(entry("TaskAssignment", "UPDATE", a, { ...a, endedAt: "2026-12-15T08:00:00" })).title).toBe("Avslutade fördelningen av arbetsmiljöuppgifter till Johan Berg");
  });

  it("skyddsombudet och uppföljningen", () => {
    const rep = text(entry("SafetyRep", "INSERT", null, { kind: "regional", name: "Kim Ek" }));
    expect(rep.title).toBe("Fyllde i skyddsombudet");
    expect(rep.show!("kind", "regional")).toBe("Vi vänder oss till ett regionalt skyddsombud");
    const review = text(entry("AnnualReview", "INSERT", null, { results: [] }));
    expect(review.title).toBe("Gjorde den årliga uppföljningen");
    expect(review.show!("results", [{ key: "a", text: "A", result: "ok" }, { key: "b", text: "B", result: "issue", note: "x" }])).toBe("1 OK, 1 brister, 0 gäller inte");
    expect(hooks.audit!(entry("Risk", "INSERT", null, {}), "sv")).toBeNull();
  });
});
