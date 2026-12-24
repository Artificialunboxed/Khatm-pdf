import type { Database } from "./schema";
import type { Document } from "./queries";
import type { Overlay } from "@/engines/pdfEngine";
export function resume(db: Database, doc: Document) {
  const data = db.getFirstSync<{ draft: string }>(
    "SELECT draft FROM document_work WHERE id=? AND version=?",
    doc.id,
    doc.file_uri,
  )?.draft;
  if (!data) return [];
  try {
    return JSON.parse(data) as Overlay[];
  } catch {
    return [];
  }
}
export function checkpoint(db: Database, doc: Document, items: Overlay[]) {
  const result = db.runSync(
    `INSERT INTO document_work(id,version,draft,opened) SELECT id,file_uri,?,? FROM documents WHERE id=? AND file_uri=?
 ON CONFLICT(id) DO UPDATE SET draft=excluded.draft,version=excluded.version,opened=excluded.opened`,
    items.length ? JSON.stringify(items) : null,
    Date.now(),
    doc.id,
    doc.file_uri,
  );
  if (items.length && !Number(result.changes)) throw Error("Library changed");
}
