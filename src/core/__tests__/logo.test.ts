import { describe, expect, it } from "vitest";
import { logoType, logoUrl } from "../logo";

const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0, 0, 0, 0, 0]);

describe("logotypen", () => {
  it("känns igen på filens första byte, inte på namnet", () => {
    expect(logoType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(logoType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(logoType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
  });

  it("allt annat tas inte emot: SVG, GIF, text och tomt", () => {
    expect(logoType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(logoType(new TextEncoder().encode("GIF89a........"))).toBeNull();
    expect(logoType(new TextEncoder().encode("<!DOCTYPE html><html>"))).toBeNull();
    expect(logoType(new Uint8Array())).toBeNull();
    // RIFF som inte är WebP (t.ex. en ljudfil).
    expect(logoType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45]))).toBeNull();
  });

  it("adressen byts när logotypen byts, så att webbläsaren hämtar den nya", () => {
    expect(logoUrl(null)).toBeNull();
    expect(logoUrl(1797276820549)).toBe("/logo?v=1797276820549");
  });
});
