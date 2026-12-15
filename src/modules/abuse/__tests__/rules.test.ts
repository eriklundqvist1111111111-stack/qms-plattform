import { describe, expect, it } from "vitest";
import { contentProblems, type AbuseContent } from "../content";
import { abuseContent } from "../content-for";
import { DEFAULT_CONTENT } from "../defaults";
import { messages } from "../messages";
import { actionLines, canAdopt, dueOf, followUpSchema, handleSchema, investigateSchema, isLate, mustInvestigate, nextPlan, partText, planState, principalSchema, reportSchema, stageLabel, stageOf, stageTodo, type CaseFields } from "../rules";

// Reglerna för kränkande behandling (docs/krankande-behandling.md): vad som ska anmälas och utredas, stegen,
// tiderna och årets plan.
const m = messages.sv;
const day = (iso: string) => new Date(`${iso}T09:00:00Z`);
const base: CaseFields = { serious: false, byStaff: false, dueFrom: day("2026-12-01"), principalAt: null, investigatedAt: null, closedAt: null };

describe("vad som ska anmälas och utredas", () => {
  it("allvarligt eller upprepat, eller någon i personalen inblandad: annars tas händelsen om hand i vardagen", () => {
    expect([mustInvestigate(base), mustInvestigate({ ...base, serious: true }), mustInvestigate({ ...base, byStaff: true })]).toEqual([false, true, true]);
    expect(stageOf(base)).toBe("handle");
    expect(dueOf(base)).toBeNull();
    expect(isLate(base, day("2027-06-01"))).toBe(false);
  });

  it("stegen: anmäl till huvudmannen, utred, följ upp och avsluta, med appens förslag på tider", () => {
    const c = { ...base, serious: true };
    expect([stageOf(c), dueOf(c)!.toISOString().slice(0, 10)]).toEqual(["principal", "2026-12-02"]);
    const told = { ...c, principalAt: day("2026-12-01") };
    expect([stageOf(told), dueOf(told)!.toISOString().slice(0, 10)]).toEqual(["investigate", "2026-12-08"]);
    const done = { ...told, investigatedAt: day("2026-12-05") };
    expect([stageOf(done), dueOf(done)!.toISOString().slice(0, 10)]).toEqual(["followup", "2026-12-19"]);
    const closed = { ...done, closedAt: day("2026-12-20") };
    expect([stageOf(closed), dueOf(closed)]).toEqual(["closed", null]);
    // Försenat först när tiden har gått ut.
    expect([isLate(c, day("2026-12-02")), isLate(c, new Date("2026-12-02T09:00:01Z")), isLate(closed, day("2027-01-01"))]).toEqual([false, true, false]);
  });

  it("rektorn bedömer i efterhand att händelsen ska utredas: tiderna räknas därifrån", () => {
    const escalated = { ...base, serious: true, dueFrom: day("2026-12-10") };
    expect(dueOf(escalated)!.toISOString().slice(0, 10)).toBe("2026-12-11");
  });

  it("varje steg har ett ord och en mening om vad som ska göras", () => {
    const stages = ["handle", "principal", "investigate", "followup", "closed"] as const;
    expect(stages.map((s) => stageLabel(s, m))).toEqual(["Att ta hand om", "Anmäl till huvudmannen", "Utred", "Följ upp", "Avslutat"]);
    expect(stages.map((s) => stageTodo(s, m))).toEqual(["ta hand om händelsen", "anmäl till huvudmannen", "utred vad som har hänt", "följ upp", ""]);
  });
});

describe("det som skickas in", () => {
  it("rapporten: texten och de två kryssen", () => {
    expect(reportSchema.parse({ text: "  Barn A fick inte vara med.  ", serious: "1" })).toEqual({ text: "Barn A fick inte vara med.", serious: true, byStaff: false, placeId: "" });
    expect(reportSchema.parse({ text: "Barn A blev knuffad.", byStaff: "on" })).toMatchObject({ serious: false, byStaff: true });
    expect(reportSchema.safeParse({ text: "ab" }).error?.issues[0]?.message).toBe("errText");
    expect(reportSchema.safeParse({ text: "x".repeat(2001) }).success).toBe(false);
  });

  it("utredningen: åtgärder behövs när ett barn har blivit kränkt, men inte annars", () => {
    const err = (v: object) => investigateSchema.safeParse(v).error?.issues[0]?.message;
    expect(err({ investigation: "ab", found: "yes" })).toBe("errInvestigation");
    expect(err({ investigation: "Pratat med barnen.", found: "kanske" })).toBe("errFound");
    expect(err({ investigation: "Pratat med barnen.", found: "yes" })).toBe("errMeasures");
    expect(investigateSchema.parse({ investigation: "Pratat med barnen.", found: "no" })).toEqual({ investigation: "Pratat med barnen.", found: "no", measures: "", actions: [] });
    expect(investigateSchema.parse({ investigation: "Pratat med barnen.", found: "yes", measures: "En vuxen är med vid gungorna.", actions: "1. Fler vuxna ute\n\n- Prata om leken på samlingen" }).actions).toEqual(["Fler vuxna ute", "Prata om leken på samlingen"]);
  });

  it("åtgärderna till handlingsplanen: en per rad, högst fem, inte för långa", () => {
    expect(actionLines("a\nb\nc\nd\ne\nf")).toEqual(["a", "b", "c", "d", "e"]);
    expect(actionLines(`${"x".repeat(250)}`)[0]).toHaveLength(200);
    expect(actionLines(" \n ")).toEqual([]);
  });

  it("dagen då huvudmannen fick veta ligger inte i framtiden, och det som avslutar ett ärende har en text", () => {
    expect(principalSchema("2026-12-15").safeParse({ day: "2026-12-15" }).success).toBe(true);
    for (const bad of ["2026-12-16", "i går", ""]) expect(principalSchema("2026-12-15").safeParse({ day: bad }).error?.issues[0]?.message, bad).toBe("errDay");
    expect(handleSchema.safeParse({ handled: "ab" }).error?.issues[0]?.message).toBe("errHandled");
    expect(followUpSchema.safeParse({ followUp: "" }).error?.issues[0]?.message).toBe("errFollowUp");
    expect(followUpSchema.parse({ followUp: " Det har blivit bra. " })).toEqual({ followUp: "Det har blivit bra." });
  });
});

describe("planen", () => {
  it("modulens eget innehåll har fem delar, och delen om vad ni gör följer lagen som den lyder från augusti 2026", () => {
    expect(contentProblems(DEFAULT_CONTENT)).toEqual([]);
    expect(DEFAULT_CONTENT.plan.map((p) => p.key)).toEqual(["forra", "sett", "mal", "rutin", "delaktighet"]);
    expect(abuseContent("preschool")).toBe(DEFAULT_CONTENT);
    expect(abuseContent("finns-inte")).toBe(DEFAULT_CONTENT);
    const routine = DEFAULT_CONTENT.plan[3]!.template.sv;
    expect(routine).toContain("Är det allvarligt, har det hänt flera gånger eller är någon i personalen inblandad får rektorn veta direkt.");
    expect(routine).toContain("Huvudmannen utreder skyndsamt");
    expect(routine).not.toContain("samma dag till huvudmannen");
  });

  it("hittar dubbla nycklar och saknad text", () => {
    const part = DEFAULT_CONTENT.plan[0]!;
    const bad: AbuseContent = { plan: [part, part, { ...part, key: "Fel Nyckel", hint: { sv: "Hjälp", en: "" } }] };
    const found = contentProblems(bad).join(" ");
    for (const piece of ["finns två gånger (forra)", "(Fel Nyckel)", "saknar text på ett språk"]) expect(found, piece).toContain(piece);
    expect(contentProblems({ plan: [] })).toEqual(["abuse: planen ska ha mellan en och tio delar."]);
  });

  it("texten i en del är den sparade, annars förslaget, och planen fastställs när alla delar är klara", () => {
    const [first, second] = DEFAULT_CONTENT.plan;
    expect(partText({ forra: "Vår egen text" }, first!, "sv")).toBe("Vår egen text");
    expect(partText({ forra: "Vår egen text" }, second!, "en")).toBe(second!.template.en);
    expect(partText(null, first!, "sv")).toBe(first!.template.sv);
    const keys = DEFAULT_CONTENT.plan.map((p) => p.key);
    expect([canAdopt(DEFAULT_CONTENT.plan, keys), canAdopt(DEFAULT_CONTENT.plan, keys.slice(1)), canAdopt(DEFAULT_CONTENT.plan, [])]).toEqual([true, false, false]);
  });

  it("en ny plan ska vara klar ett år efter att den förra fastställdes", () => {
    expect(nextPlan("2026-01-15")).toBe("2027-01-15");
    expect(planState(null, "2026-12-15", 30)).toEqual({ kind: "never" });
    expect(planState("2026-08-20", "2026-12-15", 30)).toMatchObject({ kind: "planned", nextAt: "2027-08-20", adoptedAt: "2026-08-20" });
    expect(planState("2026-01-10", "2026-12-15", 30).kind).toBe("soon");
    expect(planState("2025-12-01", "2026-12-15", 30).kind).toBe("late");
  });
});
