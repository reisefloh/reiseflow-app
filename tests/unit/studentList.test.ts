import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { studentListDocx, studentListXlsx } from "@/lib/export/studentList";

const rows = [{ name: "Anna <M.>", school: "GS Nord" }];

describe("student list export", () => {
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
