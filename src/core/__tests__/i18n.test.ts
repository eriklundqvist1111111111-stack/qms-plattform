import { describe, expect, it } from "vitest";
import { fmt, langOf, MESSAGES, placeholders } from "../i18n";
import { messages as checkMessages } from "../../modules/checks/messages";
import { messages as documentMessages } from "../../modules/documents/messages";
import { messages as reportMessages } from "../../modules/reports/messages";
import { messages as yearMessages, SUGGESTIONS } from "../../modules/year/messages";

type Tree = { [key: string]: string | Tree };

/** Alla texter som "område.nyckel" → text. */
function flat(tree: Tree, prefix = ""): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((out, [k, v]) => {
    return typeof v === "string" ? { ...out, [`${prefix}${k}`]: v } : { ...out, ...flat(v, `${prefix}${k}.`) };
  }, {});
}

function compare(sv: Tree, en: Tree) {
  const a = flat(sv);
  const b = flat(en);
  expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
  for (const key of Object.keys(a)) {
    expect(a[key]!.trim(), key).not.toBe("");
    expect(b[key]!.trim(), key).not.toBe("");
    expect(placeholders(b[key]!), key).toEqual(placeholders(a[key]!));
  }
}

describe("texterna", () => {
  it("finns på båda språken, med samma platshållare", () => {
    compare(MESSAGES.sv, MESSAGES.en);
    compare(documentMessages.sv, documentMessages.en);
    compare(yearMessages.sv, yearMessages.en);
    compare(reportMessages.sv, reportMessages.en);
    compare(checkMessages.sv, checkMessages.en);
    expect(SUGGESTIONS.en).toHaveLength(SUGGESTIONS.sv.length);
  });

  it("fyller i platshållare", () => {
    expect(fmt("Senast {day}.", { day: "5 dec" })).toBe("Senast 5 dec.");
    expect(fmt("{n} av {total}", { n: 1, total: 3 })).toBe("1 av 3");
    expect(fmt("{okänd}", {})).toBe("{okänd}");
  });

  it("svenska gäller när inget annat är valt", () => {
    expect(langOf("EN")).toBe("en");
    expect(langOf("en")).toBe("en");
    expect(langOf("SV")).toBe("sv");
    expect(langOf(undefined)).toBe("sv");
    expect(langOf("de")).toBe("sv");
  });
});
