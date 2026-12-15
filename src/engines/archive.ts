import { gcm } from "@noble/ciphers/aes";
import { pbkdf2Async } from "@noble/hashes/pbkdf2";
import { sha256 } from "@noble/hashes/sha2";
import { concatBytes, utf8ToBytes, bytesToUtf8 } from "@noble/hashes/utils";

const magic = utf8ToBytes("KHATM01");
type Entry = { title: string; pinned: boolean; size: number };
type Write = (data: Uint8Array) => void;
type Read = (length: number) => Uint8Array;
function counter(n: number) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, n);
  return bytes;
}
// A fresh random salt derives one key per archive. Counter zero authenticates the manifest.
function cipher(key: Uint8Array, i: number) {
  return gcm(key, concatBytes(new Uint8Array(8), counter(i)), magic);
}
function derive(password: string, salt: Uint8Array) {
  if (password.length < 12 || salt.length !== 32)
    throw Error("Use a passphrase of at least 12 characters.");
  return pbkdf2Async(sha256, utf8ToBytes(password), salt, {
    c: 310000,
    dkLen: 32,
  });
}
function validate(entries: Entry[]) {
  if (
    !Array.isArray(entries) ||
    !entries.length ||
    entries.some(
      (e) =>
        typeof e.title !== "string" ||
        typeof e.pinned !== "boolean" ||
        !Number.isSafeInteger(e.size) ||
        e.size < 1 ||
        e.size > 0x7fffffff - 16,
    )
  )
    throw Error("Invalid file list.");
}
export async function pack(
  password: string,
  salt: Uint8Array,
  entries: Entry[],
  load: (i: number) => Promise<Uint8Array>,
  write: Write,
) {
  validate(entries);
  const manifest = utf8ToBytes(JSON.stringify(entries));
  if (manifest.length > 4194304) throw Error("Too many files for one backup.");
  const key = await derive(password, salt);
  try {
    write(
      concatBytes(
        magic,
        salt,
        counter(manifest.length + 16),
        cipher(key, 0).encrypt(manifest),
      ),
    );
    for (const [i, e] of entries.entries()) {
      const data = await load(i);
      if (data.length !== e.size) throw Error("A file changed during backup.");
      write(cipher(key, i + 1).encrypt(data));
    }
  } finally {
    key.fill(0);
  }
}
export async function unpack(
  password: string,
  length: number,
  read: Read,
  rewind: () => void,
  save: (entry: Entry, data: Uint8Array) => Promise<void>,
) {
  function take(n: number) {
    const data = read(n);
    if (data.length !== n) throw Error("Incomplete backup.");
    return data;
  }
  if (bytesToUtf8(take(magic.length)) !== "KHATM01")
    throw Error("Select a Khatm PDF backup.");
  const key = await derive(password, take(32));
  try {
    const count = take(4);
    const n = new DataView(count.buffer, count.byteOffset, 4).getUint32(0);
    if (n < 17 || n > 4194320) throw Error("Invalid backup.");
    const entries: Entry[] = JSON.parse(
      bytesToUtf8(cipher(key, 0).decrypt(take(n))),
    );
    validate(entries);
    const header = magic.length + 36 + n;
    if (entries.reduce((sum, e) => sum + e.size + 16, header) !== length)
      throw Error("Incomplete backup.");
    // Authenticate the entire archive before creating any restored documents.
    for (const e of entries.keys())
      cipher(key, e + 1)
        .decrypt(take(entries[e].size + 16))
        .fill(0);
    rewind();
    take(header);
    for (const [i, e] of entries.entries()) {
      const data = cipher(key, i + 1).decrypt(take(e.size + 16));
      try {
        await save(e, data);
      } finally {
        data.fill(0);
      }
    }
  } finally {
    key.fill(0);
  }
}
