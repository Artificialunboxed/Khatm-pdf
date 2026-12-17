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
