import { describe, expect, it } from "vitest";
import { exportRange } from "@/modules/hooks";
import { DEFAULT_CONTENT } from "../defaults";
import type { AuditRow } from "@/core/audit-store";
import { defaultPeriod, listHtml, logFiles, periodSchema, readme } from "../folder";
import { messages } from "../messages";
import { summarize } from "../rules";
import type { LoadedList, Row } from "../store";

const m = messages.sv;
const today = "2026-12-15";

describe("perioden", () => {
  it("är det senaste året från början", () => {
    expect(defaultPeriod(today)).toEqual({ from: "2025-12-15", to: today });
  });

  it("gäller hela dagar i svensk tid, vinter som sommar", () => {
    // Vintertid: dagen börjar 23.00 UTC dagen före. Sommartid: 22.00.
    expect(exportRange({ from: "2026-01-01", to: "2026-01-31" })).toEqual({ gte: new Date("2025-12-31T23:00:00Z"), lt: new Date("2026-01-31T23:00:00Z") });
    expect(exportRange({ from: "2026-06-01", to: "2026-06-30" })).toEqual({ gte: new Date("2026-05-31T22:00:00Z"), lt: new Date("2026-06-30T22:00:00Z") });
    // Dagarna då klockan ställs om: 29 mars och 25 oktober 2026.
    expect(exportRange({ from: "2026-03-29", to: "2026-03-29" })).toEqual({ gte: new Date("2026-03-28T23:00:00Z"), lt: new Date("2026-03-29T22:00:00Z") });
    expect(exportRange({ from: "2026-10-25", to: "2026-10-25" })).toEqual({ gte: new Date("2026-10-24T22:00:00Z"), lt: new Date("2026-10-25T23:00:00Z") });
    // En dag som är sparad utan klockslag (midnatt UTC) hamnar på rätt dag.
    const { gte, lt } = exportRange({ from: "2026-06-10", to: "2026-06-10" });
    const inside = (d: Date) => d >= gte && d < lt;
    expect([inside(new Date("2026-06-09T00:00:00Z")), inside(new Date("2026-06-10T00:00:00Z")), inside(new Date("2026-06-11T00:00:00Z"))]).toEqual([false, true, false]);
  });

  it("första dagen ligger före den sista, den sista inte i framtiden, och högst fem år", () => {
    const ok = (from: string, to: string) => periodSchema(today).safeParse({ from, to }).success;
    expect(ok("2025-12-15", today)).toBe(true);
    expect(ok(today, today)).toBe(true);
    expect(ok("2021-12-15", today)).toBe(true);
    expect(ok("2021-12-14", today)).toBe(false);
    expect(ok("2026-12-16", "2026-12-17")).toBe(false);
    expect(ok("2026-06-01", "2026-05-01")).toBe(false);
    expect(ok("i somras", today)).toBe(false);
    expect(ok("", "")).toBe(false);
  });
});

describe("kravlistan som fristående sida", () => {
  const list = DEFAULT_CONTENT.lists[0]!;
  const row = (i: number, extra: Partial<Row>): Row => ({ req: list.groups[0]!.items[i]!, evidence: [], auto: null, own: null, status: "none", by: "none", stale: false, action: null, ...extra });
  const rows = [
    row(0, { status: "ok", by: "own", own: { status: "ok", note: "Protokollen finns i <mappen> Möten & \"mer\".", judgedAt: "2026-11-05", judgedByName: "Anna Ek" } }),
    row(1, { status: "missing", by: "auto", auto: "missing", evidence: [{ key: "workenv.policy", status: "missing", text: "Ingen arbetsmiljöpolicy är fastställd.", href: "/workenv/policy", module: "workenv" }] }),
  ];
  const loaded: LoadedList = { list, groups: [{ title: list.groups[0]!.title, rows }], rows, summary: summarize(rows.map((r) => r.status)) };
  const html = listHtml(loaded, { m, lang: "sv", company: "Lindqvist <Mekaniska>", unit: "Verkstaden", day: today, source: (e) => (e.module === "workenv" ? "Arbetsmiljö" : e.module) });

  it("har listans namn, källan, summan och varje krav med läge och underlag", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<h1>Systematiskt arbetsmiljöarbete</h1>");
    expect(html).toContain("Källa: Arbetsmiljöverkets föreskrifter AFS 2023:1");
    expect(html).toContain("1 av 2 krav är i ordning. 1 brister, 0 att se över och 0 inte bedömda.");
    expect(html).toContain('<td class="ref">7 §</td>');
    expect(html).toContain("Arbetsmiljö: Ingen arbetsmiljöpolicy är fastställd.");
    expect(html).toContain('<td class="status">Brist</td>');
    expect(html).toContain("Bedömt av Anna Ek 2026-11-05.");
  });

  it("skriver all text som text, aldrig som kod", () => {
    expect(html).toContain("Lindqvist &lt;Mekaniska&gt;");
    expect(html).toContain("Protokollen finns i &lt;mappen&gt; Möten &amp; &quot;mer&quot;.");
    expect(html).not.toContain("<mappen>");
    // Sidan hämtar inget utifrån och kör ingen kod.
    expect(html).not.toMatch(/<script|<link|<img|https?:\/\//);
  });
});

describe("textfilen i mappen", () => {
  it("säger vad mappen är, perioden, och vilka filer som finns", () => {
    const text = readme({ m, company: "Lindqvist Mekaniska", unit: "Verkstaden", from: "2025-12-15", to: today, day: today, by: "Anna Ek", lists: ["Systematiskt arbetsmiljöarbete"], files: [{ name: "Avvikelser", rows: 6 }, { name: "Ändringslogg 1", rows: 5000 }, { name: "Ändringslogg 2", rows: 12 }], logParts: 2, logMore: null });
    for (const part of ["Revisionsmapp för Lindqvist Mekaniska, Verkstaden", "Period: 2025-12-15 till 2026-12-15.", "Skapad 2026-12-15 av Anna Ek.", "- Kravlistor/Systematiskt arbetsmiljöarbete.html", "- Avvikelser.xlsx (rader: 6)", "- Ändringslogg 2.xlsx (rader: 12)", "Ändringsloggen är delad i 2 filer, med de äldsta raderna i den första."]) expect(text).toContain(part);
    expect(text).not.toContain("Välj en kortare period");
    // En kort logg är en fil: då står inget om delar. Spärren vid väldigt många rader står för sig.
    const short = { m, company: "A", unit: "B", from: "2026-01-01", to: today, day: today, by: "C", lists: [], files: [] };
    expect(readme({ ...short, logParts: 1, logMore: null })).not.toMatch(/delad|kortare period/);
    expect(readme({ ...short, logParts: 20, logMore: 100_000 })).toContain("Ändringsloggen har fler än 100000 rader i perioden: de 100000 äldsta är med. Välj en kortare period för att få med resten.");
  });
});

describe("ändringsloggen i mappen", () => {
  const row = (seq: number): AuditRow => ({ id: `r${seq}`, seq, at: "2026-12-15 10:00", who: "Anna Ek", wholeCompany: false, title: `Ändring ${seq}`, changes: seq % 2 ? [{ field: "Namn", from: "A", to: "B" }, { field: "Plats", from: "", to: "Lagret" }] : [] });
  async function* pages(sizes: number[]) {
    let seq = 0;
    for (const n of sizes) yield Array.from({ length: n }, () => row(++seq));
  }

  it("en kort logg blir en fil med loggens namn, och en tom logg en fil utan rader", async () => {
    const one = await logFiles(pages([3]), m, 20);
    expect(one.more).toBe(false);
    expect(one.files.map((f) => [f.name, f.rows.length])).toEqual([["Ändringslogg", 3]]);
    expect(one.files[0]!.rows[0]).toEqual([1, "2026-12-15 10:00", "Anna Ek", "Ändring 1", "Namn: A → B; Plats:  → Lagret"]);
    expect(one.files[0]!.rows[1]).toEqual([2, "2026-12-15 10:00", "Anna Ek", "Ändring 2", null]);
    expect(await logFiles(pages([]), m, 20)).toEqual({ files: [{ name: "Ändringslogg", rows: [] }], more: false });
  });

  it("en lång logg delas i flera filer med nummer, äldst först, och ingen rad saknas eller kommer två gånger", async () => {
    const many = await logFiles(pages([5, 5, 2]), m, 20);
    expect(many.more).toBe(false);
    expect(many.files.map((f) => [f.name, f.rows.length])).toEqual([["Ändringslogg 1", 5], ["Ändringslogg 2", 5], ["Ändringslogg 3", 2]]);
    expect(many.files.flatMap((f) => f.rows.map((r) => r[0]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("spärren: fler bitar än som får plats tas inte med, och det sägs", async () => {
    const capped = await logFiles(pages([5, 5, 5]), m, 2);
    expect(capped.more).toBe(true);
    expect(capped.files.map((f) => f.name)).toEqual(["Ändringslogg 1", "Ändringslogg 2"]);
    expect((await logFiles(pages([5, 5]), m, 2)).more).toBe(false);
  });
});
