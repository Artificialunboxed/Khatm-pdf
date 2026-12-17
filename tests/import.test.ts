import { importPdf } from "@/db/importPdf";

jest.mock("@/engines/pdfEngine", () => ({
  inspectPages: async () => [{}, {}],
}));
const mockPick = jest.fn();
const mockCopy = jest.fn();
const mockDelete = jest.fn();
const mockClose = jest.fn();
let mockSize = 100;
let mockHeader = "%PDF-";
jest.mock("expo-crypto", () => ({ randomUUID: () => "uuid" }));
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: () => mockPick(),
}));
jest.mock("expo-file-system", () => ({
  Paths: { document: "files", cache: { uri: "cache/" } },
  File: class {
    size = mockSize;
    bytes = async () => new Uint8Array(100);
    exists = true;
    uri: string;
    filename?: string;
    constructor(uri: string, filename?: string) {
      this.uri = uri;
      this.filename = filename;
    }
    open() {
      return {
        close: mockClose,
        readBytes: () => Array.from(mockHeader, (ch) => ch.charCodeAt(0)),
      };
    }
    copy = mockCopy;
    delete() {
      mockDelete(this.uri);
    }
  },
}));
const db = {
  execSync: jest.fn(),
  runSync: jest.fn(),
  getAllSync: jest.fn(),
  getFirstSync: jest.fn(),
};
beforeEach(() => {
  jest.clearAllMocks();
  mockSize = 100;
  mockHeader = "%PDF-";
  mockPick.mockResolvedValue({
    canceled: false,
    assets: [{ uri: "cache/source.pdf", name: "contract.pdf" }],
  });
});
test("copies to durable storage and pins a Quick Edit import", async () => {
  await expect(importPdf(db, true)).resolves.toBe(true);
  expect(mockCopy).toHaveBeenCalledWith(
    expect.objectContaining({ uri: "files", filename: "uuid.pdf" }),
  );
  expect(db.runSync).toHaveBeenCalledWith(
    expect.stringContaining("INSERT INTO documents"),
    "uuid",
    "contract.pdf",
    "uuid.pdf",
    100,
    expect.any(Number),
    expect.any(Number),
    1,
  );
  expect(mockDelete.mock.calls).toEqual([["cache/source.pdf"]]);
});
test("oversized PDF is refused before copying or indexing", async () => {
  mockSize = 100 * 1024 * 1024 + 1;
  await expect(importPdf(db, false)).rejects.toThrow(/100 MiB/);
  expect(mockCopy).not.toHaveBeenCalled();
  expect(db.runSync).not.toHaveBeenCalled();
});
test("cancellation leaves the library untouched", async () => {
  mockPick.mockResolvedValue({ canceled: true });
  expect(await importPdf(db, false)).toBe(false);
  expect(mockCopy).not.toHaveBeenCalled();
  expect(db.runSync).not.toHaveBeenCalled();
});
test("invalid header closes the file before rejecting", async () => {
  mockHeader = "other";
  await expect(importPdf(db, false)).rejects.toThrow("Invalid PDF");
  expect(mockClose).toHaveBeenCalled();
  expect(mockCopy).not.toHaveBeenCalled();
});
test("failed metadata insertion removes the copy", async () => {
  db.runSync.mockImplementationOnce(() => {
    throw Error("full");
  });
  await expect(importPdf(db, false)).rejects.toThrow("full");
  expect(mockDelete).toHaveBeenCalledWith("files");
});
