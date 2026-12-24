import * as Secure from "expo-secure-store";
import { toByteArray } from "base64-js";
import { bytesToHex } from "@noble/hashes/utils";
import { sha256 } from "@noble/hashes/sha2";
import { options } from "./credentials";
export const endpoint = process.env.EXPO_PUBLIC_SIGNING_URL;
const slot = "khatm.sign.access.v1";
export async function requestSigning(
  path: "send" | "cancel" | "status",
  body: { id: string; email?: string; pdf?: string },
  access: string,
) {
  if (!endpoint || !/^https:\/\/[\w.-]+$/.test(endpoint))
    throw Error("Signing service unavailable.");
  const key = access.trim() || (await Secure.getItemAsync(slot));
  if (!key) throw Error("Enter the signing service access key.");
  const response = await fetch(endpoint + "/" + path, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw Error(
      response.status === 404
        ? "Request expired or unavailable."
        : "Signing service could not complete the request. Check access and request status.",
    );
  if (access.trim()) await Secure.setItemAsync(slot, key, options);
  return (await response.json()) as {
    events: [string, string][];
    digest: string;
    signed?: string;
  };
}
export function checkedPdf(result: {
  events: [string, string][];
  signed?: string;
}) {
  if (!result.signed) return;
  const data = toByteArray(result.signed);
  if (
    bytesToHex(sha256(data)) !==
    result.events.find((e) => e[0] === "Signed SHA-256")?.[1]
  )
    throw Error("Signed PDF integrity check failed.");
  return data;
}
