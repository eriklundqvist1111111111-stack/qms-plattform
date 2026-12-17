/**
 * En zip-fil med flera filer, t.ex. revisionsmappen (docs/revision.md). Paketet som packar används bara
 * här och i src/core/excel.ts, så att det går att byta på ett ställe.
 */
import { strToU8, Zip, ZipDeflate, ZipPassThrough, zipSync } from "fflate";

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

export type ZipEntry = { path: string; data: Uint8Array | string };

/** Filer som redan är hoppackade packas inte en gång till: det tar tid och gör dem inte mindre. */
const PACKED = /\.(pdf|jpe?g|png|webp|gif|zip|xlsx|docx|pptx|mp4|heic)$/i;

/**
 * En zip-fil som skickas medan den byggs, för exporten av allt (docs/kunder.md). Filerna kommer en i taget,
 * så att minnet räcker också när det är många, och svaret får bli hur stort som helst. Två filer får inte
 * heta likadant: den andra får en siffra efter namnet.
 */
export function zipStream(entries: AsyncIterable<ZipEntry>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const zip = new Zip((err, chunk, final) => {
        if (err) return controller.error(err);
        controller.enqueue(chunk);
        if (final) controller.close();
      });
      const used = new Set<string>();
      try {
        for await (const entry of entries) {
          const dot = entry.path.lastIndexOf(".");
          const [stem, ext] = dot > entry.path.lastIndexOf("/") ? [entry.path.slice(0, dot), entry.path.slice(dot)] : [entry.path, ""];
          let path = entry.path;
          for (let n = 2; used.has(path.toLowerCase()); n++) path = `${stem} ${n}${ext}`;
          used.add(path.toLowerCase());
          const file = PACKED.test(path) ? new ZipPassThrough(path) : new ZipDeflate(path, { level: 6 });
          zip.add(file);
          file.push(typeof entry.data === "string" ? strToU8(entry.data) : entry.data, true);
        }
        zip.end();
      } catch (e) {
        controller.error(e);
      }
    },
  });
}

/** Svaret som laddar ner en zip-fil som byggs medan den skickas. */
export function zipStreamResponse(filename: string, stream: ReadableStream<Uint8Array>): Response {
  const ascii = filename.replace(/[^A-Za-z0-9._-]/g, "-");
  return new Response(stream, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${ascii}"`, "Cache-Control": "no-store" } });
}
