"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  isLocale,
  Locale,
  MessageKey,
  translate,
} from "./messages";

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function getSnapshot(): Locale {
  const savedLocale = window.localStorage.getItem("udemy-language");
  return isLocale(savedLocale) ? savedLocale : "vi";
}

function getServerSnapshot(): Locale {
  return "vi";
}

function subscribe(callback: () => void) {
  window.addEventListener("udemy-language-change", callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener("udemy-language-change", callback);
    window.removeEventListener("storage", callback);
  };
}

export function setSavedLocale(locale: Locale) {
  window.localStorage.setItem("udemy-language", locale);
  window.dispatchEvent(new Event("udemy-language-change"));
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      setLocale: setSavedLocale,
      t: (key) => translate(locale, key),
    }),
    [locale],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}
