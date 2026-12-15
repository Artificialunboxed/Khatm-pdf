import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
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
) {
  const file = new File(Paths.cache, randomUUID() + ".png");
  try {
    await nativePdf().render(uri, index, file.uri, false);
    return await consume(file);
  } finally {
    if (file.exists) file.delete();
  }
}
export async function recognize(
  db: Database,
  doc: Document,
  progress: (page: number) => void,
) {
  const pages: string[] = [];
  const src = local(doc);
  const count = (await pageSizes(await src.bytes())).length;
  for (let i = 0; i < count; i++) {
    progress(i + 1);
    const text = await withPage(src.uri, i, (file) =>
      nativePdf().recognize(file.uri),
    );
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
) {
  const [edge, quality] = levels[level],
    src = local(doc);
  const sizes = await pageSizes(await src.bytes());
  return rasterCopy(sizes, async (i) => {
    progress(i + 1);
    return withPage(src.uri, i, async (f) => {
      const resize =
        sizes[i].width > sizes[i].height ? { width: edge } : { height: edge };
      const jpg = new File(
        (
          await manipulateAsync(f.uri, [{ resize }], {
            compress: quality,
            format: SaveFormat.JPEG,
          })
        ).uri,
      );
      try {
        return await jpg.bytes();
      } finally {
        jpg.delete();
      }
    });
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
