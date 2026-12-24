import { reviewHeaders, requireReviewAccess } from "@/engines/reviewAccess";
import { setStringAsync } from "expo-clipboard";
import { shareFiles, local } from "@/db/files";
import { records, type Document } from "@/db/queries";
import type { Database } from "@/db/schema";
import { extract } from "./nativePdf";
import { useAppStore } from "@/store/useAppStore";
export const prompt =
  "Review this PDF before I sign: 1) 3-bullet summary, 2) Key dates/amounts, 3) Red flags or edits to prepare in Khatm PDF";
export async function external(db: Database, doc: Document) {
  requireReviewAccess();
  await setStringAsync(prompt);
  requireReviewAccess();
  await shareFiles(db, [doc]);
}
const sections = ["summary", "keyFacts", "redFlags", "suggestedEdits"] as const;
export type Review = Record<(typeof sections)[number], string[]>;
export async function review(db: Database, doc: Document) {
  const url = process.env.EXPO_PUBLIC_AI_REVIEW_URL;
  const { ai, pro } = useAppStore.getState();
  if (!ai || !pro || !url?.startsWith("https://"))
    throw Error("In-app review is unavailable. Use external AI instead.");
  const settings = records(db),
    month = "reviews:" + new Date().toISOString().slice(0, 7);
  const used = Number(settings.setting(month) ?? 0);
  if (used >= 30) throw Error("All 30 reviews used this month.");
  const text = (await extract(local(doc).uri, 25000)).slice(0, 25000);
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 20000);
  try {
    if (!useAppStore.getState().ai) throw Error();
    const response = await fetch(url, {
      method: "POST",
      headers: await reviewHeaders(),
      redirect: "error",
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    if (!response.ok) throw Error();
    const data: Review = await response.json();
    requireReviewAccess();
    if (
      !sections.every(
        (k) =>
          Array.isArray(data[k]) &&
          data[k].length <= 100 &&
          data[k].every((v) => typeof v === "string" && v.length <= 5000),
      )
    )
      throw Error();
    settings.set(month, String(used + 1));
    return sections.map((k) => k + "\n" + data[k].join("\n")).join("\n\n");
  } catch {
    throw Error(
      "Review service unavailable. Use external AI or retry when online.",
    );
  } finally {
    clearTimeout(timer);
  }
}
