import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fr, type Dictionary } from "./fr";
import { en } from "./en";
import { ar } from "./ar";

export type Lang = "fr" | "ar" | "en";
export const LANGS: { code: Lang; label: string }[] = [
  { code: "fr", label: "Français" },
  { code: "ar", label: "العربية" },
  { code: "en", label: "English" },
];
const DICTS: Record<Lang, Dictionary> = { fr, ar, en };
const STORAGE_KEY = "dar-lang";

type I18nValue = {
  lang: Lang;
  dir: "ltr" | "rtl";
  t: Dictionary;
  setLang: (l: Lang) => void;
};

const I18nContext = createContext<I18nValue | null>(null);

export function isLang(v: unknown): v is Lang {
  return v === "fr" || v === "ar" || v === "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("fr");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const value = useMemo<I18nValue>(
    () => ({ lang, dir: lang === "ar" ? "rtl" : "ltr", t: DICTS[lang], setLang }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}

type Localized = Record<string, unknown>;

/** Reads `<field>_<lang>` with a fallback to the French value. */
export function pick(row: Localized, field: string, lang: Lang): string {
  const v = row[`${field}_${lang}`];
  if (typeof v === "string" && v.trim() !== "") return v;
  const f = row[`${field}_fr`];
  return typeof f === "string" ? f : "";
}
