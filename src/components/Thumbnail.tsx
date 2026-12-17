import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { FileText } from "lucide-react-native";
import type { Document } from "@/db/queries";
import { nativePdf } from "@/engines/nativePdf";
import { useColors } from "@/theme/tokens";
let queue = Promise.resolve();
export function Thumbnail({
  doc,
  index = 0,
  width = 48,
}: {
  doc: Document;
  index?: number;
  width?: number;
}) {
  const c = useColors();
  const image = usePagePreview(doc.file_uri, index, 512);
  return (
    <View
      style={{
        width,
        height: width * 1.28,
        borderColor: c.border,
        borderWidth: 1,
        backgroundColor: "#fff",
        borderRadius: 5,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {image ? (
        <Image
          source={{ uri: image }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="contain"
        />
      ) : (
        <FileText size={20} color="#1E40AF" />
      )}
    </View>
  );
}

export function usePagePreview(
  path: string | undefined,
  index: number,
  resolution: number,
) {
  const [image, show] = useState("");
  const [source, identify] = useState("");
  const key = path + ":" + index;
  useEffect(() => {
    let live = true;
    if (!path) return;
    const target = new File(Paths.cache, "Khatm-page-" + randomUUID() + ".jpg");
    queue = queue
      .then(async () => {
        if (!live) return;
        try {
          await nativePdf().render(
            new File(Paths.document, path).uri,
            index,
            target.uri,
            true,
            resolution,
            76,
          );
          if (live) {
            show(target.uri);
            identify(key);
          }
        } finally {
          if (!live && target.exists) target.delete();
        }
      })
      .catch(() => {});
    return () => {
      live = false;
      try {
        if (target.exists) target.delete();
      } catch {
        /* OS cache cleanup */
      }
    };
  }, [index, path, key, resolution]);
  return source === key ? image : "";
}
