import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";

// Index only matching local titles and sizes, one file at a time.
// References and fingerprints live only for the duration of this import.
export function snapshotFilter<T extends { title: string; file_size_bytes: number }>(
  documents: T[],
  read: (doc: T) => Promise<Uint8Array>,
) {
  const seen = new Map<string, Set<string>>();
  return async (title: string, data: Uint8Array) => {
    const key = JSON.stringify([title, data.length]);
    let versions = seen.get(key);
    if (!versions) {
      versions = new Set();
      for (const doc of documents) {
        if (doc.title !== title || doc.file_size_bytes !== data.length) continue;
        const bytes = await read(doc);
        try {
          versions.add(bytesToHex(sha256(bytes)));
        } finally {
          bytes.fill(0);
        }
      }
      seen.set(key, versions);
    }
    const digest = bytesToHex(sha256(data));
    if (versions.has(digest)) return false;
    versions.add(digest);
    return true;
  };
}
