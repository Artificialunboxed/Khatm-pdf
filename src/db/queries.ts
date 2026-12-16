import type { Database } from "./schema";

export type Document = {
  id: string;
  title: string;
  file_uri: string;
  file_size_bytes: number;
  page_count: number;
  created_at: number;
  updated_at: number;
  is_pinned: 0 | 1;
  is_signed: 0 | 1;
  source_type: "imported" | "converted" | "batch" | "template_copy";
};
type NewDocument = Pick<
  Document,
  "id" | "title" | "file_uri" | "file_size_bytes" | "created_at" | "is_pinned"
>;

export function library(db: Database) {
  return {
    add(
      doc: NewDocument,
      action = "IMPORT",
      pages = 1,
      source: Document["source_type"] = "imported",
    ) {
      db.execSync("BEGIN IMMEDIATE");
      try {
        db.runSync(
          "INSERT INTO documents(id,title,file_uri,file_size_bytes,created_at,updated_at,is_pinned) VALUES(?,?,?,?,?,?,?)",
          doc.id,
          doc.title,
          doc.file_uri,
          doc.file_size_bytes,
          doc.created_at,
          doc.created_at,
          doc.is_pinned,
        );
        db.runSync(
          "INSERT INTO edit_history(id,document_id,document_title,action,created_at) VALUES(?,?,?,?,?)",
          "import:" + doc.id,
          doc.id,
          doc.title,
          action,
          doc.created_at,
        );
        db.runSync(
          "UPDATE documents SET page_count=?,source_type=?,is_signed=? WHERE id=?",
          pages,
          source,
          Number(source === "batch"),
          doc.id,
        );
        db.execSync("COMMIT");
      } catch (error) {
        db.execSync("ROLLBACK");
        throw error;
      }
    },
    list(onlyPinned = false) {
      return db.getAllSync<Document>(
        "SELECT * FROM documents WHERE ? = 0 OR is_pinned = 1 ORDER BY updated_at DESC,id",
        Number(onlyPinned),
      );
    },
    get(id: string) {
      return db.getFirstSync<Document>(
        "SELECT * FROM documents WHERE id = ?",
        id,
      );
    },
    pin(id: string, pinned: boolean) {
      return db.runSync(
        "UPDATE documents SET is_pinned = ? WHERE id = ?",
        Number(pinned),
        id,
      ).changes;
    },
    rename(id: string, value: string) {
      const name = value
        .trim()
        .replace(/\.pdf$/i, "")
        .trim();
      if (!name || /[\\/]/.test(name))
        throw Error("Enter a file name without slashes.");
      return db.runSync(
        "UPDATE documents SET title=?,updated_at=? WHERE id=?",
        name + ".pdf",
        Date.now(),
        id,
      ).changes;
    },
    remove(id: string) {
      const token = db.getFirstSync<{ notification: string | null }>(
        "SELECT notification FROM document_work WHERE id=?",
        id,
      )?.notification;
      const count = db.runSync(
        "DELETE FROM documents WHERE id = ?",
        id,
      ).changes;
      if (token && count)
        void import("expo-notifications")
          .then((n) => n.cancelScheduledNotificationAsync(token))
          .catch(() => {});
      return count;
    },
  };
}

export type Stamp = {
  id: string;
  label: string;
  type: "signature" | "handwritten_name" | "company_stamp";
  image_uri: string;
  meta_json: string;
  created_at: number;
};
export type VaultItem = {
  id: string;
  original_title: string;
  encrypted_uri: string;
  nonce_b64: string;
  sha256_digest: string;
  page_count: number;
  created_at: number;
};
export type History = {
  id: string;
  document_id: string | null;
  document_title: string;
  action: string;
  details: string | null;
  created_at: number;
};
export function records(db: Database) {
  return {
    assets: () =>
      db.getAllSync<Stamp>(
        "SELECT * FROM stamp_assets ORDER BY created_at DESC",
      ),
    addAsset: (a: Stamp) =>
      db.runSync(
        "INSERT INTO stamp_assets VALUES(?,?,?,?,?,?)",
        a.id,
        a.type,
        a.label,
        a.image_uri,
        a.meta_json,
        a.created_at,
      ),
    removeAsset: (id: string) =>
      db.runSync("DELETE FROM stamp_assets WHERE id=?", id),
    vault: () =>
      db.getAllSync<VaultItem>(
        "SELECT * FROM vault_items ORDER BY created_at DESC",
      ),
    lock: (v: VaultItem) =>
      db.runSync(
        "INSERT INTO vault_items VALUES(?,?,?,?,?,?,?)",
        v.id,
        v.original_title,
        v.encrypted_uri,
        v.nonce_b64,
        v.sha256_digest,
        v.page_count,
        v.created_at,
      ),
    unlock: (id: string) =>
      db.runSync("DELETE FROM vault_items WHERE id=?", id),
    history: () =>
      db.getAllSync<History>(
        "SELECT * FROM edit_history ORDER BY created_at DESC,rowid DESC",
      ),
    details: (id: string, text: string) =>
      db.runSync("UPDATE edit_history SET details=? WHERE id=?", text, id),
    removeEvent: (id: string) =>
      db.runSync("DELETE FROM edit_history WHERE id=?", id),
    setting: (key: string) =>
      db.getFirstSync<{ value: string }>(
        "SELECT value FROM app_settings WHERE key=?",
        key,
      )?.value,
    set: (key: string, value: string) =>
      db.runSync("INSERT OR REPLACE INTO app_settings VALUES(?,?)", key, value),
  };
}
