"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type DmvLangMode = "zh" | "bi" | "en";

const DMV_LANG_KEY = "openaa_dmv_lang_v1";

const DmvLangContext = createContext<{ mode: DmvLangMode; setMode: (mode: DmvLangMode) => void }>({ mode: "zh", setMode: () => {} });

function isLangMode(value: unknown): value is DmvLangMode {
  return value === "zh" || value === "bi" || value === "en";
}

function readLocalMode(): DmvLangMode {
  try {
    const saved = window.localStorage.getItem(DMV_LANG_KEY);
    if (isLangMode(saved)) return saved;
  } catch {}
  return "zh";
}

function saveLocalMode(mode: DmvLangMode) {
  try {
    window.localStorage.setItem(DMV_LANG_KEY, mode);
  } catch {}
}

export function DmvLanguageProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<DmvLangMode>("zh");
  const ownerRef = useRef<string | null>(null);
  const userChangedRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setModeState(readLocalMode());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // 登录后以账号里存的语言为准；账号还没存过时，把本机当前选择上传存下。
  useEffect(() => {
    let cancelled = false;

    async function syncWithAccount() {
      try {
        const sessionResponse = await fetch("/api/auth/session", { credentials: "same-origin" });
        const session = (await sessionResponse.json()) as { authenticated?: boolean; user?: { id?: string } };
        if (cancelled || session.authenticated !== true || !session.user?.id) return;
        ownerRef.current = session.user.id;

        const response = await fetch("/api/dmv/state", { credentials: "same-origin", headers: { "x-dmv-owner": session.user.id } });
        if (!response.ok) return;
        const data = (await response.json()) as { lang?: unknown };
        if (cancelled || userChangedRef.current) return;

        if (isLangMode(data.lang)) {
          setModeState(data.lang);
          saveLocalMode(data.lang);
        } else {
          await fetch("/api/dmv/state", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "x-dmv-owner": session.user.id },
            body: JSON.stringify({ lang: readLocalMode() }),
          }).catch(() => {});
        }
      } catch {}
    }

    void syncWithAccount();
    return () => {
      cancelled = true;
    };
  }, []);

  function setMode(next: DmvLangMode) {
    userChangedRef.current = true;
    setModeState(next);
    saveLocalMode(next);
    if (ownerRef.current) {
      void fetch("/api/dmv/state", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "x-dmv-owner": ownerRef.current },
        body: JSON.stringify({ lang: next }),
      }).catch(() => {});
    }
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
    <div className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 ${className}`} role="group" aria-label="题目语言" title="仅切换题目、选项和解析的语言">
      {LANG_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={mode === option.value}
          aria-label={`题目语言：${option.label}`}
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
