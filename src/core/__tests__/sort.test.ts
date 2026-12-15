import { describe, expect, it } from "vitest";
import { byName } from "../sort";

describe("svensk bokstavsordning", () => {
  it("å, ä och ö kommer sist, i den ordningen, och listan som skickas in ändras inte", () => {
    const list = [{ name: "Städ AB" }, { name: "Östra Lack" }, { name: "Stål AB" }, { name: "Ånge Plåt" }, { name: "abc" }, { name: "Zeta" }, { name: "Ärlig Frakt" }];
    expect(byName(list).map((x) => x.name)).toEqual(["abc", "Stål AB", "Städ AB", "Zeta", "Ånge Plåt", "Ärlig Frakt", "Östra Lack"]);
    expect(list[0]!.name).toBe("Städ AB");
  });
});
