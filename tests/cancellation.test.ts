import { compress, recognize } from "@/engines/raster";
import type { Database } from "@/db/schema";
import type { Document } from "@/db/queries";

const mockRender = jest.fn();
const mockDelete = jest.fn();
jest.mock("@/engines/nativePdf", () => ({
  nativePdf: () => ({ render: mockRender }),
}));
jest.mock("@/db/files", () => ({
  local: () => ({ uri: "sample.pdf", bytes: async () => new Uint8Array() }),
}));
jest.mock("@/engines/documentTools", () => ({
  ...jest.requireActual("@/engines/documentTools"),
  pageSizes: async () => [{ width: 100, height: 200 }],
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "test" }));
jest.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  File: class {
    exists = true;
    delete = mockDelete;
  },
}));

test("cancelling on the last OCR page cleans the raster and preserves the prior index", async () => {
  const controller = new AbortController();
  const db = { runSync: jest.fn(), execSync: jest.fn() } as unknown as Database;
  await expect(recognize(db, {} as Document, jest.fn(), async () => {
    controller.abort();
    return "Sample";
  }, controller.signal)).rejects.toThrow("Cancelled");
  expect(mockDelete).toHaveBeenCalledTimes(1);
  expect(db.runSync).not.toHaveBeenCalled();
  expect(db.execSync).not.toHaveBeenCalled();
});

test("cancelled compression does not start a page render", async () => {
  mockRender.mockClear();
  const controller = new AbortController();
  controller.abort();
  await expect(compress({} as Document, "Small", jest.fn(), controller.signal))
    .rejects.toThrow("Cancelled");
  expect(mockRender).not.toHaveBeenCalled();
});
