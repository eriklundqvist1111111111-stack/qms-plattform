/**
 * Excel in och ut (docs/excel.md). Modulerna använder de här två funktionerna och inget annat, så att
 * paketet som läser filer går att byta på ett ställe.
 *
 * - Läsa: paketet read-excel-file (en .xlsx-fil är en zip med XML, och filer från Excel, Google Sheets
 *   och LibreOffice skiljer sig åt mer än man tror).
 * - Skriva: gör vi själva. Vi bestämmer innehållet, så det räcker med en enkel fil med rubriker i fetstil.
 */
import { strToU8, unzipSync, zipSync } from "fflate";
import { readSheet } from "read-excel-file/node";

export type Cell = string | number | boolean | Date | null;
export type SheetColumn = { title: string; width?: number };

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Så mycket får en inläst fil packa upp till, och så många delar får den ha. En vanlig Excel-fil är långt under. */
export const XLSX_MAX_UNPACKED = 40 * 1024 * 1024;
export const XLSX_MAX_PARTS = 500;

/**
 * Kontrollerar en uppladdad fil innan den packas upp: att den verkligen är en zip (det en .xlsx är), och att
 * den inte packar upp till något orimligt stort. En liten fil kan annars vara gjord för att fylla minnet.
 * Storleken läses ur filens innehållsförteckning, utan att något packas upp. Null: inget fel.
 */
export function xlsxProblem(bytes: Uint8Array): "type" | "size" | null {
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) return "type";
  let total = 0;
  let parts = 0;
  try {
    // Filtret svarar alltid nej: då läses bara förteckningen.
    unzipSync(bytes, { filter: (file) => { total += file.originalSize; parts++; return false; } });
  } catch {
    return "type";
  }
  return total > XLSX_MAX_UNPACKED || parts > XLSX_MAX_PARTS ? "size" : null;
}

/** Första bladet som rader av celler: text, tal, sant/falskt, datum eller tomt. Kastar om filen inte går att läsa. */
export async function readFirstSheet(data: ArrayBuffer | Uint8Array): Promise<Cell[][]> {
  const problem = xlsxProblem(data instanceof Uint8Array ? data : new Uint8Array(data));
  if (problem) throw new Error(`Filen går inte att läsa (${problem}).`);
  const rows = await readSheet(data instanceof Uint8Array ? Buffer.from(data) : Buffer.from(new Uint8Array(data)));
  return rows.map((row) => row.map((c) => (c === undefined || c === "" ? null : (c as Cell))));
}

const esc = (s: string) =>
  s
    // Tecken som inte får finnas i XML tas bort.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** A, B, … Z, AA, AB … */
function columnName(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** Excel räknar dagar från den 30 december 1899. */
const serial = (d: Date) => Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(1899, 11, 30)) / 86_400_000);

function cellXml(value: Cell, ref: string, header: boolean): string {
  if (value === null || value === "") return "";
  // All text skrivs som text, aldrig som formel: en cell som börjar med = räknas inte ut.
  if (typeof value === "string") return `<c r="${ref}" t="inlineStr"${header ? ' s="1"' : ""}><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
  if (typeof value === "number") return Number.isFinite(value) ? `<c r="${ref}"><v>${value}</v></c>` : "";
  if (typeof value === "boolean") return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
  return `<c r="${ref}" s="2"><v>${serial(value)}</v></c>`;
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006/relationships";

/** En .xlsx-fil med ett blad: rubrikraden i fetstil och låst, datum som riktiga datum (ÅÅÅÅ-MM-DD). */
export function writeSheet(sheetName: string, columns: SheetColumn[], rows: Cell[][]): Uint8Array {
  const all: Cell[][] = [columns.map((c) => c.title), ...rows];
  const body = all
    .map((row, r) => `<row r="${r + 1}">${row.map((value, c) => cellXml(value, `${columnName(c)}${r + 1}`, r === 0)).join("")}</row>`)
    .join("");
  const cols = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? 18}" customWidth="1"/>`).join("");
  const sheet =
    `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
  const styles =
    `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts>` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>';
  // Bladets namn får vara högst 31 tecken och inte innehålla vissa tecken.
  const name = esc(sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Blad1");
  return zipSync({
    "[Content_Types].xml": strToU8(
      `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(`${HEAD}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(
      `${HEAD}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
    "xl/styles.xml": strToU8(styles),
  });
}

/** Svaret som laddar ner filen i webbläsaren. */
export function xlsxResponse(filename: string, bytes: Uint8Array): Response {
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": XLSX_MIME, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}
