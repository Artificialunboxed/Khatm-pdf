import { nativePdf } from "./nativePdf";
import { withPage } from "./raster";
import { local } from "@/db/files";
import type { Document } from "@/db/queries";
export async function detect(doc: Document, index: number) {
  const rows = await withPage(
    local(doc).uri,
    index,
    (f) => nativePdf().lines(f.uri),
    2000,
  );
  return rows.map((line) => ({ ...line, pageIndex: index }));
}
export async function readLayout(doc: Document, progress: (n: number) => void) {
  const lines = [];
  for (let i = 0; i < doc.page_count; i++) {
    progress(i + 1);
    lines.push(...(await detect(doc, i)));
  }
  if (!lines.length) throw Error("No printed text detected.");
  return lines;
}
