import { I18nManager } from "react-native";
import dictionary from "./ar.json";
const ar: Record<string, string> = dictionary;
let arabic = I18nManager.isRTL;
export const isArabic = () => arabic;
export function loadLanguage(language?: string | null) {
  arabic = language === "ar" || (!language && I18nManager.isRTL);
}
export function tr(value: string) {
  if (!arabic || !value) return value;
  const key = value.trim().replace(/\s+/g, " ");
  if (Object.hasOwn(ar, key)) return ar[key];
  const parts = key.split(" · ");
  if (parts.length > 1)
    return parts.map((v) => (Object.hasOwn(ar, v) ? ar[v] : v)).join(" · ");
  return value;
}
