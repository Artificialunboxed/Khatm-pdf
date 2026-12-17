import type { RefObject } from "react";
import type { View } from "react-native";

export async function captureName(view: RefObject<View | null>) {
  const { makeImageFromView, ImageFormat } =
    await import("@shopify/react-native-skia");
  const image = await makeImageFromView(view);
  if (!image) throw Error("No handwriting preview.");
  try {
    return image.encodeToBytes(ImageFormat.PNG);
  } finally {
    image.dispose();
  }
}
