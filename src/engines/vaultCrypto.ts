import { authenticateAsync } from "expo-local-authentication";
import { gcm } from "@noble/ciphers/aes";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";
import { toByteArray, fromByteArray } from "base64-js";
import { getRandomBytes, randomUUID } from "expo-crypto";
import * as Secure from "expo-secure-store";
import { Directory, File, Paths } from "expo-file-system";
import { library, records, type Document, type VaultItem } from "@/db/queries";
import { record } from "@/db/editor";
import type { Database } from "@/db/schema";
import { options, verifier } from "./credentials";

const master = "vellum_vault_master_key_v1",
  pinKey = "vellum_pin_v1",
  attempts = "vellum_attempts_v1";
const folder = () => new Directory(Paths.document, "vault");
export class IntegrityError extends Error {}
export function encrypt(
  data: Uint8Array,
  key: Uint8Array,
  nonce = getRandomBytes(12),
) {
  if (key.length !== 32 || nonce.length !== 12)
    throw Error("Invalid key or nonce");
  const ciphertext = gcm(key, nonce).encrypt(data);
  return {
    ciphertext,
    nonce_b64: fromByteArray(nonce),
    sha256_digest: bytesToHex(sha256(ciphertext)),
  };
}
export function decrypt(
  ciphertext: Uint8Array,
  key: Uint8Array,
  meta: Pick<VaultItem, "nonce_b64" | "sha256_digest">,
) {
  if (key.length !== 32) throw Error("Invalid master key");
  if (bytesToHex(sha256(ciphertext)) !== meta.sha256_digest)
    throw new IntegrityError("Digest mismatch");
  const cipher = gcm(key, toByteArray(meta.nonce_b64));
  try {
    return cipher.decrypt(ciphertext);
  } catch (e) {
    if (e instanceof Error && /invalid ghash tag/i.test(e.message))
      throw new IntegrityError("Invalid authentication tag");
    throw e;
  }
}
export async function wipeVaultImmediately(db: Database) {
  await Secure.deleteItemAsync(master);
  const dir = folder();
  try {
    if (dir.exists) dir.delete();
  } finally {
    db.execSync("DELETE FROM vault_items");
    db.runSync(
      "INSERT INTO edit_history(id,document_title,action,created_at) VALUES(?,'Vault','VAULT_WIPED',?)",
      randomUUID(),
      Date.now(),
    );
    records(db).set("wipe", "off");
    await Secure.deleteItemAsync(pinKey);
    await Secure.deleteItemAsync(attempts);
  }
}
export async function setupPin(pin: string) {
  if (!/^\d{6}$/.test(pin)) throw Error("Enter exactly six digits.");
  if (await Secure.getItemAsync(pinKey)) throw Error("PIN already set.");
  const hash = await verifier(pin);
  await Secure.deleteItemAsync(attempts);
  if (!(await Secure.getItemAsync(master)))
    await Secure.setItemAsync(
      master,
      fromByteArray(getRandomBytes(32)),
      options,
    );
  await Secure.setItemAsync(pinKey, hash, options);
}
export const configured = async () => !!(await Secure.getItemAsync(pinKey));
export async function unlock(db: Database, pin: string | null, pro: boolean) {
  if (pin === null) {
    const result = await authenticateAsync({
      promptMessage: "Unlock Vault",
      disableDeviceFallback: true,
      biometricsSecurityLevel: "strong",
    });
    if (!result.success)
      throw Error(
        "Biometric unlock cancelled or unavailable. Use your six-digit PIN.",
      );
  } else {
    const saved = await Secure.getItemAsync(pinKey);
    if (!saved) throw Error("Set up a PIN first.");
    if ((await verifier(pin, saved.split(":")[0])) !== saved) {
      const n = Number((await Secure.getItemAsync(attempts)) ?? 0) + 1;
      await Secure.setItemAsync(attempts, String(n), options);
      if (pro && records(db).setting("wipe") === "on" && n >= 5) {
        await wipeVaultImmediately(db);
        throw Error("Vault erased after five failed attempts.");
      }
      throw Error("Incorrect PIN.");
    }
  }
  const key = await Secure.getItemAsync(master);
  if (!key) throw Error("Vault key unavailable.");
  await Secure.deleteItemAsync(attempts);
  return toByteArray(key);
}
export async function lockFile(
  db: Database,
  doc: Document,
  key: Uint8Array,
  pro: boolean,
) {
  const src = new File(Paths.document, doc.file_uri);
  const bytes = src.bytesSync();
  if (!pro && records(db).vault().length)
    throw Error("Upgrade to Pro for more than one protected PDF.");
  const { ciphertext, ...meta } = encrypt(bytes, key);
  const dir = folder();
  dir.create({ idempotent: true });
  const target = new File(dir, randomUUID() + ".bin");
  target.create();
  target.write(ciphertext);
  if (bytesToHex(sha256(target.bytesSync())) !== meta.sha256_digest)
    throw Error("Encrypted copy verification failed.");
  db.execSync("BEGIN IMMEDIATE");
  try {
    records(db).lock({
      ...meta,
      id: doc.id,
      original_title: doc.title,
      encrypted_uri: target.name,
      page_count: doc.page_count,
      created_at: Date.now(),
    });
    if (!library(db).remove(doc.id))
      throw Error("Document no longer in Folder.");
    record(db, doc, "VAULT_LOCK");
    db.execSync("COMMIT");
  } catch (e) {
    db.execSync("ROLLBACK");
    target.delete();
    throw e;
  }
  try {
    src.delete();
  } catch {
    throw Error(
      "Encrypted copy saved. The original could not be deleted from device storage.",
    );
  }
}
export async function restore(db: Database, item: VaultItem, key: Uint8Array) {
  const src = new File(folder(), item.encrypted_uri);
  let bytes: Uint8Array;
  try {
    bytes = decrypt(src.bytesSync(), key, item);
  } catch (e) {
    if (e instanceof IntegrityError) {
      await wipeVaultImmediately(db);
      throw Error("Vault erased after integrity verification failed.");
    }
    throw e;
  }
  const id = randomUUID(),
    out = new File(Paths.document, id + ".pdf");
  out.create();
  out.write(bytes);
  try {
    library(db).add(
      {
        id,
        title: item.original_title,
        file_uri: out.name,
        file_size_bytes: bytes.length,
        is_pinned: 0,
        created_at: Date.now(),
      },
      "VAULT_RESTORE",
      item.page_count,
    );
  } catch (e) {
    out.delete();
    throw e;
  }
  records(db).unlock(item.id);
  src.delete();
}
