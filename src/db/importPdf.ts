import { checkImportSize } from "@/utils/importSize";
import { randomUUID } from "expo-crypto";
import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import type { Database } from "./schema";
import { inspectPages } from "@/engines/pdfEngine";
import { library } from "./queries";

export async function importWithId(db: Database, pin: boolean) {
  const result = await getDocumentAsync({
    type: "application/pdf",
    copyToCacheDirectory: true,
  });
  if (result.canceled) return false;
  const { uri, name } = result.assets[0];
  const id = randomUUID();
  const filename = id + ".pdf";
  const source = new File(uri);
  const target = new File(Paths.document, filename);
  try {
    checkImportSize(source.size);
    const handle = source.open();
    try {
      if (String.fromCharCode(...handle.readBytes(5)) !== "%PDF-")
        throw new Error("Invalid PDF");
    } finally {
      handle.close();
    }
    source.copy(target);
    const count = (await inspectPages(await target.bytes())).length;
    library(db).add(
      {
        id,
        title: name,
        file_uri: filename,
        file_size_bytes: target.size,
        created_at: Date.now(),
        is_pinned: pin ? 1 : 0,
      },
      "IMPORT",
      count,
    );
    return id;
  } catch (error) {
    if (target.exists) target.delete();
    throw error;
  } finally {
    if (uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/")) {
      try {
        source.delete();
      } catch {
        /* The OS can clear the picker cache later. */
      }
    }
  }
}
export async function importPdf(db: Database, pin: boolean) {
  return Boolean(await importWithId(db, pin));
}
