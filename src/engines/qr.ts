import qr from "qrcode-generator";
import { utf8ToBytes } from "@noble/hashes/utils";
export function qrPixels(text: string) {
  const bytes = utf8ToBytes(text.trim());
  if (!bytes.length || bytes.length > 512)
    throw Error("Enter up to 512 bytes of text.");
  const code = qr(0, "M");
  code.addData(String.fromCharCode(...bytes), "Byte");
  code.make();
  const n = code.getModuleCount(),
    size = (n + 8) * 8;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (code.isDark(y, x)) {
        for (let row = 0; row < 8; row++)
          for (let col = 0; col < 8; col++) {
            const offset = (((y + 4) * 8 + row) * size + (x + 4) * 8 + col) * 4;
            pixels.fill(0, offset, offset + 3);
          }
      }
  return { size, pixels };
}
export async function qrPng(text: string) {
  const { size, pixels } = qrPixels(text);
  const { Skia, AlphaType, ColorType, ImageFormat } =
    await import("@shopify/react-native-skia");
  const image = Skia.Image.MakeImage(
    {
      width: size,
      height: size,
      alphaType: AlphaType.Unpremul,
      colorType: ColorType.RGBA_8888,
    },
    Skia.Data.fromBytes(pixels),
    size * 4,
  );
  if (!image) throw Error("Could not generate QR code.");
  try {
    return image.encodeToBase64(ImageFormat.PNG);
  } finally {
    image.dispose();
  }
}
