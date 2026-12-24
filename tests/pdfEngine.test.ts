import {
  PDFDocument,
  PDFRawStream,
  decodePDFRawStream,
  PDFArray,
} from "pdf-lib";
import {
  sequentialBatch,
  flattenPdf,
  sampleBackground,
  inspectPages,
  type Overlay,
} from "@/engines/pdfEngine";

async function fixture() {
  const pdf = await PDFDocument.create();
  pdf.addPage([600, 800]);
  pdf.addPage([800, 600]).drawText("Original");
  return pdf.save();
}
async function operators(bytes: Uint8Array, index: number) {
  const page = (await PDFDocument.load(bytes)).getPage(index);
  const contents = page.node.Contents();
  if (!contents) return "";
  const streams =
    contents instanceof PDFArray ? contents.asArray() : [contents];
  return streams
    .map((ref) =>
      String.fromCharCode(
        ...decodePDFRawStream(
          page.doc.context.lookup(ref) as PDFRawStream,
        ).decode(),
      ),
    )
    .join("\n");
}
const block = {
  id: "1",
  pageIndex: 1,
  xRatio: 0.25,
  yRatio: 0.25,
  wRatio: 0.5,
  hRatio: 0.25,
};
test("flattens Helvetica text on the requested page and preserves the original", async () => {
  const input = await fixture();
  const edit: Overlay = {
    ...block,
    kind: "text",
    text: "Hello",
    color: "#000000",
    fontSize: 18,
  };
  const output = await flattenPdf(input, [edit]);
  expect(await inspectPages(output)).toHaveLength(2);
  expect(await operators(output, 0)).toBe("");
  const ops = await operators(output, 1);
  expect(ops).toContain("200 300 Tm");
  expect(ops).toContain("<48656C6C6F> Tj");
  expect(await operators(input, 1)).not.toContain("48656C6C6F");
});
test("erase paints sampled color over existing content without destroying it", async () => {
  const pixels = new Uint8Array(40 * 40 * 4).fill(255);
  for (let i = 0; i < pixels.length; i += 4) pixels[i] = 0;
  pixels[8 * 40 * 4 + 40] = 255;
  const color = sampleBackground(block, 40, 40, pixels);
  expect(color).toBe("#00ffff");
  const output = await flattenPdf(await fixture(), [
    { ...block, kind: "erase", color },
  ]);
  const ops = await operators(output, 1);
  expect(ops).toContain("0 1 1 rg");
  expect(ops.indexOf("0 1 1 rg")).toBeGreaterThan(ops.indexOf(" Tj"));
  expect(ops).toContain("200 300 cm");
  expect(ops).toContain("400 150 l");
  expect(ops).toContain("\nf\n");
});

test("batch refuses 21 files before reading any", async () => {
  const processFile = jest.fn();
  await expect(
    sequentialBatch(Array(21).fill("a"), processFile),
  ).rejects.toThrow("20");
  expect(processFile).not.toHaveBeenCalled();
});
test("renders one valid document at a time in order with live progress", async () => {
  let inFlight = 0;
  const progress: number[] = [];
  const results = await sequentialBatch(
    ["a", "b", "c"],
    async (name, index) => {
      expect(++inFlight).toBe(1);
      const bytes = await flattenPdf(await fixture(), [
        { ...block, kind: "text", fontSize: 12, color: "#000000", text: name },
      ]);
      const stream = await operators(bytes, 1);
      expect(stream).toContain("<" + (61 + index) + "> Tj");
      inFlight--;
      return name;
    },
    (n) => progress.push(n),
  );
  expect(results).toEqual(["a", "b", "c"]);
  expect(progress).toEqual([1, 2, 3]);
});

test("reuses the PNG asset when stamping both pages", async () => {
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const image: Overlay = {
    ...block,
    kind: "image",
    stamp: true,
    color: "#000000",
    rotationDeg: 0.7,
    png,
  };
  const out = await flattenPdf(await fixture(), [
    image,
    { ...image, id: "second", pageIndex: 0 },
  ]);
  const pdf = await PDFDocument.load(out);
  const resources = pdf.getPages().map(page => page.node.normalizedEntries().XObject.values()[0]);
  expect(resources[0]).toBeDefined();
  expect(resources[0]).toEqual(resources[1]);
  expect(await operators(out, 0)).toContain(" Do");
  expect(await operators(out, 1)).toContain(" Do");
});
