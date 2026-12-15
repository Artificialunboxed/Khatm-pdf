import { fromByteArray } from "base64-js";
import {
  decrypt,
  encrypt,
  IntegrityError,
  wipeVaultImmediately,
  restore,
  unlock,
} from "@/engines/vaultCrypto";
import type { Database } from "@/db/schema";
import * as secure from "expo-secure-store";

const mockRemove = jest.fn();
const mockRead = jest.fn();
jest.mock("expo-file-system", () => ({
  Paths: { document: "docs" },
  Directory: class {
    exists = true;
    delete = mockRemove;
  },
  File: class {
    bytesSync = mockRead;
  },
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "event" }));
jest.mock("@/engines/credentials", () => ({ verifier: async () => "bad" }));
const key = Uint8Array.from({ length: 32 }, (_, i) => i);
const nonce = Uint8Array.from({ length: 12 }, (_, i) => i);
const bytes = Uint8Array.of(37, 80, 68, 70, 45);
const db: Database = {
  execSync: jest.fn(),
  runSync: jest.fn(),
  getFirstSync: jest.fn(),
  getAllSync: jest.fn(),
};
const item = {
  id: "1",
  original_title: "a",
  page_count: 1,
  created_at: 1,
  encrypted_uri: "a",
  nonce_b64: fromByteArray(nonce),
  sha256_digest: "bad",
};
beforeEach(() => jest.clearAllMocks());
test("AES-256-GCM round trip, size enforcement, digest and authentication tag", () => {
  const encrypted = encrypt(bytes, key, nonce);
  expect(encrypted.ciphertext).not.toEqual(bytes);
  expect(encrypted.sha256_digest).toHaveLength(64);
  expect(decrypt(encrypted.ciphertext, key, encrypted)).toEqual(bytes);
  expect(() => encrypt(bytes, key.slice(1), nonce)).toThrow();
  expect(() =>
    decrypt(encrypted.ciphertext, key, {
      ...encrypted,
      nonce_b64: fromByteArray(new Uint8Array(12)),
    }),
  ).toThrow(IntegrityError);
  encrypted.ciphertext[0] ^= 1;
  expect(() => decrypt(encrypted.ciphertext, key, encrypted)).toThrow(/Digest/);
});
test("wipe removes device key, encrypted files, rows and records the event", async () => {
  await wipeVaultImmediately(db);
  expect(secure.deleteItemAsync).toHaveBeenCalledWith(
    "vellum_vault_master_key_v1",
  );
  expect(mockRemove).toHaveBeenCalledTimes(1);
  expect(db.execSync).toHaveBeenCalledWith("DELETE FROM vault_items");
  expect(db.runSync).toHaveBeenCalledWith(
    expect.stringContaining("VAULT_WIPED"),
    "event",
    expect.any(Number),
  );
});
test("storage read errors preserve Vault, tamper blocks only the affected restore", async () => {
  mockRead.mockImplementationOnce(() => {
    throw Error("read error");
  });
  await expect(restore(db, item, key)).rejects.toThrow("read error");
  expect(mockRemove).not.toHaveBeenCalled();
  mockRead.mockReturnValue(bytes);
  await expect(restore(db, item, key)).rejects.toThrow(/integrity/);
  expect(mockRemove).not.toHaveBeenCalled();
});
test("five failures only trigger auto-wipe with explicit opt-in", async () => {
  jest
    .mocked(secure.getItemAsync)
    .mockImplementation(async (k) =>
      k.includes("attempts") ? "4" : "salt:valid",
    );
  await expect(unlock(db, "111111", true)).rejects.toThrow("Incorrect");
  expect(mockRemove).not.toHaveBeenCalled();
  jest.mocked(db.getFirstSync).mockReturnValue({ value: "on" });
  await expect(unlock(db, "111111", true)).rejects.toThrow(/five/);
  expect(mockRemove).toHaveBeenCalledTimes(1);
});
