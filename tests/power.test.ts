import { PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import {
  placement,
  watermark,
  searchable,
  insights,
  comparePages,
  sensitive,
  box,
} from "@/engines/intelligence";
const line = {
  xRatio: 0.45,
  yRatio: 0.7,
  wRatio: 0.27,
  hRatio: 0.05,
  pageIndex: 0,
  text: "Signature",
};
test("Auto placement stays on page and explicit placement overrides detection", () => {
  expect(placement([line], 0, "Auto")).toMatchObject({
    xRatio: 0.45,
    pageIndex: 0,
  });
  expect(placement([line], 0, "Left").xRatio).toBe(0.07);
  expect(
    placement([{ ...line, xRatio: 0.99, yRatio: 0.01 }], 0, "Auto").yRatio,
  ).toBe(0.01);
  expect(box({ ...line, xRatio: 0 })).toMatchObject({ xRatio: 0 });
  expect(sensitive.test("Email test@example.org")).toBe(true);
});
test("comparison retains duplicate counts and gives page citations", () => {
  expect(comparePages(["A\nA", "Due 30"], ["A", "Due 31"])).toEqual([
    { page: 1, removed: ["A"], added: [] },
    { page: 2, removed: ["Due 30"], added: ["Due 31"] },
  ]);
  expect(
    insights(["Invoice", "Total $500"], "What is the total?").hits[0].page,
  ).toBe(2);
});
test("searchable copy uses invisible text and watermark preserves pages", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.addPage();
  const raw = await pdf.save();
  const data = await searchable(raw, [line]);
  const doc = await PDFDocument.load(data);
  const content = doc.context
    .enumerateIndirectObjects()
    .map(([, x]) =>
      x instanceof PDFRawStream
        ? Buffer.from(decodePDFRawStream(x).decode()).toString("latin1")
        : "",
    )
    .join("");
  expect(content).toContain("3 Tr");
  expect(content).toContain("Tj");
  expect(
    (await PDFDocument.load(await watermark(raw, "Draft"))).getPageCount(),
  ).toBe(2);
  await expect(searchable(raw, [])).rejects.toThrow("No Latin");
});
