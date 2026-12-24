import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { library, type Document } from "./queries";
import { record } from "./editor";
import type { Database } from "./schema";
import { inspectPages } from "@/engines/pdfEngine";

export const local = (doc: Document) => new File(Paths.document, doc.file_uri);
export async function persist(
  db: Database,
  title: string,
  bytes: Uint8Array,
  source: Document["source_type"],
  action: string,
  pinned = false,
  pages?: number,
) {
  const id = randomUUID(),
    file = new File(Paths.document, id + ".pdf");
  const count = pages ?? (await inspectPages(bytes)).length;
  file.create();
  try {
    file.write(bytes);
    if (file.size !== bytes.length) throw Error("Incomplete PDF write");
    library(db).add(
      {
        id,
        title,
        file_uri: file.name,
        file_size_bytes: bytes.length,
        is_pinned: pinned ? 1 : 0,
        created_at: Date.now(),
      },
      action,
      count,
      source,
    );
    return library(db).get(id)!;
  } catch (e) {
    file.delete();
    throw e;
  }
}
export async function shareFiles(
  db: Database,
  docs: Document[],
  files = docs.map(local),
) {
  if (!files.length) throw Error("Select files to share.");
  let file = files[0];
  if (files.length > 1) {
    const { zip } = await import("react-native-zip-archive");
    const path = (f: File) =>
      decodeURIComponent(f.uri.replace(/^file:\/\//, ""));
    file = new File(Paths.cache, "Khatm-PDF-" + randomUUID() + ".zip");
    await zip(files.map(path), path(file));
  }
  await shareAsync(file.uri);
  for (const doc of docs) record(db, doc, "SHARE");
}
