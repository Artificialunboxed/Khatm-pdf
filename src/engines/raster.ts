import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";

import { nativePdf } from "./nativePdf";
import { blackout, pageSizes, rasterCopy, saveIndex } from "./documentTools";
import { local } from "@/db/files";
import type { Document } from "@/db/queries";
import type { Database } from "@/db/schema";
import type { NormalizedRect, Size } from "@/utils/coordinates";
import { record } from "@/db/editor";

export async function withPage<T>(
  uri: string,
  index: number,
  consume: (file: File) => Promise<T>,
  edge = 3000,
  quality = 0,
) {
  const file = new File(
    Paths.cache,
    "Khatm-page-" + randomUUID() + (quality ? ".jpg" : ".png"),
  );
  try {
    await nativePdf().render(
      uri,
      index,
      file.uri,
      !!quality,
      edge,
      quality || 96,
    );
    return await consume(file);
  } finally {
    if (file.exists) file.delete();
  }
}
export async function recognize(
  db: Database,
  doc: Document,
  progress: (page: number) => void,
  read: (file: File) => Promise<string> = (file) =>
    nativePdf().recognize(file.uri),
  signal?: AbortSignal,
) {
  const pages: string[] = [];
  const src = local(doc);
  const count = (await pageSizes(await src.bytes())).length;
  for (let i = 0; i < count; i++) {
    progress(i + 1);
    if (signal?.aborted) throw Error("Cancelled");
    const text = await withPage(src.uri, i, read, 2200);
    if (signal?.aborted) throw Error("Cancelled");
    pages.push(text.trim());
  }
  if (!pages.some(Boolean))
    throw Error("No text recognized. Try a sharper scan with better lighting.");
  saveIndex(db, doc.id, doc.file_uri, pages);
  record(db, doc, "OCR");
  return pages;
}

export const levels = {
  Small: [1250, 0.58],
  Balanced: [1800, 0.76],
  Fine: [2400, 0.89],
} as const;
export async function compress(
  doc: Document,
  level: keyof typeof levels,
  progress: (page: number) => void,
  signal?: AbortSignal,
) {
  const [edge, quality] = levels[level],
    src = local(doc);
  const sizes = await pageSizes(await src.bytes());
  return rasterCopy(sizes, async (i) => {
    progress(i + 1);
    if (signal?.aborted) throw Error("Cancelled");
    return withPage(
      src.uri,
      i,
      (f) => f.bytes(),
      edge,
      Math.round(quality * 100),
    );
  });
}

export async function redact(
  uri: string,
  sizes: Size[],
  areas: NormalizedRect[],
  progress: (page: number) => void,
) {
  if (
    !areas.length ||
    areas.some((a) => !Number.isInteger(a.pageIndex) || !sizes[a.pageIndex])
  )
    throw Error("Mark at least one area.");
  const { Skia, AlphaType, ColorType, ImageFormat } =
    await import("@shopify/react-native-skia");
  return rasterCopy(
    sizes,
    async (i) => {
      progress(i + 1);
      return withPage(uri, i, async (f) => {
        const image = Skia.Image.MakeImageFromEncoded(
          Skia.Data.fromBytes(await f.bytes()),
        );
        if (!image) throw Error("Could not render page.");
        try {
          const info = {
            width: image.width(),
            height: image.height(),
            colorType: ColorType.RGBA_8888,
            alphaType: AlphaType.Unpremul,
          };
          const pixels = image.readPixels(0, 0, info);
          if (!(pixels instanceof Uint8Array))
            throw Error("Unable to redact pixels.");
          const clean = Skia.Image.MakeImage(
            info,
            Skia.Data.fromBytes(
              blackout(
                pixels,
                info,
                areas.filter((a) => a.pageIndex === i),
              ),
            ),
            info.width * 4,
          );
          if (!clean) throw Error("Could not create redacted page.");
          try {
            return clean.encodeToBytes(ImageFormat.PNG);
          } finally {
            clean.dispose();
          }
        } finally {
          image.dispose();
        }
      });
    },
    true,
  );
}
