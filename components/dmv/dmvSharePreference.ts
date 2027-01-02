"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const DMV_SHARE_SHOW_NAME_KEY = "openaa_dmv_share_show_name_v1";

function readLocalShowName(): boolean {
  try {
    return window.localStorage.getItem(DMV_SHARE_SHOW_NAME_KEY) === "1";
  } catch {
    return false;
  }
}

function saveLocalShowName(value: boolean) {
  try {
    window.localStorage.setItem(DMV_SHARE_SHOW_NAME_KEY, value ? "1" : "0");
  } catch {}
}

// 分享图卡「是否显示用户名」偏好：默认不显示；用户改过后存账号
// （dmv_user_preferences.share_show_name），下次分享沿用上次选择。
// 本机 localStorage 只作镜像，让弹窗打开时不闪烁；登录后以云端为准。
// 模式与 DmvLanguage 的语言偏好保持一致。
export function useDmvSharePreference() {
  const [showName, setShowNameState] = useState(false);
  const [nickname, setNickname] = useState<string | null>(null);
  const ownerRef = useRef<string | null>(null);
  const userChangedRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowNameState(readLocalShowName());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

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
        const data = (await response.json()) as { shareShowName?: unknown; nickname?: unknown };
        if (cancelled) return;

        if (typeof data.nickname === "string" && data.nickname.trim()) {
          setNickname(data.nickname.trim());
        }
        if (userChangedRef.current) return;
        if (typeof data.shareShowName === "boolean") {
          setShowNameState(data.shareShowName);
          saveLocalShowName(data.shareShowName);
        }
      } catch {}
    }

    void syncWithAccount();
    return () => {
      cancelled = true;
    };
  }, []);

  const setShowName = useCallback((next: boolean) => {
    userChangedRef.current = true;
    setShowNameState(next);
    saveLocalShowName(next);
    if (ownerRef.current) {
      void fetch("/api/dmv/state", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "x-dmv-owner": ownerRef.current },
        body: JSON.stringify({ shareShowName: next }),
      }).catch(() => {});
    }
  }, []);

  return { showName, setShowName, nickname };
}
