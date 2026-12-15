import { describe, expect, it } from "vitest";
import { MODULES } from "@/modules/registry";
import { contentProblems, type ComplianceContent } from "../content";
import { reviewAgenda } from "../content-for";
import { DEFAULT_CONTENT } from "../defaults";
import { BACK_MONTHS, canSeeReview, countDecisions, decisionLines, decisionState, headSchema, MAX_DECISIONS, nextReview, readPointInputs, readPoints, reviewDue } from "../review";
import { decisionSourceKey } from "../write";

// Ledningens genomgång (docs/revision.md): dagordningen, när nästa ska göras, det som skickas in och besluten.
const today = "2026-12-15";
const known = new Set(MODULES.flatMap((m) => m.evidence ?? []));

describe("dagordningen", () => {
  const agenda = DEFAULT_CONTENT.review;

  it("har femton punkter med fasta nycklar, och pekar bara på underlag som finns", () => {
    expect(agenda.map((p) => p.key)).toEqual(["forra", "forandringar", "intressenter", "kunder", "mal", "avvikelser", "kontroller", "revisioner", "leverantorer", "resurser", "risker", "mojligheter", "arbetsmiljo", "arbetssatt", "forbattringar"]);
    // Nytt i 2026 års utgåva: ändrade krav och förväntningar, och risker och möjligheter var för sig.
    expect(agenda.find((p) => p.key === "risker")!.title.sv).toBe("Riskerna");
    expect(contentProblems(DEFAULT_CONTENT, known)).toEqual([]);
    for (const p of agenda) for (const e of p.evidence ?? []) expect(known.has(e), e).toBe(true);
    // Förra genomgångens beslut och läget i kravlistorna visar modulen själv.
    expect(agenda.filter((p) => p.show).map((p) => [p.key, p.show])).toEqual([["forra", "previous"], ["revisioner", "lists"]]);
    // Genomgången är inte sitt eget underlag.
    expect(agenda.flatMap((p) => p.evidence ?? [])).not.toContain("compliance.review");
  });

  it("ett paket utan egen dagordning får modulens", () => {
    expect(reviewAgenda("general")).toBe(agenda);
    expect(reviewAgenda("finns-inte")).toBe(agenda);
  });

  it("hittar dubbla nycklar, saknad text, underlag som inte finns och en tom dagordning", () => {
    const p = agenda[2]!;
    const bad: ComplianceContent = { lists: [], review: [p, p, { ...p, key: "Fel nyckel" }, { ...p, key: "utan-text", help: { sv: "Text", en: " " } }, { ...p, key: "okant", evidence: ["finns.inte"] }] };
    const problems = contentProblems(bad, known);
    expect(problems).toHaveLength(4);
    expect(problems.join(" ")).toContain("finns.inte");
    expect(contentProblems({ lists: [], review: [] }, known)).toEqual(["compliance: dagordningen är tom."]);
  });
});

describe("nästa genomgång", () => {
  it("är ett år efter den senaste", () => {
    expect(nextReview("2026-01-29")).toBe("2027-01-29");
    expect(nextReview("2024-02-29")).toBe("2025-02-28");
    expect(reviewDue("2026-01-29", today, 30)).toEqual({ kind: "planned", days: 45, nextAt: "2027-01-29" });
    expect(reviewDue("2025-12-20", today, 30).kind).toBe("soon");
    expect(reviewDue("2025-12-14", today, 30)).toMatchObject({ kind: "late", days: -1 });
  });

  it("protokollet läses av den ansvariga och läsaren", () => {
    expect((["ADMIN", "READER", "STAFF", "SAFETY_REP"] as const).map(canSeeReview)).toEqual([true, true, false, false]);
  });
});

describe("det som skickas in", () => {
  const ok = { heldAt: today, attendees: "Anna Ek och Johan Berg", conclusion: "Arbetssättet fungerar." };

  it("dagen får inte ligga i framtiden eller mer än ett år tillbaka, och det ska stå vilka som var med och en slutsats", () => {
    const first = (input: Record<string, string>) => {
      const r = headSchema(today).safeParse(input);
      return r.success ? null : r.error.issues[0]!.message;
    };
    expect(first(ok)).toBeNull();
    expect(first({ ...ok, heldAt: "2025-12-15" })).toBeNull();
    expect(BACK_MONTHS).toBe(12);
    for (const heldAt of ["2026-12-16", "2025-12-14", "", "igår", "2026-02-30"]) expect(first({ ...ok, heldAt }), heldAt).toBe("errDay");
    expect(first({ ...ok, attendees: "  " })).toBe("errAttendees");
    expect(first({ ...ok, attendees: "x".repeat(501) })).toBe("errAttendees");
    expect(first({ ...ok, conclusion: "" })).toBe("errConclusion");
    expect(headSchema(today).parse({ ...ok, attendees: "  Anna  " }).attendees).toBe("Anna");
  });

  it("besluten skrivs ett per rad, utan streck och siffror först", () => {
    expect(decisionLines("- Köp en ny stege\n\n2. Boka kalibrering\r\n  • Sätt mål för reklamationer  \n3) Anställ en montör\nISO 9001-revision i maj")).toEqual(["Köp en ny stege", "Boka kalibrering", "Sätt mål för reklamationer", "Anställ en montör", "ISO 9001-revision i maj"]);
    expect(decisionLines("  \n \n")).toEqual([]);
    expect(decisionLines("x".repeat(300))[0]).toHaveLength(200);
    // En siffra som hör till beslutet tas inte bort.
    expect(decisionLines("5S i lagret")).toEqual(["5S i lagret"]);
  });

  it("punkterna läses efter dagordningen på servern, aldrig efter nycklar från webbläsaren", () => {
    const agenda = DEFAULT_CONTENT.review.slice(0, 3);
    const form = new FormData();
    form.set("n0", "  Allt från förra gången är gjort.  ");
    form.set("d1", "Se över avtalet med hyresvärden\nBoka möte med kommunen");
    form.set("n7", "Hör inte till någon punkt");
    form.set("key0", "annan");
    expect(readPointInputs(agenda, form)).toEqual({
      points: [
        { key: "forra", note: "Allt från förra gången är gjort.", decisions: [] },
        { key: "forandringar", note: "", decisions: ["Se över avtalet med hyresvärden", "Boka möte med kommunen"] },
        { key: "intressenter", note: "", decisions: [] },
      ],
    });
    form.set("d2", Array.from({ length: MAX_DECISIONS + 1 }, (_, i) => `Beslut ${i + 1}`).join("\n"));
    expect(readPointInputs(agenda, form)).toEqual({ tooMany: 3 });
  });
});

describe("protokollet", () => {
  it("läses ur databasen, och det som inte går att läsa blir en tom lista", () => {
    expect(readPoints([{ key: "mal", title: "Målen", figures: ["Avvikelser: 2."], note: "Bra.", decisions: [{ title: "Sätt mål", actionId: "a1" }, { title: "Bara text" }] }, { key: "kunder", title: "Kunderna" }])).toEqual([
      { key: "mal", title: "Målen", figures: ["Avvikelser: 2."], note: "Bra.", decisions: [{ title: "Sätt mål", actionId: "a1" }, { title: "Bara text" }] },
      { key: "kunder", title: "Kunderna", figures: [], note: "", decisions: [] },
    ]);
    expect(readPoints("trasigt")).toEqual([]);
    expect(readPoints([{ title: "Utan nyckel" }])).toEqual([]);
  });

  it("ett beslut är klart, försenat eller pågår, och utan åtgärd är det bara text", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    const states = [
      decisionState({ doneAt: new Date("2026-12-01T10:00:00Z"), dueDate: new Date("2026-11-01T12:00:00Z") }, now),
      decisionState({ doneAt: null, dueDate: new Date("2026-12-01T12:00:00Z") }, now),
      decisionState({ doneAt: null, dueDate: new Date("2026-12-24T12:00:00Z") }, now),
      decisionState({ doneAt: null, dueDate: null }, now),
      decisionState(undefined, now),
    ];
    expect(states).toEqual(["done", "late", "open", "open", "text"]);
    expect(countDecisions(states)).toEqual({ total: 5, done: 1, late: 1, open: 3 });
    expect(countDecisions([])).toEqual({ total: 0, done: 0, late: 0, open: 0 });
  });

  it("åtgärdens nyckel säger vilken genomgång, punkt och vilket beslut den kom från", () => {
    expect(decisionSourceKey("2026-12-15", "mal", 2)).toBe("review:2026-12-15:mal:2");
  });
});
