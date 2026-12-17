type Bind = string | number | null;
export interface Database {
  execSync(sql: string): void;
  runSync(sql: string, ...args: Bind[]): { changes: number | bigint };
  getFirstSync<T>(sql: string, ...args: Bind[]): T | null;
  getAllSync<T>(sql: string, ...args: Bind[]): T[];
}

export function migrate(db: Database) {
  db.execSync(
    "PRAGMA secure_delete = ON; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;",
  );
  const version = db.getFirstSync<{ user_version: number }>(
    "PRAGMA user_version",
  )!.user_version;
  if (version > 2) throw new Error("Unsupported library version");
  function tools() {
    db.execSync(`CREATE TABLE IF NOT EXISTS document_work(id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,version TEXT,draft TEXT,opened INTEGER,collection TEXT,expiry TEXT,notification TEXT);
 CREATE TRIGGER IF NOT EXISTS count_pdfs AFTER INSERT ON documents BEGIN
 INSERT INTO app_settings(key,value) VALUES('processedPDFs','1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1;
 END;
 CREATE TRIGGER IF NOT EXISTS expire_work AFTER UPDATE OF file_uri ON documents WHEN OLD.file_uri<>NEW.file_uri BEGIN UPDATE document_work SET draft=NULL,version=NEW.file_uri WHERE id=NEW.id; END;`);
  }
  if (version === 2) return tools();
  try {
    if (version === 0)
      db.execSync(`
      BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  file_uri TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 1,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_signed INTEGER NOT NULL DEFAULT 0,
  source_type TEXT NOT NULL DEFAULT 'imported', -- imported | converted | batch
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS stamp_assets (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL, -- signature | handwritten_name | company_stamp
  label TEXT NOT NULL,
  image_uri TEXT NOT NULL, -- transparent PNG path
  meta_json TEXT, -- font name, ink color, realism preset
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS vault_items (
  id TEXT PRIMARY KEY,
  original_title TEXT NOT NULL,
  encrypted_uri TEXT NOT NULL,
  nonce_b64 TEXT NOT NULL,
  sha256_digest TEXT NOT NULL, -- tamper detection hash
  page_count INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS edit_history (
  id TEXT PRIMARY KEY,
  document_id TEXT,
  document_title TEXT NOT NULL,
  action TEXT NOT NULL, -- IMPORT | SIGN | STAMP | BATCH_SIGN | TEXT_ADD | TEXT_REMOVE | CONVERT | VAULT_LOCK | SHARE
  details TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE workspace_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      PRAGMA user_version = 1;
      COMMIT;
    `);
    db.execSync(`
      BEGIN IMMEDIATE;
      CREATE TABLE ocr_pages(
        document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        page INTEGER NOT NULL, content TEXT NOT NULL,
        PRIMARY KEY(document_id,page)
      );
      CREATE TRIGGER invalidate_ocr AFTER UPDATE OF file_uri ON documents
      WHEN OLD.file_uri <> NEW.file_uri BEGIN
        DELETE FROM ocr_pages WHERE document_id=NEW.id;
      END;
      CREATE TABLE signature_requests(
        id TEXT PRIMARY KEY, document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
        recipient TEXT NOT NULL, title TEXT NOT NULL, created INTEGER NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('draft','pending','completed','cancelled')),
        returned_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
        updated INTEGER NOT NULL
      );
      PRAGMA user_version=2;
      COMMIT;
    `);
  } catch (error) {
    db.execSync("ROLLBACK");
    throw error;
  }
  tools();
}
