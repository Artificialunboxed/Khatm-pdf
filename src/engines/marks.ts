import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import type { Stamp } from "@/db/queries";
import { renderInk, tilt, type Preset } from "./inkRealism";
import type { Overlay } from "./pdfEngine";

export async function mark(
  asset: Stamp,
  seed: string,
  pageIndex: number,
  preset?: Preset,
): Promise<Overlay> {
  const input = new File(Paths.document, asset.image_uri);
  const png = await renderInk(
    await input.bytes(),
    preset ?? JSON.parse(asset.meta_json).preset,
    seed,
  );
  return {
    id: randomUUID(),
    pageIndex,
    kind: "image",
    stamp: asset.type === "company_stamp",
    color: "#000000",
    png,
    xRatio: 0.35,
    yRatio: 0.44,
    wRatio: 0.3,
    hRatio: 0.12,
    rotationDeg: tilt(seed),
  };
}
