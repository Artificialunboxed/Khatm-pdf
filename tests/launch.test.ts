import { redirectSystemPath } from "../app/+native-intent";

import { checkedPdf } from "@/engines/signing";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";
jest.mock("expo-secure-store", () => ({}));
test("rejects a changed signed file", () => {
  const digest = bytesToHex(sha256(Uint8Array.of(1)));
  expect(
    checkedPdf({ events: [["Signed SHA-256", digest]], signed: "AQ==" }),
  ).toEqual(Uint8Array.of(1));
  expect(() =>
    checkedPdf({ events: [["Signed SHA-256", digest]], signed: "Ag==" }),
  ).toThrow(/integrity/);
});
test("rejects malformed and excessive inbound route data while allowing normal navigation", () => {
  const route = (path: string) => redirectSystemPath({ path, initial: true });
  for (const s of [
    "khatmpdf:///tools?id=%zz",
    "/scan?x=%25",
    "/scan?x=%0a",
    "a".repeat(2049),
    "file:///docs/x.pdf",
  ])
    expect(route(s)).toBe("/");
  expect(route("khatmpdf:///folder")).toBe("/folder");
});
test.each(["scan", "folder", "insert"])(
  "routes %s shortcuts once for a cold or active app",
  (tool) => {
    for (const path of ["khatmpdf:///" + tool, "khatmpdf://" + tool]) {
      expect(redirectSystemPath({ path, initial: true })).toBe("/" + tool);
      expect(redirectSystemPath({ path, initial: false })).toBeNull();
    }
  },
);
