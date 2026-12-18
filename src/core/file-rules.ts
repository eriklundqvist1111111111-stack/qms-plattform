/**
 * Reglerna för uppladdade filer (docs/dokument.md), som rena funktioner: vilka sorters filer som tas emot, hur
 * stora, och hur ett filnamn görs ofarligt. Används både i webbläsaren och på servern.
 */

/** Största filen: 25 MB. */
export const FILE_MAX_BYTES = 25 * 1024 * 1024;

/** Filtyperna som tas emot, efter filändelse. Inget som går att köra, och inga webbsidor. */
export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  txt: "text/plain",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

/** Filens typ efter ändelsen, eller null om sorten inte tas emot. */
export function fileTypeOf(name: string): string | null {
  // Ändelsen efter ett namn: ".pdf" utan något före är inget filnamn.
  const ext = /[^./\\]\.([a-z0-9]{2,5})$/i.exec(name)?.[1]?.toLowerCase();
  return (ext && FILE_TYPES[ext]) || null;
}

/**
 * Ett ofarligt filnamn: bara bokstäver, siffror, punkt, bindestreck och understreck, utan mappar, och högst 100
 * tecken. Ändelsen behålls. Ett namn som blir tomt heter "fil".
 */
export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) : "";
  const stem = (dot > 0 ? base.slice(0, dot) : base).normalize("NFC").replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 90) || "fil";
  return ext ? `${stem}.${ext}` : stem;
}

/** Storleken som text: "340 kB" eller "2,4 MB" (på engelska med punkt). */
export function fileSizeText(bytes: number, lang: "sv" | "en" = "sv"): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`;
  const mb = (Math.round((bytes / (1024 * 1024)) * 10) / 10).toString();
  return `${lang === "sv" ? mb.replace(".", ",") : mb} MB`;
}

/** Varför en fil inte tas emot, eller null när den går bra. */
export function fileProblem(name: string, size: number): "type" | "size" | "empty" | null {
  if (!fileTypeOf(name)) return "type";
  if (size <= 0) return "empty";
  return size > FILE_MAX_BYTES ? "size" : null;
}

const starts = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);

/**
 * Stämmer filens innehåll med sorten som ändelsen säger? Filnamnet går att sätta till vad som helst, så
 * servern läser filens början efter uppladdningen (docs/sakerhet.md). `head` är filens första byte.
 * - PDF börjar med `%PDF-`.
 * - Word, Excel, PowerPoint och OpenDocument är zip-filer (`PK`).
 * - PNG och JPEG känns igen på sina första byte.
 * - En textfil får inte vara något av det ovan, inget program (`MZ`, `ELF`), och inte innehålla nollbyte.
 */
export function contentMatches(type: string, head: Uint8Array): boolean {
  const pdf = starts(head, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  const zip = starts(head, [0x50, 0x4b, 0x03, 0x04]);
  const png = starts(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const jpeg = starts(head, [0xff, 0xd8, 0xff]);
  if (type === "application/pdf") return pdf;
  if (type === "image/png") return png;
  if (type === "image/jpeg") return jpeg;
  if (type === "text/plain") {
    const program = starts(head, [0x4d, 0x5a]) || starts(head, [0x7f, 0x45, 0x4c, 0x46]);
    return !pdf && !zip && !png && !jpeg && !program && !head.includes(0);
  }
  // Övriga sorter som tas emot är kontorsdokument, som alla är zip-filer.
  return zip;
}
