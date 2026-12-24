import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  type PDFPage,
} from "pdf-lib";
import {
  imagePlacement,
  pdfPlacement,
  screenRect,
  type NormalizedRect,
} from "../utils/coordinates";

export type Overlay = NormalizedRect & {
  id: string;
  color: string;
  opacity?: number;
} & (
    | { kind: "text"; text: string; fontSize: number; handwritten?: boolean }
    | { kind: "erase"; manual?: boolean }
    | { kind: "image"; png: string; stamp: boolean; qr?: boolean }
  );

function pageBox(page: PDFPage) {
  return {
    ...page.getCropBox(),
    rotation: ((page.getRotation().angle % 360) + 360) % 360,
  };
}
export async function inspectPages(data: Uint8Array) {
  return (await PDFDocument.load(data)).getPages().map(pageBox);
}

// Sample just outside the patch. Channel medians reject isolated glyphs.
export function sampleBackground(
  r: NormalizedRect,
  width: number,
  height: number,
  rgba: Uint8Array,
) {
  if (rgba.length !== width * height * 4) throw Error("Invalid page snapshot");
  const b = screenRect(r, { width, height });
  const channels: number[][] = [[], [], []];
  function collect(x: number, y: number) {
    const px = Math.floor(x),
      py = Math.floor(y);
    if (px < 0 || py < 0 || px >= width || py >= height) return;
    const offset = (py * width + px) * 4;
    if (rgba[offset + 3] === 255)
      channels.forEach((c, i) => c.push(rgba[offset + i]));
  }
  for (let i = 0; i < 32; i++) {
    const u = (i + 0.5) / 32;
    for (const y of [b.top - 2, b.top + b.height + 2])
      collect(b.left + u * b.width, y);
    for (const x of [b.left - 2, b.left + b.width + 2])
      collect(x, b.top + u * b.height);
  }
  if (!channels[0].length)
    throw Error("No background visible outside the block");
  return (
    "#" +
    channels
      .map((c) =>
        c
          .sort((a, b) => a - b)
          [Math.floor(c.length / 2)].toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export async function flattenPdf(data: Uint8Array, edits: readonly Overlay[]) {
  const pdf = await PDFDocument.load(data);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const images = new Map<
    string,
    Awaited<ReturnType<PDFDocument["embedPng"]>>
  >();
  let script: typeof font | undefined;
  for (const edit of edits) {
    const page = pdf.getPage(edit.pageIndex);
    const box = pageBox(page);
    const { x, y, width, height } = pdfPlacement(edit, box);
    const [r, g, b] = [1, 3, 5].map(
      (i) => parseInt(edit.color.slice(i, i + 2), 16) / 255,
    );
    const common = { x, y, rotate: degrees(box.rotation), color: rgb(r, g, b) };
    if (edit.kind === "image") {
      const image = images.get(edit.png) ?? (await pdf.embedPng(edit.png));
      images.set(edit.png, image);
      const { rotation, ...bounds } = imagePlacement(edit, box, image);
      page.drawImage(image, {
        opacity: edit.opacity ?? 1,
        ...bounds,
        rotate: degrees(rotation),
      });
    } else if (edit.kind === "erase") {
      // Cosmetic cover only. Existing content streams remain recoverable.
      page.drawRectangle({ ...common, width, height });
    } else if (edit.text.trim()) {
      if (edit.handwritten && !script) {
        const { Asset } = await import("expo-asset");
        const { File } = await import("expo-file-system");
        const fontkit = await import("@pdf-lib/fontkit");
        pdf.registerFontkit(fontkit.default);
        const asset = await Asset.fromModule(
          require("../../assets/fonts/Allura.ttf"),
        ).downloadAsync();
        script = await pdf.embedFont(await new File(asset.localUri!).bytes());
      }
      const face = edit.handwritten && script ? script : font;
      const size = Math.min(
        edit.fontSize,
        height * 0.8,
        width / face.widthOfTextAtSize(edit.text, 1),
      );
      page.drawText(edit.text, { ...common, font: face, size });
    }
  }
  return pdf.save();
}

export const MAX_BATCH_PDFS = 20;
export async function sequentialBatch<T, R>(
  sources: readonly T[],
  processFile: (source: T, index: number) => Promise<R>,
  progress: (n: number) => void = () => {},
) {
  if (!sources.length || sources.length > MAX_BATCH_PDFS)
    throw Error("Choose 1–20 PDFs.");
  const results: R[] = [];
  for (let i = 0; i < sources.length; i++) {
    progress(i + 1);
    results.push(await processFile(sources[i], i));
  }
  return results;
}
export async function imagesToPdf(uris: string[]) {
  const pdf = await PDFDocument.create();
  for (const uri of uris) {
    const { File } = await import("expo-file-system");
    const { manipulateAsync, SaveFormat } =
      await import("expo-image-manipulator");
    const tmp = new File(
      (
        await manipulateAsync(uri, [], {
          format: SaveFormat.JPEG,
          compress: 0.95,
        })
      ).uri,
    );
    try {
      const image = await pdf.embedJpg(await tmp.bytes());
      const { width, height } = image.scaleToFit(842, 1191);
      pdf
        .addPage([width, height])
        .drawImage(image, { x: 0, y: 0, width, height });
    } finally {
      tmp.delete();
    }
  }
  return pdf.save();
}
