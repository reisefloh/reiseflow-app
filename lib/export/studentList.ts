import JSZip from "jszip";

export type StudentRow = { name: string; school: string };

const COLS = ["Nr.", "Name", "Schule"] as const;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cells = (r: StudentRow, i: number) => [String(i + 1), r.name, r.school];

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

export async function studentListXlsx(rows: StudentRow[], title: string): Promise<Blob> {
  const cell = (v: string, col: number, row: number, bold = false) =>
    `<c r="${"ABC"[col]}${row}" t="inlineStr"${bold ? ' s="1"' : ""}><is><t>${esc(v)}</t></is></c>`;
  const line = (vals: readonly string[], row: number, bold = false) => `<row r="${row}">${vals.map((v, c) => cell(v, c, row, bold)).join("")}</row>`;
  const sheet =
    `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="3" width="40" customWidth="1"/></cols><sheetData>` +
    line(COLS, 1, true) +
    rows.map((r, i) => line(cells(r, i), i + 2)).join("") +
    "</sheetData></worksheet>";
  const zip = new JSZip();
  zip.file("xl/worksheets/sheet1.xml", sheet);
  zip.file("[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(title.slice(0, 31).replace(/[\\/?*[\]:]/g, "-"))}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", `${XML}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function studentListDocx(rows: StudentRow[], title: string): Promise<Blob> {
  const W = [800, 4100, 4100];
  const tc = (t: string, w: number, bold = false) =>
    `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr><w:p><w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p></w:tc>`;
  const tr = (vals: readonly string[], bold = false) => `<w:tr>${vals.map((v, c) => tc(v, W[c], bold)).join("")}</w:tr>`;
  const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join("");
  const body =
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>${esc(title)}</w:t></w:r></w:p>` +
    `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${W.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` +
    tr(COLS, true) +
    rows.map((r, i) => tr(cells(r, i))).join("") +
    "</w:tbl><w:sectPr/>";
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `${XML}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

const WIN: Record<string, number> = { "–": 0x96, "—": 0x97, "„": 0x84, "“": 0x93, "”": 0x94, "€": 0x80 };
const pdfText = (s: string) =>
  [...s].map((c) => { const n = WIN[c] ?? c.charCodeAt(0); return String.fromCharCode(n < 256 ? n : 63); }).join("").replace(/[\\()]/g, "\\$&");

/** Minimal dependency-free PDF (A4, Helvetica) so the list downloads directly, without a print dialog. */
export function studentListPdf(rows: StudentRow[], title: string): Blob {
  const PAGE_H = 842, TOP = 800, BOTTOM = 50, LINE = 14, X = [40, 80, 250], WRAP = [0, 24, 52];
  const wrap = (s: string, n: number) => {
    const out: string[] = [];
    let cur = "";
    for (const w of s.split(/\s+/)) {
      if (cur && (cur + " " + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w;
    }
    return [...out, cur];
  };
  const pages: string[][] = [[]];
  let y = TOP;
  const put = (text: string, x: number, bold = false) => pages[pages.length - 1].push(`BT /${bold ? "F2" : "F1"} ${bold ? 11 : 10} Tf ${x} ${y} Td (${pdfText(text)}) Tj ET`);
  const newPage = () => { pages.push([]); y = TOP; };
  put(title, X[0], true);
  y -= LINE * 2;
  put(COLS[0], X[0], true); put(COLS[1], X[1], true); put(COLS[2], X[2], true);
  y -= LINE;
  rows.forEach((r, i) => {
    const c = cells(r, i), lines = [[], wrap(c[1], WRAP[1]), wrap(c[2], WRAP[2])] as string[][];
    const h = Math.max(lines[1].length, lines[2].length);
    if (y - h * LINE < BOTTOM) newPage();
    put(c[0], X[0]);
    for (let l = 0; l < h; l++) { if (lines[1][l]) put(lines[1][l], X[1]); if (lines[2][l]) put(lines[2][l], X[2]); y -= LINE; }
  });
  const objs: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
  pages.forEach((p, i) => {
    const s = p.join("\n");
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([Uint8Array.from(out, (c) => c.charCodeAt(0))], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
