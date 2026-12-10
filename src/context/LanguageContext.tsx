"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { biText, pickText, type AppLanguage } from "@/lib/i18n";

const STORAGE_KEY = "mdm-lang";

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: (en: string, hi: string) => string;
  tb: (en: string, hi: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined
);

export function LanguageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<AppLanguage>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "hi" || saved === "both") {
        setLangState(saved);
        document.documentElement.lang = saved === "hi" ? "hi" : "en";
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next === "hi" ? "hi" : "en";
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const t = useCallback(
    (en: string, hi: string) => pickText(lang, en, hi),
    [lang]
  );

  const tb = useCallback(
    (en: string, hi: string) => biText(lang, en, hi),
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, t, tb }),
    [lang, setLang, t, tb]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
