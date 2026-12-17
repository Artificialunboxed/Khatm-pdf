import { checkImportSize } from "@/utils/importSize";
import { tr } from "@/theme/locale";
import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { useIncomingShare } from "expo-sharing";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { File } from "expo-file-system";
import { persist } from "@/db/files";
export function IncomingShare() {
  const { resolvedSharedPayloads: items, clearSharedPayloads: clear } =
    useIncomingShare();
  const db = useSQLiteContext(),
    processing = useRef(false);
  useEffect(() => {
    if (!items.length || processing.current) return;
    processing.current = true;
    async function importAll() {
      if (items.length > 20) throw Error("Share up to 20 PDFs.");
      let last;
      for (const item of items) {
        if (
          item.contentType !== "file" ||
          !item.contentUri ||
          !/^file:|^content:/.test(item.contentUri)
        )
          continue;
        const file = new File(item.contentUri);
        checkImportSize(file.size);
        const data = await file.bytes();
        if (String.fromCharCode(...data.slice(0, 5)) !== "%PDF-") continue;
        last = await persist(
          db,
          item.originalName || "Shared.pdf",
          data,
          "imported",
          "SHARE_IMPORT",
        );
      }
      if (!last) throw Error("Share a readable PDF.");
      if (items.length === 1)
        router.push({ pathname: "/editor/[id]", params: { id: last.id } });
      else router.navigate("/folder");
    }
    importAll()
      .catch(() =>
        Alert.alert(
          tr("Could not import all files"),
          tr(
            "Check Folder for any saved copies and choose up to 20 readable PDFs.",
          ),
        ),
      )
      .finally(() => {
        clear();
        processing.current = false;
      });
  }, [items, clear, db]);
  return null;
}
