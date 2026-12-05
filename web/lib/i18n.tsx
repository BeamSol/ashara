"use client";
// Texts from static/texts.json (copied in by `npm run sync-texts`). Missing translation falls back to Amharic.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import TEXTS from "./texts.json";
import { quickExit } from "./ashara";

export const LANGS = ["am", "om", "ti", "en"] as const;
export type Lang = (typeof LANGS)[number];
type Entry = Partial<Record<Lang, string>>;
const texts = TEXTS as unknown as Record<string, Entry>;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, fmt?: Record<string, string | number>) => string };
const I18n = createContext<Ctx | null>(null);

export function langName(l: Lang): string {
  return texts.lang_name?.[l] ?? l;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("am");

  useEffect(() => {
    const stored = localStorage.getItem("ashara_lang") as Lang | null;
    if (stored && LANGS.includes(stored)) setLangState(stored);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Escape twice: same as the quick-exit button.
  useEffect(() => {
    let n = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      n++; if (n >= 2) quickExit();
      clearTimeout(timer); timer = setTimeout(() => { n = 0; }, 800);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const setLang = useCallback((l: Lang) => { localStorage.setItem("ashara_lang", l); setLangState(l); }, []);
  const t = useCallback((key: string, fmt?: Record<string, string | number>) => {
    const e = texts[key] ?? {};
    let s = e[lang] || e.am || e.en || key;
    if (fmt) for (const [k, v] of Object.entries(fmt)) s = s.split(`{${k}}`).join(String(v));
    return s;
  }, [lang]);

  return <I18n.Provider value={{ lang, setLang, t }}>{children}</I18n.Provider>;
}

export function useT(): Ctx {
  const c = useContext(I18n);
  if (!c) throw new Error("useT outside I18nProvider");
  return c;
}
