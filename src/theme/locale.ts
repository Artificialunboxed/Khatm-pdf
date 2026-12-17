import { create } from "zustand";
import { nativePdf } from "@/engines/nativePdf";
import ar from "./ar.json";
import hi from "./hi.json";
import es from "./es.json";

export const languages = {
  en: "English",
  ar: "العربية",
  hi: "हिन्दी",
  es: "Español",
} as const;
export type Language = keyof typeof languages;
export type Choice = Language | "system";
const packs: Record<Language, Record<string, string>> = { en: {}, ar, hi, es };
function deviceLocale() {
  try {
    const native = nativePdf().deviceLanguage();
    if (native) return native;
  } catch {
    /* Jest or a build without a locale bridge */
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return "en";
  }
}
export function resolveLanguage(
  choice: string | null | undefined,
  locale: string,
): Language {
  const normalized =
    choice && Object.hasOwn(languages, choice)
      ? choice
      : locale.toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(languages, normalized) ? (normalized as Language) : "en";
}
export const useLanguage = create<{ choice: Choice; language: Language }>(
  () => ({ choice: "system", language: resolveLanguage(null, deviceLocale()) }),
);
export const isArabic = () => useLanguage.getState().language === "ar";
export function loadLanguage(value?: string | null) {
  const choice: Choice =
    value && Object.hasOwn(languages, value) ? (value as Language) : "system";
  const language = resolveLanguage(choice, deviceLocale());
  useLanguage.setState({ choice, language });
}
export function tr(value: string) {
  const lang = useLanguage.getState().language;
  if (lang === "en" || !value) return value;
  const dict = packs[lang];
  const key = value.trim().replace(/\s+/g, " ");
  if (Object.hasOwn(dict, key)) return dict[key];
  const parts = key.split(" · ");
  return parts.length > 1
    ? parts.map((v) => (Object.hasOwn(dict, v) ? dict[v] : v)).join(" · ")
    : value;
}
