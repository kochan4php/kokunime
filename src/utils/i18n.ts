"use client";

import { DICTIONARY } from "@/utils/i18n/dictionary";

export { DICTIONARY } from "@/utils/i18n/dictionary";

export type AppLanguage = "id" | "en";
export type TranslationKey = keyof typeof DICTIONARY.id;

// The UI ships in Indonesian only. The language API stays so persisted
// settings and existing call sites keep compiling, and so a future locale can
// be added without touching every component again.
export function useTranslation() {
  const t = (key: TranslationKey, fallback?: string): string =>
    (DICTIONARY.id as Record<string, string>)[key] || fallback || key;

  return {
    language: "id" as AppLanguage,
    setLanguage: (_language: AppLanguage): void => {},
    t,
  };
}
