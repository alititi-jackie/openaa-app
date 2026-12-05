"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type DmvLangMode = "zh" | "bi" | "en";

const DMV_LANG_KEY = "openaa_dmv_lang_v1";

const DmvLangContext = createContext<{ mode: DmvLangMode; setMode: (mode: DmvLangMode) => void }>({ mode: "zh", setMode: () => {} });

export function DmvLanguageProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<DmvLangMode>("zh");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(DMV_LANG_KEY);
        if (saved === "bi" || saved === "en" || saved === "zh") {
          setModeState(saved);
        }
      } catch {}
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function setMode(next: DmvLangMode) {
    setModeState(next);
    try {
      window.localStorage.setItem(DMV_LANG_KEY, next);
    } catch {}
  }

  return <DmvLangContext.Provider value={{ mode, setMode }}>{children}</DmvLangContext.Provider>;
}

export function useDmvLang() {
  return useContext(DmvLangContext);
}

const LANG_OPTIONS: { value: DmvLangMode; label: string }[] = [
  { value: "zh", label: "中文" },
  { value: "bi", label: "双语" },
  { value: "en", label: "English" },
];

export function DmvLanguageToggle({ className = "" }: { className?: string }) {
  const { mode, setMode } = useDmvLang();
  return (
    <div className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 ${className}`} role="group" aria-label="题目语言">
      {LANG_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => setMode(option.value)}
          className={`min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-black transition ${
            mode === option.value ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
