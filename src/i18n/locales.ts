export const locales = ["en", "hi"] as const;
export type Locale = (typeof locales)[number];
export const LOCALE_COOKIE = "locale";

export const toLocale = (value: unknown): Locale =>
  locales.find((locale) => locale === value) ?? "en";
