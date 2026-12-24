import { checkpoint, resume } from "@/db/work";
import { saveIndex } from "@/engines/documentTools";
import { record } from "@/db/editor";
import { randomUUID } from "expo-crypto";
import { records, library } from "@/db/queries";
import { migrate, type Database } from "@/db/schema";
jest.mock("expo-crypto", () => ({ randomUUID: jest.fn() }));
jest.mock("expo-file-system", () => ({}));
const { DatabaseSync } = process.getBuiltinModule(
  "node:sqlite",
) as typeof import("node:sqlite");

const sqlite = new DatabaseSync(":memory:");
const db: Database = {
  execSync: (sql: string) => sqlite.exec(sql),
  runSync: (sql: string, ...args) => sqlite.prepare(sql).run(...args),
  getFirstSync: <T>(sql: string, ...args: (number | string | null)[]) =>
    (sqlite.prepare(sql).get(...args) ?? null) as T | null,
  getAllSync: <T>(sql: string, ...args: (number | string | null)[]) =>
    sqlite.prepare(sql).all(...args) as T[],
};
const docs = library(db);
const pdf = {
  id: "a",
  title: "O'Brien.pdf",
  file_uri: "a.pdf",
  created_at: 1,
  is_pinned: 0,
  file_size_bytes: 42,
} as const;
beforeAll(() => migrate(db));
afterAll(() => sqlite.close());

test("create, read, pin, unpin and delete a PDF across initialization", () => {
  docs.add(pdf);
  migrate(db);
  expect(docs.get("a")).toMatchObject(pdf);
  expect(docs.list(true)).toEqual([]);
  expect(docs.pin("a", true)).toBe(1);
  expect(docs.list(true)).toEqual([
    expect.objectContaining({ id: "a", is_pinned: 1 }),
  ]);
  docs.pin("a", false);
  expect(docs.list(true)).toEqual([]);
  expect(docs.list()).toHaveLength(1);
  expect(docs.remove("a")).toBe(1);
  expect(docs.get("a")).toBeNull();
  expect(db.getFirstSync("SELECT action FROM edit_history")).toEqual({
    action: "IMPORT",
  });
});
test("duplicate imports roll back if the history entry already exists", () => {
  docs.add({ ...pdf, id: "b" });
  docs.remove("b");
  expect(() => docs.add({ ...pdf, id: "b" })).toThrow();
  expect(docs.get("b")).toBeNull();
});

test("edit and share history retain the document identity without storing typed text", () => {
  docs.add({ ...pdf, id: "c" });
  const doc = docs.get("c")!;
  jest
    .mocked(randomUUID)
    .mockReturnValueOnce("edit-1")
    .mockReturnValueOnce("share-1");
  record(db, doc, "TEXT_ADD", {
    kind: "text",
    id: "block",
    pageIndex: 1,
    xRatio: 0,
    yRatio: 0,
    wRatio: 0.2,
    hRatio: 0.1,
    fontSize: 14,
    text: "private text",
    color: "#000000",
  });
  record(db, doc, "SHARE");
  expect(
    db.getAllSync(
      "SELECT action,details FROM edit_history WHERE document_id=? ORDER BY rowid",
      "c",
    ),
  ).toEqual([
    { action: "IMPORT", details: null },
    {
      action: "TEXT_ADD",
      details: JSON.stringify({ page: 2, block: "block" }),
    },
    { action: "SHARE", details: null },
  ]);
});

test("edit history updates and deletes only the requested event", () => {
  const log = records(db);
  docs.add({ ...pdf, id: "history" });
  const event = log.history().find((e) => e.document_id === "history")!;
  log.details(event.id, "PDF imported");
  expect(log.history().find((e) => e.id === event.id)?.details).toBe(
    "PDF imported",
  );
  log.removeEvent(event.id);
  expect(log.history().some((e) => e.id === event.id)).toBe(false);
  expect(docs.get("history")).toBeTruthy();
});

test("saved ink and settings survive migration and can be removed", () => {
  const log = records(db);
  const ink = {
    id: "stamp",
    type: "company_stamp" as const,
    label: "Studio",
    image_uri: "stamp.png",
    meta_json: "{}",
    created_at: 12,
  };
  log.addAsset(ink);
  log.set("wipe", "off");
  migrate(db);
  expect(log.assets()).toEqual([ink]);
  expect(log.setting("wipe")).toBe("off");
  log.removeAsset(ink.id);
  expect(log.assets()).toEqual([]);
});

test("renaming keeps the same PDF and pin and normalizes the extension", () => {
  docs.add({ ...pdf, id: "rename", is_pinned: 1 });
  docs.rename("rename", "  Agreement.PDF ");
  expect(docs.get("rename")).toMatchObject({
    title: "Agreement.pdf",
    file_uri: pdf.file_uri,
    is_pinned: 1,
  });
  expect(() => docs.rename("rename", "  .pdf ")).toThrow();
  expect(() => docs.rename("rename", "a/b")).toThrow();
});
test("OCR follows one document version and requests survive deletion without dangling pointers", () => {
  const id = "scan";
  docs.add({ ...pdf, id });
  saveIndex(db, id, pdf.file_uri, ["one", "two"]);
  const pages = () =>
    db.getAllSync(
      "SELECT content FROM ocr_pages WHERE document_id=? ORDER BY page",
      id,
    );
  expect(pages()).toEqual([{ content: "one" }, { content: "two" }]);
  db.runSync("UPDATE documents SET file_uri=? WHERE id=?", "edit.pdf", id);
  expect(pages()).toEqual([]);
  expect(() => saveIndex(db, id, pdf.file_uri, ["obsolete"])).toThrow();
  saveIndex(db, id, "edit.pdf", ["updated"]);
  db.runSync(
    "INSERT INTO signature_requests VALUES('r',?,'a@example.com','Test',1,'pending',NULL,1)",
    id,
  );
  db.runSync(
    "UPDATE signature_requests SET status='completed',returned_id=? WHERE id='r'",
    id,
  );
  docs.remove(id);
  expect(pages()).toEqual([]);
  expect(
    db.getFirstSync(
      "SELECT status,document_id,returned_id FROM signature_requests",
    ),
  ).toEqual({ status: "completed", document_id: null, returned_id: null });
});
test("draft restored only for same document version and removed on deletion", () => {
  docs.add({ ...pdf, id: "draft" });
  const d = docs.get("draft")!;
  checkpoint(db, d, [
    {
      kind: "text",
      id: "txt",
      color: "#333333",
      text: "Sample",
      fontSize: 12,
      pageIndex: 0,
      xRatio: 0,
      yRatio: 0,
      wRatio: 0.3,
      hRatio: 0.15,
    },
  ]);
  const original = resume(db, d);
  expect(original).toHaveLength(1);
  db.runSync("UPDATE documents SET file_uri='new.pdf' WHERE id='draft'");
  expect(resume(db, d)).toEqual([]);
  expect(() => checkpoint(db, d, original)).toThrow("Library changed");
  docs.remove("draft");
  expect(
    db.getFirstSync("SELECT id FROM document_work WHERE id='draft'"),
  ).toBeNull();
});
test("promotion count persists after deletion and excludes rolled-back inserts", () => {
  const prefs = records(db);
  const before = Number(prefs.setting("processedPDFs") || 0);
  const added = { ...pdf, id: "counter" };
  docs.add(added);
  docs.remove(added.id);
  expect(() => docs.add(added)).toThrow();
  migrate(db);
  expect(Number(prefs.setting("processedPDFs"))).toBe(before + 1);
});
