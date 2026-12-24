import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import type { Document } from "./queries";
import type { Database } from "./schema";
import { flattenPdf, type Overlay } from "@/engines/pdfEngine";

export function record(
  db: Database,
  doc: Document,
  action: string,
  item?: Overlay,
) {
  db.runSync(
    "INSERT INTO edit_history(id,document_id,document_title,action,details,created_at) VALUES(?,?,?,?,?,?)",
    randomUUID(),
    doc.id,
    doc.title,
    action,
    item ? JSON.stringify({ page: item.pageIndex + 1, block: item.id }) : null,
    Date.now(),
  );
}

export async function saveEdits(db: Database, doc: Document, items: Overlay[]) {
  const original = new File(Paths.document, doc.file_uri);
  const bytes = await flattenPdf(await original.bytes(), items);
  const filename = randomUUID() + ".pdf";
  const output = new File(Paths.document, filename);
  const signed =
    doc.is_signed || items.some((i) => i.kind === "image" && !i.qr)
      ? (1 as const)
      : (0 as const);
  const updated = {
    ...doc,
    is_signed: signed,
    file_uri: filename,
    file_size_bytes: bytes.length,
    updated_at: Date.now(),
  };
  try {
    output.create();
    output.write(bytes);
    if (output.size !== bytes.length) throw Error("Incomplete PDF write");
    db.execSync("BEGIN IMMEDIATE");
    try {
      const result = db.runSync(
        "UPDATE documents SET is_signed=?,file_uri=?,file_size_bytes=?,updated_at=? WHERE id=? AND file_uri=?",
        signed,
        filename,
        bytes.length,
        updated.updated_at,
        doc.id,
        doc.file_uri,
      );
      if (!Number(result.changes)) throw Error("Library changed");
      record(db, doc, "SAVE");
      db.execSync("COMMIT");
    } catch (error) {
      db.execSync("ROLLBACK");
      throw error;
    }
  } catch (error) {
    if (output.exists) output.delete();
    throw error;
  }
  try {
    original.delete();
  } catch {
    /* The committed document is already usable. */
  }
  return updated;
}
