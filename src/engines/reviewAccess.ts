import { useAppStore } from "@/store/useAppStore";
export function requireReviewAccess() {
  const { ai, pro } = useAppStore.getState();
  if (!ai || !pro) throw Error("Enable AI mode first.");
}
export const accessKey = "khatm.review.access.v1";
export async function reviewHeaders() {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (process.env.EXPO_PUBLIC_AI_MEMBER_ACCESS === "1") {
    const { getItemAsync } = await import("expo-secure-store");
    const token = await getItemAsync(accessKey);
    if (!token) throw Error("Add your review key in Settings.");
    headers.Authorization = "Bearer " + token;
  }
  requireReviewAccess();
  return headers;
}

export function reviewEndpoint() {
  const raw = process.env.EXPO_PUBLIC_AI_REVIEW_URL;
  if (!raw || !/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:\/[a-z0-9._~/-]*)?$/i.test(raw))
    return;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && url.hostname) return raw;
  } catch {
    return;
  }
}

// Check entitlement and consent after asynchronous key retrieval and again
// before delivering a response to either of the two review screens.
export async function requestReview(payload: {text: string; task?: string; question?: string}) {
  const url = reviewEndpoint();
  if (!url || !payload.text.trim() || payload.text.length > 25000 ||
      (payload.question?.length ?? 0) > 1000) throw Error("Review unavailable.");
  requireReviewAccess();
  const headers = await reviewHeaders();
  requireReviewAccess();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      credentials: "omit",
      redirect: "error",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok || Number(response.headers?.get("content-length")) > 262144)
      throw Error("Review service unavailable.");
    const data = await response.json();
    requireReviewAccess();
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
