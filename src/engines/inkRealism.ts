export const density = { Crisp: 0.96, "Natural Press": 0.88, "Worn Ink": 0.8 };
export type Preset = keyof typeof density;
export const presets = Object.keys(density) as Preset[];
function generator(seed: string) {
  let state = 2166136261;
  for (const ch of seed) state = Math.imul(state ^ ch.charCodeAt(0), 16777619);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
export const tilt = (seed: string) => (generator(seed)() - 0.5) * 2.4;
export function press(rgba: Uint8Array, preset: Preset, seed: string) {
  const random = generator(seed);
  const wear =
    preset === "Crisp" ? 0 : preset === "Natural Press" ? 0.032 : 0.085;
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue;
    if (rgba[i] * 0.2126 + rgba[i + 1] * 0.7152 + rgba[i + 2] * 0.0722 > 225) {
      rgba[i + 3] = 0;
      continue;
    }
    rgba[i + 3] = Math.round(
      rgba[i + 3] * density[preset] * (random() < wear ? 0.18 : 1),
    );
    for (let k = 0; k < 3; k++)
      rgba[i + k] = Math.round(rgba[i + k] * 0.93 + (k === 2 ? 9 : 6));
  }
  return rgba;
}
export async function renderInk(
  bytes: Uint8Array,
  preset: Preset,
  seed: string,
) {
  const { Skia, AlphaType, ColorType, ImageFormat } =
    await import("@shopify/react-native-skia");
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(bytes));
  if (!image) throw Error("Select a readable PNG or JPEG.");
  try {
    const info = {
      width: image.width(),
      height: image.height(),
      alphaType: AlphaType.Unpremul,
      colorType: ColorType.RGBA_8888,
    };
    const pixels = image.readPixels(0, 0, info);
    if (!(pixels instanceof Uint8Array)) throw Error("Cannot read ink pixels.");
    const out = Skia.Image.MakeImage(
      info,
      Skia.Data.fromBytes(press(pixels, preset, seed)),
      info.width * 4,
    );
    if (!out) throw Error("Cannot render stamp.");
    try {
      return out.encodeToBase64(ImageFormat.PNG);
    } finally {
      out.dispose();
    }
  } finally {
    image.dispose();
  }
}
