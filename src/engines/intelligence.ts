import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  TextRenderingMode,
  pushGraphicsState,
  popGraphicsState,
  setTextRenderingMode,
} from "pdf-lib";
import { pdfPlacement, type NormalizedRect } from "@/utils/coordinates";
import { inspectPages } from "./pdfEngine";
export type Line = NormalizedRect & { text: string };
export const sensitive =
  /(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\d[ -]?){9,19}\b|\b(?:ssn|passport|account no|tax id|iban)\b)/i;
export function box(line: Line, pad = 0.004): NormalizedRect {
  const xRatio = Math.max(0, line.xRatio - pad),
    yRatio = Math.max(0, line.yRatio - pad);
  return {
    pageIndex: line.pageIndex,
    xRatio,
    yRatio,
    wRatio: Math.min(1 - xRatio, line.wRatio + 2 * pad),
    hRatio: Math.min(1 - yRatio, line.hRatio + 2 * pad),
  };
}
export function placement(
  lines: Line[],
  index: number,
  side: "Auto" | "Left" | "Right",
  width = 0.31,
) {
  const line =
    side === "Auto"
      ? lines.find((l) =>
          /signature|sign here|signed by|authorized sign|توقيع|हस्ताक्षर|firma\b/i.test(
            l.text,
          ),
        )
      : undefined;
  return {
    pageIndex: index,
    xRatio: line
      ? Math.min(1 - width, Math.max(0, line.xRatio))
      : side === "Left"
        ? 0.07
        : 0.93 - width,
    yRatio: line ? Math.max(0.01, Math.min(0.8, line.yRatio - 0.104)) : 0.76,
    wRatio: width,
    hRatio: 0.1,
  };
}
export function comparePages(first: string[], second: string[]) {
  const changes: { page: number; removed: string[]; added: string[] }[] = [];
  const rows = (text = "") =>
    text
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  function difference(a: string[], b: string[]) {
    const counts = new Map<string, number>();
    for (const x of b) counts.set(x, (counts.get(x) || 0) + 1);
    return a.filter((x) => {
      const n = counts.get(x) || 0;
      if (!n) return true;
      counts.set(x, n - 1);
      return false;
    });
  }
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    const a = rows(first[i]),
      b = rows(second[i]);
    const removed = difference(a, b),
      added = difference(b, a);
    if (
      removed.length ||
      added.length ||
      first[i] === undefined ||
      second[i] === undefined
    )
      changes.push({ page: i + 1, removed, added });
  }
  return changes;
}
export function insights(pages: string[], query = "") {
  const lines = pages
    .flatMap((text, i) =>
      text.split(/\n/).map((t) => ({ page: i + 1, text: t.trim() })),
    )
    .filter((l) => l.text);
  const words =
    query
      .toLowerCase()
      .match(/[\p{L}\p{N}]{3,}/gu)
      ?.filter(
        (w) =>
          ![
            "the",
            "what",
            "how",
            "when",
            "which",
            "who",
            "does",
            "this",
            "are",
            "for",
          ].includes(w),
      ) ?? [];
  const hits = lines
    .map((l) => ({
      ...l,
      score: words.reduce(
        (n, w) => n + Number(l.text.toLowerCase().includes(w)),
        0,
      ),
    }))
    .filter((l) => l.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
  const facts = lines
    .filter((l) =>
      /\b(?:tax|gst|vat|subtotal|total|amount|balance|invoice|due|expiry|expires|termination|liability|penalty|renewal|payment|vendor|date)\b|\d{1,4}[./-]\d{1,2}[./-]\d{1,4}/i.test(
        l.text,
      ),
    )
    .slice(0, 40);
  const title = [
    lines[0]?.text,
    facts.find((l) => /invoice|contract|agreement/i.test(l.text))?.text,
  ].filter(Boolean);
  return {
    summary: [...new Set([...lines.slice(0, 2), ...facts])].slice(0, 6),
    facts,
    hits,
    title: [...new Set(title)]
      .join(" · ")
      .replace(/[\\/:*?"<>|]/g, " ")
      .trim()
      .slice(0, 85),
  };
}
export async function searchable(bytes: Uint8Array, lines: Line[]) {
  const pdf = await PDFDocument.load(bytes),
    font = await pdf.embedFont(StandardFonts.Helvetica),
    pages = await inspectPages(bytes);
  let count = 0;
  const allowed = new Set(font.getCharacterSet());
  for (const line of lines) {
    const text = [...line.text]
      .filter((c) => allowed.has(c.codePointAt(0)!))
      .join("")
      .trim();
    if (!text) continue;
    const page = pdf.getPage(line.pageIndex),
      size = pages[line.pageIndex],
      b = pdfPlacement(box(line, 0), size);
    if (!(b.height > 0 && b.width > 0)) continue;
    page.pushOperators(
      pushGraphicsState(),
      setTextRenderingMode(TextRenderingMode.Invisible),
    );
    page.drawText(text, {
      font,
      x: b.x,
      y: b.y,
      size: Math.min(b.height, b.width / font.widthOfTextAtSize(text, 1)),
      rotate: degrees(size.rotation),
    });
    page.pushOperators(popGraphicsState());
    count++;
  }
  if (!count) throw Error("No Latin text was detected for this layer.");
  return pdf.save();
}
export async function watermark(bytes: Uint8Array, text: string) {
  if (!text.trim()) throw Error("Enter a watermark.");
  const pdf = await PDFDocument.load(bytes),
    font = await pdf.embedFont(StandardFonts.HelveticaBold),
    boxes = await inspectPages(bytes);
  for (const [i, page] of pdf.getPages().entries()) {
    const b = pdfPlacement(
      { pageIndex: i, xRatio: 0.1, yRatio: 0.39, wRatio: 0.8, hRatio: 0.12 },
      boxes[i],
    );
    const size = Math.min(b.height, b.width / font.widthOfTextAtSize(text, 1));
    page.drawText(text, {
      x: b.x,
      y: b.y,
      font,
      size,
      rotate: degrees(boxes[i].rotation),
      color: rgb(0.12, 0.25, 0.68),
      opacity: 0.23,
    });
  }
  return pdf.save();
}
