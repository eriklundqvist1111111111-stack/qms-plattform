import { describe, expect, it } from "vitest";
import { DEFAULT_CONTENT } from "../defaults";
import { introLabels, introRunSchema, QR_MAX_PER_HOUR } from "../intro-qr";
import { messages } from "../messages";
import { firstError } from "../rules";

const m = messages.sv;
const points = introLabels(DEFAULT_CONTENT.intro, "sv");
const keys = points.map((p) => p.key);

describe("introduktionen via QR-kod", () => {
  it("visar modulens nio punkter på enhetens språk", () => {
    expect(points).toHaveLength(9);
    expect(points[0]).toEqual({ key: "chef", label: "Vet vem som är närmaste chef, och vem man frågar" });
    expect(introLabels(DEFAULT_CONTENT.intro, "en")[0]!.label).toBe("Knows who the immediate manager is, and whom to ask");
    expect(QR_MAX_PER_HOUR).toBe(20);
  });

  it("kräver ett namn och att alla punkter är bockade", () => {
    const schema = introRunSchema(keys);
    expect(schema.parse({ name: "  Kim Kollega ", checks: keys })).toEqual({ name: "Kim Kollega", checks: keys });
    const error = (input: object) => firstError(schema.safeParse(input).error!, m);
    expect(error({ name: "K", checks: keys })).toBe("Skriv ditt namn, minst två tecken.");
    expect(error({ name: "Kim", checks: keys.slice(1) })).toBe("Bocka av alla punkter. Fråga personalen om något är oklart.");
    // Det går inte att skicka in egna nycklar i stället för punkterna.
    expect(error({ name: "Kim", checks: [...keys.slice(1), "hittepa"] })).toBe("Bocka av alla punkter. Fråga personalen om något är oklart.");
  });
});
