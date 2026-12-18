import { describe, expect, it } from "vitest";
import { guideActionWords, type GuideArea } from "../guide";

// Guidens åtgärder på det valda språket (docs/guiden.md): texten sparas när åtgärden skapas, och ska ändå
// följa med när företaget byter språk.
const t = (sv: string, en: string) => ({ sv, en });
const areas: GuideArea[] = [{ slug: "ansvar", name: t("Ansvar", "Responsibility"), intro: t("a", "a"), questions: [{ key: "ansvar.vardag", text: t("Fråga?", "Question?"), action: t("Bestäm vem som sköter det", "Decide who looks after it"), why: t("Någon behöver hålla i det.", "Someone needs to keep it going."), priority: 1 }] }];
const action = { id: "a1", title: "Decide who looks after it", why: "Someone needs to keep it going.", source: "guide", sourceKey: "ansvar.vardag" };

describe("guidens åtgärder på det valda språket", () => {
  it("en åtgärd som skapades på engelska visas på svenska, och tvärtom", () => {
    expect(guideActionWords(action, areas, "sv")).toEqual({ ...action, title: "Bestäm vem som sköter det", why: "Någon behöver hålla i det." });
    expect(guideActionWords({ ...action, title: "Bestäm vem som sköter det", why: "Någon behöver hålla i det." }, areas, "en")).toMatchObject({ title: "Decide who looks after it", why: "Someone needs to keep it going." });
    expect(guideActionWords(action, areas, "en")).toEqual(action);
  });

  it("en titel som någon har skrivit om för hand står kvar", () => {
    expect(guideActionWords({ ...action, title: "Rut sköter det" }, areas, "sv")).toMatchObject({ title: "Rut sköter det", why: "Någon behöver hålla i det." });
  });

  it("andra åtgärder, och frågor som inte finns kvar, rörs inte", () => {
    const manual = { ...action, source: "manual", sourceKey: null };
    expect(guideActionWords(manual, areas, "sv")).toBe(manual);
    const gone = { ...action, sourceKey: "ansvar.borttagen" };
    expect(guideActionWords(gone, areas, "sv")).toBe(gone);
    // Utan förklaring i urvalet läggs ingen till.
    expect(guideActionWords({ title: action.title, source: "guide", sourceKey: "ansvar.vardag" }, areas, "sv")).toEqual({ title: "Bestäm vem som sköter det", source: "guide", sourceKey: "ansvar.vardag" });
  });
});
