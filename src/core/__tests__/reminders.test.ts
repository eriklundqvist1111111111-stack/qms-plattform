import { describe, expect, it } from "vitest";
import { MESSAGES } from "../i18n";
import { composeDaily, composeWeekly, isMonday, pickDaily, pickWeekly, type DueItem } from "../reminders";

const today = "2026-12-15";
const now = new Date("2026-12-15T05:00:00Z");
const item = (key: string, ownerId: string | null, due: string, title = `Sak ${key}`): DueItem => ({ key, ownerId, title, due, source: "Handlingsplanen" });
const who = { name: "Anna", company: "Lindens Mekaniska", unit: "Verkstaden", lang: "sv" as const, appUrl: "https://qms.example.se", now };

describe("vad som ska med", () => {
  const items = [item("a", "u1", "2026-12-18"), item("b", "u1", "2026-12-14"), item("c", "u1", "2026-12-17"), item("d", "u1", "2026-12-10"), item("e", "u2", "2026-12-18"), item("f", null, "2026-12-14"), item("g", "u1", "2026-12-22"), item("h", "u1", "2026-12-23")];

  it("en vanlig dag: det som ska vara klart om tre dagar och det som blev försenat i går, bara ens eget", () => {
    const pick = pickDaily(items, "u1", today);
    expect(pick.soon.map((i) => i.key)).toEqual(["a"]);
    expect(pick.late.map((i) => i.key)).toEqual(["b"]);
    // Det som blev försenat för fem dagar sedan påminns inte varje dag: det kommer i veckans sammanfattning.
    expect(pickDaily(items, "u2", today)).toEqual({ soon: [items[4]], late: [] });
    expect(pickDaily(items, "u3", today)).toEqual({ soon: [], late: [] });
  });

  it("måndagen: allt som är försenat och det som ska vara klart inom sju dagar", () => {
    const week = pickWeekly(items, today);
    expect(week.late.map((i) => i.key)).toEqual(["d", "b", "f"]);
    expect(week.week.map((i) => i.key)).toEqual(["c", "a", "e", "g"]);
  });

  it("måndag räknas i svensk tid", () => {
    expect(isMonday(new Date("2026-12-14T05:00:00Z"))).toBe(true);
    expect(isMonday(new Date("2026-12-15T05:00:00Z"))).toBe(false);
    // Söndag kväll i UTC är redan måndag i Sverige.
    expect(isMonday(new Date("2026-12-13T23:30:00Z"))).toBe(true);
  });
});

describe("mejlen", () => {
  it("inget att säga: inget mejl", () => {
    expect(composeDaily({ soon: [], late: [] }, who, MESSAGES.sv)).toBeNull();
    expect(composeWeekly({ late: [], week: [] }, null, who, MESSAGES.sv)).toBeNull();
    expect(composeWeekly({ late: [], week: [] }, { late: 0, week: 0 }, who, MESSAGES.sv)).toBeNull();
  });

  it("den dagliga påminnelsen: det försenade först, med källa, datum och länk", () => {
    const mail = composeDaily({ late: [item("b", "u1", "2026-12-14", "Byt stegen")], soon: [item("a", "u1", "2026-12-18", "Granska RUT-012 Kalibrering")] }, who, MESSAGES.sv)!;
    expect(mail.subject).toBe("Lindens Mekaniska: Försenat: Byt stegen");
    expect(mail.text).toBe(
      "Hej Anna!\n\nDet här skulle ha varit klart i går:\n- Byt stegen (Handlingsplanen, senast 14 dec)\n\nDet här ska vara klart om tre dagar:\n- Granska RUT-012 Kalibrering (Handlingsplanen, senast 18 dec)\n\nÖppna appen:\nhttps://qms.example.se/overview\n\nDu får det här från QMS. Under Inställningar väljer du vad du vill ha via e-post.",
    );
    const soon = composeDaily({ late: [], soon: [item("a", "u1", "2026-12-18", "Skyddsrond"), item("c", "u1", "2026-12-18", "Internrevision")] }, { ...who, lang: "en", appUrl: "" }, MESSAGES.en)!;
    expect(soon.subject).toBe("Lindens Mekaniska: Soon: Skyddsrond and more");
    expect(soon.text).toContain("This is due in three days:\n- Skyddsrond (Handlingsplanen, due 18 Dec)");
    // Utan APP_URL blir mejlet utan länk.
    expect(soon.text).not.toContain("http");
  });

  it("många saker kortas till åtta rader", () => {
    const many = Array.from({ length: 11 }, (_, i) => item(`k${i}`, "u1", "2026-12-18", `Sak ${String(i).padStart(2, "0")}`));
    const mail = composeDaily({ late: [], soon: many }, who, MESSAGES.sv)!;
    expect(mail.text.match(/^- Sak/gm)).toHaveLength(8);
    expect(mail.text).toContain("- och 3 till");
  });

  it("veckans sammanfattning: det egna, och för den ansvariga hur det ser ut på hela enheten", () => {
    const mine = { late: [item("d", "u1", "2026-12-10", "Byt stegen")], week: [item("a", "u1", "2026-12-18", "Skyddsrond")] };
    const admin = composeWeekly(mine, { late: 3, week: 4 }, who, MESSAGES.sv)!;
    expect(admin.subject).toBe("Lindens Mekaniska: Veckan som kommer");
    expect(admin.text).toContain("Försenat:\n- Byt stegen (Handlingsplanen, senast 10 dec)");
    expect(admin.text).toContain("Ska vara klart den här veckan:\n- Skyddsrond (Handlingsplanen, senast 18 dec)");
    expect(admin.text).toContain("På hela Verkstaden: 3 försenade och 4 som ska vara klara den här veckan.");
    expect(composeWeekly(mine, null, who, MESSAGES.sv)!.text).not.toContain("På hela");
    // Den ansvariga får mejlet även utan egna saker, om det finns något på enheten.
    const only = composeWeekly({ late: [], week: [] }, { late: 2, week: 0 }, who, MESSAGES.sv)!;
    expect(only.text).toContain("Inget är försenat, och inget ska vara klart den här veckan.\n\nPå hela Verkstaden: 2 försenade");
  });
});
