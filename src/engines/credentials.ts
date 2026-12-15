import { pbkdf2Async } from "@noble/hashes/pbkdf2";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import { getRandomBytes } from "expo-crypto";
import * as Secure from "expo-secure-store";
import { validateDomain, validateLogin } from "@/utils/domainAuth";
import type { Database } from "@/db/schema";
export const options = {
  keychainAccessible: Secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
export async function verifier(
  password: string,
  salt = bytesToHex(getRandomBytes(16)),
) {
  const key = await pbkdf2Async(sha256, password, hexToBytes(salt), {
    c: 120000,
    dkLen: 32,
  });
  return salt + ":" + bytesToHex(key);
}
export async function localLogin(
  db: Database,
  value: string,
  user: string,
  password: string,
) {
  const domain = validateDomain(value);
  const prefix = "team:" + domain + ":";
  const id = prefix + user.toLowerCase();
  const count = () =>
    db.getFirstSync<{ n: number }>(
      "SELECT COUNT(*) n FROM workspace_state WHERE key LIKE ?",
      prefix + "%",
    )!.n;
  const stored = db.getFirstSync<{ value: string }>(
    "SELECT value FROM workspace_state WHERE key=?",
    id,
  )?.value;
  validateLogin(domain, user, password, count(), !!stored);
  const hash = await verifier(password, stored?.split(":")[0]);
  if (stored && hash !== stored) throw Error("Incorrect password.");
  if (!stored) {
    validateLogin(domain, user, password, count());
    db.runSync("INSERT INTO workspace_state VALUES(?,?)", id, hash);
  }
  return user + " @ " + domain + " · " + count() + " / 10 seats";
}
