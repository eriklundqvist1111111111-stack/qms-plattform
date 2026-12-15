import { describe, expect, it } from "vitest";
import { AMBIGUOUS_NAMES, COMMON_NAMES, findNames, nameWords, replaceNames, replacementText } from "../name-guard";

// Spärren mot namn i fritext (docs/grunden.md), hämtad från förskoleappen.
const words = (text: string, ignore?: string[]) => findNames(text, ignore).map((h) => h.word);

describe("spärren mot namn", () => {
  it("hittar vanliga förnamn, även med liten bokstav och i ägandeform", () => {
    expect(words("Kalle ramlade och Alva tröstade honom.")).toEqual(["Kalle", "Alva"]);
    expect(words("knuffade alva i sandlådan")).toEqual(["alva"]);
    expect(words("Tog Mohammeds spade.")).toEqual(["Mohammeds"]);
    expect(words("Lisa-Marie grät.")).toEqual(["Lisa-Marie"]);
  });

  it("vanliga ord som också är namn räknas bara med stor bokstav mitt i en mening", () => {
    expect(words("Läste en saga. Klara sig själv gick bra. Han har ont i axeln och i höger axel.")).toEqual([]);
    expect(words("Snubblade på en tuva. Max tre barn i taget.")).toEqual([]);
    expect(words("Barnen lekte med Saga och Liv vid gungorna.")).toEqual(["Saga", "Liv"]);
    expect(words("Det var Axel som föll.")).toEqual(["Axel"]);
  });

  it("vanliga ord och barn A räknas inte", () => {
    expect(words("Barn A ramlade från klätterställningen och slog i pannan. Barn B blev ledsen.")).toEqual([]);
    expect(words("En spik sticker upp ur sandlådans kant vid gungorna.")).toEqual([]);
    expect(words("Lyfte ett barn till skötbordet och fick ont i ryggen.")).toEqual([]);
  });

  it("den som rapporterar får stå med sitt namn", () => {
    expect(words("Hugo och jag lyfte bordet.", ["Hugo Berg"])).toEqual([]);
    expect(words("Hugo och Elsa lyfte bordet.", ["Hugo"])).toEqual(["Elsa"]);
  });

  it("byter namnen mot barn A och barn B, samma namn får samma bokstav", () => {
    const text = "Kalle sa att Alva inte fick vara med. Alva grät och Kalles pedagog tröstade.";
    expect(replaceNames(text)).toBe("Barn A sa att barn B inte fick vara med. Barn B grät och barn A:s pedagog tröstade.");
    expect(nameWords(findNames(text))).toEqual(["Kalle", "Alva"]);
    expect(replacementText(text)).toBe("barn A, barn B");
  });

  it("hoppar över bokstäver som redan används", () => {
    expect(replaceNames("Barn A knuffade Elsa.")).toBe("Barn A knuffade barn B.");
    expect(replacementText("Barn A knuffade Elsa.")).toBe("barn B");
  });

  it("ordet som skrivs i stället kommer från paketet, på appens språk", () => {
    expect(replaceNames("Kalle pushed Alva. Child A cried.", "child")).toBe("Child B pushed child C. Child A cried.");
    expect(replacementText("Kalle pushed Alva.", "child")).toBe("child A, child B");
    expect(replaceNames("Inget namn här.", "barn")).toBe("Inget namn här.");
  });

  it("listorna är i små bokstäver och överlappar inte", () => {
    for (const n of [...COMMON_NAMES, ...AMBIGUOUS_NAMES]) expect(n).toBe(n.toLowerCase());
    for (const n of AMBIGUOUS_NAMES) expect(COMMON_NAMES.has(n), n).toBe(false);
    expect(COMMON_NAMES.size).toBeGreaterThan(200);
  });
});
