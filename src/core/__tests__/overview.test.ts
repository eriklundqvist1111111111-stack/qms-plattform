import { describe, expect, it } from "vitest";
import { MESSAGES } from "../i18n";
import { MAX_TODO, pickSoon, pickTodo, type OpenAction } from "../overview";

const now = new Date("2026-12-14T09:00:00Z");
const day = (n: number) => new Date(now.getTime() + n * 86_400_000);
const a = (id: string, due: number | null, priority = 2, why: string | null = null): OpenAction => ({ id, title: `Åtgärd ${id}`, why, priority, dueDate: due === null ? null : day(due) });
const sv = { m: MESSAGES.sv.overview, lang: "sv" as const };

describe("översikten", () => {
  it("visar högst tre saker, den försenade först", () => {
    const todo = pickTodo({ open: [a("1", 20), a("2", -3), a("3", 5), a("4", 9)], now, ...sv });
    expect(todo).toHaveLength(MAX_TODO);
    expect(todo[0]).toMatchObject({ key: "late-2", urgent: true, href: "/plan?show=late" });
    expect(todo[0]!.text).toBe("Försenad, skulle vara klar 11 dec.");
    expect(todo.slice(1).map((t) => t.key)).toEqual(["3", "4"]);
  });

  it("samlar flera försenade på en rad", () => {
    const todo = pickTodo({ open: [a("1", -1), a("2", -3), a("3", -9), a("4", 2)], now, ...sv });
    expect(todo[0]).toMatchObject({ key: "late", title: "3 åtgärder är försenade", urgent: true });
    expect(todo[0]!.text).toBe("Åtgärd 3 och Åtgärd 2 med flera.");
    expect(todo).toHaveLength(2);
  });

  it("ordnar resten efter vikt och sedan datum", () => {
    const todo = pickTodo({ open: [a("1", 3, 2), a("2", 30, 1), a("3", null, 1)], now, ...sv });
    expect(todo.map((t) => t.key)).toEqual(["2", "3", "1"]);
  });

  it("modulernas egna saker kommer först", () => {
    const first = [{ key: "m", title: "Från en modul", text: "", href: "/example", urgent: true }];
    const todo = pickTodo({ open: [a("1", -1), a("2", 2), a("3", 3)], first, now, ...sv });
    expect(todo.map((t) => t.key)).toEqual(["m", "late-1", "2"]);
  });

  it("skriver texterna på engelska", () => {
    const todo = pickTodo({ open: [a("1", -3), a("2", 4, 2, "Because.")], now, m: MESSAGES.en.overview, lang: "en" });
    expect(todo[0]!.text).toBe("Overdue, was due 11 Dec.");
    expect(todo[1]!.text).toBe("Due 18 Dec. Because.");
  });

  it("Snart: inom 30 dagar, inte det som redan står överst", () => {
    const open = [a("1", 2), a("2", 10), a("3", 29), a("4", 31), a("5", -1), a("6", null)];
    const todo = pickTodo({ open, now, ...sv });
    expect(todo.map((t) => t.key)).toEqual(["late-5", "1", "2"]);
    expect(pickSoon(open, todo, now).map((x) => x.id)).toEqual(["3"]);
  });
});
