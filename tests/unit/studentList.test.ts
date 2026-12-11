import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { studentListDocx, studentListPdf, studentListXlsx } from "@/lib/export/studentList";

const rows = [{ name: "Anna <M.>", school: "GS Nord" }];

describe("student list export", () => {
  it("writes a valid multi-page pdf with escaped text", async () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ name: `Jörg (${i})`, school: "Grundschule an der Straße" }));
    const text = new TextDecoder("latin1").decode(await studentListPdf(many, "Liste – 05/2026").arrayBuffer());
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 3");
    expect(text).toContain("Jörg \\(0\\)");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("writes names and schools into the xlsx sheet", async () => {
    const zip = await JSZip.loadAsync(await (await studentListXlsx(rows, "Liste")).arrayBuffer());
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet).toContain("Anna &lt;M.&gt;");
    expect(sheet).toContain("GS Nord");
  });

  it("writes names and schools into the docx body", async () => {
    const zip = await JSZip.loadAsync(await (await studentListDocx(rows, "Liste")).arrayBuffer());
    const doc = await zip.file("word/document.xml")!.async("string");
    expect(doc).toContain("Anna &lt;M.&gt;");
    expect(doc).toContain("GS Nord");
  });
});
