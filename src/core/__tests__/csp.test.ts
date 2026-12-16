import { describe, expect, it } from "vitest";
import { cspFor } from "../csp";

describe("reglerna för vad sidan får köra", () => {
  const rules = Object.fromEntries(cspFor("abc123").split("; ").map((r) => [r.split(" ")[0], r.split(" ").slice(1)]));

  it("skript körs bara med förfrågans nyckel, aldrig inbäddade i sidan och aldrig med eval", () => {
    expect(rules["script-src"]).toEqual(["'self'", "'nonce-abc123'", "'strict-dynamic'"]);
    expect(cspFor("abc123")).not.toContain("unsafe-eval");
  });

  it("inget hämtas från andra än appen själv, utom uppladdningen till fillagringen", () => {
    expect(rules["default-src"]).toEqual(["'self'"]);
    expect(rules["connect-src"]).toEqual(["'self'", "https://vercel.com", "https://*.blob.vercel-storage.com"]);
    expect(rules["img-src"]).toEqual(["'self'", "blob:", "data:"]);
  });

  it("sidan kan inte bäddas in, och formulär skickas bara till appen", () => {
    expect(rules["frame-ancestors"]).toEqual(["'none'"]);
    expect(rules["form-action"]).toEqual(["'self'"]);
    expect(rules["object-src"]).toEqual(["'none'"]);
    expect(rules["base-uri"]).toEqual(["'self'"]);
  });

  it("stil direkt på ett element är tillåten (kundens färger), men stilmallar ska bära nyckeln", () => {
    expect(rules["style-src"]).toEqual(["'self'", "'nonce-abc123'"]);
    expect(rules["style-src-attr"]).toEqual(["'unsafe-inline'"]);
  });

  it("i utveckling tillåts det React behöver", () => {
    expect(cspFor("x", true)).toContain("'unsafe-eval'");
  });
});
