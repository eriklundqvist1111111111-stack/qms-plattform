/**
 * En zip-fil med flera filer, t.ex. revisionsmappen (docs/revision.md). Paketet som packar används bara
 * här och i src/core/excel.ts, så att det går att byta på ett ställe.
 */
import { strToU8, zipSync } from "fflate";

/** Tecken som inte får finnas i ett filnamn tas bort. Tomt namn blir "fil". */
export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "fil";
}

/** Packar filerna. Nyckeln är sökvägen i zip-filen ("Mapp/fil.xlsx"), värdet innehållet som text eller bytes. */
export function zipFiles(files: Record<string, Uint8Array | string>): Uint8Array {
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, data]) => [path, typeof data === "string" ? strToU8(data) : data])));
}

/** Svaret som laddar ner zip-filen i webbläsaren. Filnamnet får bara ha enkla tecken. */
export function zipResponse(filename: string, bytes: Uint8Array): Response {
  const ascii = filename.replace(/[^A-Za-z0-9._-]/g, "-");
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${ascii}"`, "Cache-Control": "no-store" } });
}
