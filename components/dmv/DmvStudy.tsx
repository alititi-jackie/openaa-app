"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  studyKey,
  DMV_CLEAR_GENERATION_KEY,
  DMV_EXAM_RESULT_KEY,
  DMV_PRACTICE_PROGRESS_KEY,
  DMV_PRACTICE_RESULT_KEY,
  clearPracticeSession as removePracticeSession,
  normalizePracticeSession,
  practiceSessionAfterClear,
  readPracticeSession,
  readClearGeneration,
  hasNewerClearGeneration,
  saveClearGeneration,
  readQuestionStates,
  recordAnswerInStates,
  savePracticeSession as persistPracticeSession,
  saveQuestionStates,
  toggleFavoriteInStates,
  type DmvPracticeSession,
  type DmvQuestionState,
  type DmvQuestionStates,
} from "@/components/dmv/dmvStorage";

export type DmvExamAttemptInput = {
  total: number;
  correct: number;
  signCorrect: number;
  signTotal: number;
  passed: boolean;
  durationSeconds: number;
};

type CloudStateRow = {
  questionKey: string;
  isWrong: boolean;
  isFavorite: boolean;
  correctStreak: number;
  timesAnswered: number;
  timesCorrect: number;
  updatedAt?: string | null;
};

type DmvStudyContextValue = {
  owner: string;
  ready: boolean;
  authenticated: boolean | null;
  states: DmvQuestionStates;
  wrongIds: string[];
  favoriteIds: string[];
  recordAnswer: (id: string, correct: boolean) => void;
  toggleFavorite: (id: string) => void;
  clearWrong: () => void;
  clearAllData: () => Promise<boolean>;
  cloudPracticeSession: DmvPracticeSession | null;
  localResumeCutoff: number;
  practiceResumeReady: boolean;
  savePracticeSession: (session: DmvPracticeSession | null) => void;
  recordExamAttempt: (attempt: DmvExamAttemptInput) => void;
};

const DmvStudyContext = createContext<DmvStudyContextValue | null>(null);

function toCloudRow(id: string, state: DmvQuestionState): CloudStateRow {
  return {
    questionKey: id,
    isWrong: state.wrong,
    isFavorite: state.favorite,
    correctStreak: state.streak,
    timesAnswered: state.answered,
    timesCorrect: state.correct,
  };
}

function fromCloudRow(row: CloudStateRow): DmvQuestionState {
  return {
    wrong: row.isWrong,
    streak: row.correctStreak,
    favorite: row.isFavorite,
    answered: row.timesAnswered,
    correct: row.timesCorrect,
    updatedAt: row.updatedAt ? Date.parse(row.updatedAt) || 0 : 0,
  };
}

// 合并本机与云端：同一道题以最后改动时间（updatedAt）新的一边为准；
// 时间相同则答题数多的一边为准，再相同取本机。这样取消收藏、清空错题
// 这类「变少」的改动也能正确同步，不会被另一台设备的旧状态带回来。
function mergeStates(local: DmvQuestionStates, cloud: DmvQuestionStates): DmvQuestionStates {
  const merged: DmvQuestionStates = { ...local };
  for (const [key, cloudState] of Object.entries(cloud)) {
    const localState = merged[key];
    if (!localState) {
      merged[key] = cloudState;
      continue;
    }
    if (cloudState.updatedAt !== localState.updatedAt) {
      merged[key] = cloudState.updatedAt > localState.updatedAt ? cloudState : localState;
    } else if (cloudState.answered !== localState.answered) {
      merged[key] = cloudState.answered > localState.answered ? cloudState : localState;
    }
  }
  return merged;
}

export function DmvStudyProvider({ children, owner }: { children: ReactNode; owner: string }) {
  const [states, setStates] = useState<DmvQuestionStates>({});
  const [ready, setReady] = useState(false);
  const authenticated = owner !== "guest";
  const [localResumeCutoff, setLocalResumeCutoff] = useState<number | null>(null);
  const [cloudPracticeSession, setCloudPracticeSession] = useState<DmvPracticeSession | null>(null);
  const statesRef = useRef<DmvQuestionStates>({});
  const authenticatedRef = useRef<boolean | null>(null);
  const dirtyRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<number | null>(null);
  const pendingSessionRef = useRef<DmvPracticeSession | null | undefined>(undefined);

  const [sync, setSync] = useState<"idle" | "pending" | "saved" | "failed">("idle");
  const [readFailed, setReadFailed] = useState(false);
  const saving = useRef<Promise<void> | null>(null);
  const generation = useRef(0);
  const clearedAtRef = useRef<string | null | undefined>(undefined);
  const clearingRef = useRef(false);
  const observedClearRef = useRef<number | null>(null);
  const reloadingRef = useRef(false);
  // The storage key is shared by tabs, but each mounted provider owns its
  // original state and practice snapshot. Never write those under a newer clear.
  const allowCurrentGeneration = useCallback(() => {
    if (reloadingRef.current) return false;
    if (!hasNewerClearGeneration(owner, observedClearRef.current)) return true;
    reloadingRef.current = true;
    generation.current++;
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    dirtyRef.current.clear();
    pendingSessionRef.current = undefined;
    window.location.reload();
    return false;
  }, [owner]);
  const flush = useCallback((useKeepalive = false) => {
    if (!allowCurrentGeneration() || !authenticatedRef.current || saving.current || clearingRef.current || clearedAtRef.current === undefined) return;
    if (!dirtyRef.current.size && pendingSessionRef.current === undefined) return;
    const epoch = generation.current;
    setSync("pending");
    const drain = async () => {
      while (epoch === generation.current && (dirtyRef.current.size || pendingSessionRef.current !== undefined)) {
        if (!allowCurrentGeneration()) return;
        // Match the API's per-request limit. Edits made in flight stay in the next batch.
        const ids = [...dirtyRef.current].slice(0, 300);
        const snapshot = pendingSessionRef.current;
        pendingSessionRef.current = undefined;
        for (const id of ids) dirtyRef.current.delete(id);
        const current = statesRef.current;
        const rows = ids.filter((id) => current[id]).map((id) => toCloudRow(id, current[id]));
        try {
          const response = await fetch("/api/dmv/state", {
            method: "POST", headers: { "Content-Type": "application/json", "x-dmv-owner": owner },
            body: JSON.stringify({ states: rows, progress: snapshot === null ? {} : snapshot, clearedAt: clearedAtRef.current }),
            keepalive: useKeepalive,
          });
          if (response.status === 409) setReadFailed(true);
          if (!response.ok || (await response.json()).ok !== true) throw new Error("sync");
        } catch {
          if (epoch !== generation.current) return;
          for (const id of ids) dirtyRef.current.add(id);
          if (pendingSessionRef.current === undefined) pendingSessionRef.current = snapshot;
          setSync("failed");
          return;
        }
      }
      if (epoch === generation.current) setSync("saved");
    };
    saving.current = drain().finally(() => { saving.current = null; });
  }, [owner, allowCurrentGeneration]);

  const scheduleFlush = useCallback(() => {
    if (authenticatedRef.current) setSync("pending");
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = window.setTimeout(() => flush(), 1200);
  }, [flush]);

  useEffect(() => {
    statesRef.current = states;
  }, [states]);

  useEffect(() => {
    authenticatedRef.current = authenticated;
  }, [authenticated]);

  useEffect(() => {
    let cancelled = false;
    observedClearRef.current = readClearGeneration(owner);
    const onStorage = (event: StorageEvent) => {
      if (event.key === studyKey(owner, DMV_CLEAR_GENERATION_KEY)) allowCurrentGeneration();
    };
    window.addEventListener("storage", onStorage);
    const timer = window.setTimeout(() => {
      if (!allowCurrentGeneration()) return;
      const local = readQuestionStates(owner);
      statesRef.current = local;
      setStates(local);
      setReady(true);
      void loadCloud();
    }, 0);

    async function loadCloud() {
      if (!authenticated) return;

      // 登录确认成功后拉云端状态；这一步失败不改登录状态（避免网络抖动把
      // 已登录用户误显示成未登录），本地数据照常可用，下次交互会再同步。
      const epoch = generation.current;
      try {
        const stateResponse = await fetch("/api/dmv/state", { headers: { "x-dmv-owner": owner }, credentials: "same-origin" });
        const data = (await stateResponse.json()) as { states?: CloudStateRow[]; clearedAt?: string | null; progress?: unknown };
        if (cancelled || epoch !== generation.current || !allowCurrentGeneration()) return;
        if (!stateResponse.ok || !Array.isArray(data.states)) throw new Error("read");
        clearedAtRef.current = data.clearedAt ?? null;
        const clearedAtMs = data.clearedAt ? Date.parse(data.clearedAt) || 0 : 0;
        const localGeneration = readClearGeneration(owner);
        const staleGeneration = localGeneration !== null && localGeneration < clearedAtMs;
        observedClearRef.current = clearedAtMs;
        saveClearGeneration(owner, clearedAtMs);
        if (!allowCurrentGeneration()) return;
        // A previously synced device belongs to the old clear generation even
        // if it was edited offline afterwards. Do not merge that cache back.
        const cutoff = staleGeneration ? Math.max(clearedAtMs, Date.now()) : clearedAtMs;
        setLocalResumeCutoff(cutoff);
        const localSession = readPracticeSession(owner);
        if (staleGeneration || (localSession && !practiceSessionAfterClear(localSession, clearedAtMs))) {
          removePracticeSession(owner);
        }
        if (staleGeneration) {
          dirtyRef.current.clear();
          pendingSessionRef.current = undefined;
        } else if (pendingSessionRef.current && !practiceSessionAfterClear(pendingSessionRef.current, clearedAtMs)) {
          pendingSessionRef.current = undefined;
        }
        const cloudSession = practiceSessionAfterClear(normalizePracticeSession(data.progress), clearedAtMs);
        setCloudPracticeSession(cloudSession);
        const cloud: DmvQuestionStates = {};
        for (const row of data.states) {
          const state = fromCloudRow(row);
          if (clearedAtMs > 0 && state.updatedAt <= clearedAtMs) continue;
          cloud[row.questionKey] = state;
        }
        // 本机残留的、早于上次清空时间点的状态一律丢弃，防止旧设备把
        // 已清空的数据重新上传「复活」。
        const localCurrent = staleGeneration ? {} : statesRef.current;
        const localFiltered: DmvQuestionStates = {};
        for (const [id, state] of Object.entries(localCurrent)) {
          if (clearedAtMs > 0 && state.updatedAt <= clearedAtMs) continue;
          localFiltered[id] = state;
        }
        const merged = mergeStates(localFiltered, cloud);
        statesRef.current = merged;
        setStates(merged);
        saveQuestionStates(owner, merged);
        // 合并结果与云端不一致时，把合并后的全量状态回写云端。
        // 两边用同一口径（全部行、五个功能字段）比对，避免口径不一致
        // 导致每次打开页面都多发一次全量同步。
        const tuple = (id: string, state: DmvQuestionState) =>
          JSON.stringify([id, state.wrong, state.favorite, state.streak, state.answered, state.correct]);
        const cloudTuples = new Set(Object.entries(cloud).map(([id, state]) => tuple(id, state)));
        const mergedTuples = Object.entries(merged).map(([id, state]) => tuple(id, state));
        if (mergedTuples.some((item) => !cloudTuples.has(item)) || mergedTuples.length !== cloudTuples.size) {
          for (const id of Object.keys(merged)) dirtyRef.current.add(id);
        }
        flush();
      } catch { if (!cancelled && epoch === generation.current) setReadFailed(true); }
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush(true);
    };
    const onUnload = () => flush(true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("storage", onStorage);
    };
  }, [flush, owner, authenticated, allowCurrentGeneration]);

  const recordAnswer = useCallback(
    (id: string, correct: boolean) => {
      if (!allowCurrentGeneration()) return;
      setStates((previous) => {
        if (!allowCurrentGeneration()) return previous;
        const next = recordAnswerInStates(previous, id, correct);
        statesRef.current = next;
        saveQuestionStates(owner, next);
        return next;
      });
      dirtyRef.current.add(id);
      scheduleFlush();
    },
    [scheduleFlush, owner, allowCurrentGeneration],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      if (!allowCurrentGeneration()) return;
      setStates((previous) => {
        if (!allowCurrentGeneration()) return previous;
        const next = toggleFavoriteInStates(previous, id);
        statesRef.current = next;
        saveQuestionStates(owner, next);
        return next;
      });
      dirtyRef.current.add(id);
      scheduleFlush();
    },
    [scheduleFlush, owner, allowCurrentGeneration],
  );

  const clearWrong = useCallback(() => {
    if (!allowCurrentGeneration()) return;
    setStates((previous) => {
      if (!allowCurrentGeneration()) return previous;
      const next: DmvQuestionStates = {};
      for (const [id, state] of Object.entries(previous)) {
        next[id] = state.wrong ? { ...state, wrong: false, streak: 0, updatedAt: Date.now() } : state;
        if (state.wrong) dirtyRef.current.add(id);
      }
      statesRef.current = next;
      saveQuestionStates(owner, next);
      return next;
    });
    scheduleFlush();
  }, [scheduleFlush, owner, allowCurrentGeneration]);

  const clearAllData = useCallback(async () => {
    if (!allowCurrentGeneration() || authenticatedRef.current === null || clearingRef.current) return false;
    clearingRef.current = true;
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    generation.current++;
    setSync("idle");
    pendingSessionRef.current = undefined;
    setCloudPracticeSession(null);
    dirtyRef.current = new Set();
    statesRef.current = {};
    setStates({});
    saveQuestionStates(owner, {});
    try {
      window.localStorage.removeItem(studyKey(owner, DMV_PRACTICE_PROGRESS_KEY));
      window.localStorage.removeItem(studyKey(owner, DMV_PRACTICE_RESULT_KEY));
      window.localStorage.removeItem(studyKey(owner, DMV_EXAM_RESULT_KEY));
    } catch {}
    if (authenticatedRef.current === true) {
      await saving.current;
      const results = await Promise.allSettled(["state", "attempts"].map(async (endpoint) => {
        const response = await fetch("/api/dmv/" + endpoint, { method: "DELETE", headers: { "x-dmv-owner": owner }, credentials: "same-origin" });
        const data = await response.json();
        if (response.ok && data.ok === true && endpoint === "state") {
          clearedAtRef.current = data.clearedAt ?? null;
          const cutoff = typeof data.clearedAt === "string" ? Date.parse(data.clearedAt) || 0 : 0;
          observedClearRef.current = cutoff;
          saveClearGeneration(owner, cutoff);
          // Prevent another pre-clear tab write made before the DELETE response
          // from surviving in the shared cache.
          saveQuestionStates(owner, {});
          removePracticeSession(owner);
          setLocalResumeCutoff(Math.max(cutoff, Date.now()));
          setReadFailed(false);
        }
        return response.ok && data.ok === true;
      }));
      clearingRef.current = false;
      const ok = results.every((result) => result.status === "fulfilled" && result.value);
      if (!ok) setReadFailed(true);
      return ok;
    }
    clearingRef.current = false;
    return true;
  }, [owner, allowCurrentGeneration]);

  // 练习会话快照：本机立即存，登录时防抖同步到账号（断点续练跨设备可用）。
  const savePracticeSession = useCallback((session: DmvPracticeSession | null) => {
    if (!allowCurrentGeneration() || clearingRef.current) return;
    if (session) {
      persistPracticeSession(owner, session);
    } else {
      removePracticeSession(owner);
    }
    setCloudPracticeSession(session);
    if (authenticatedRef.current !== true) return;
    pendingSessionRef.current = session;
    scheduleFlush();
  }, [scheduleFlush, owner, allowCurrentGeneration]);

  const recordExamAttempt = useCallback((attempt: DmvExamAttemptInput) => {
    if (!allowCurrentGeneration() || clearingRef.current || authenticatedRef.current !== true) return;
    void fetch("/api/dmv/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-dmv-owner": owner },
      body: JSON.stringify(attempt),
      keepalive: true,
    }).catch(() => {});
  }, [owner, allowCurrentGeneration]);

  const value = useMemo<DmvStudyContextValue>(() => {
    const wrongIds = Object.entries(states).filter(([, state]) => state.wrong).map(([id]) => id);
    const favoriteIds = Object.entries(states).filter(([, state]) => state.favorite).map(([id]) => id);
    return {
      owner,
      ready,
      authenticated,
      states,
      wrongIds,
      favoriteIds,
      recordAnswer,
      toggleFavorite,
      clearWrong,
      clearAllData,
      cloudPracticeSession,
      localResumeCutoff: localResumeCutoff ?? 0,
      practiceResumeReady: !authenticated || localResumeCutoff !== null || readFailed,
      savePracticeSession,
      recordExamAttempt,
    };
  }, [owner, states, ready, authenticated, recordAnswer, toggleFavorite, clearWrong, clearAllData, cloudPracticeSession, localResumeCutoff, readFailed, savePracticeSession, recordExamAttempt]);

  return (
    <DmvStudyContext.Provider value={value}>
      {authenticated && (readFailed || sync !== "idle") && (
        <div role="status" className="px-3 py-1 text-center text-xs text-slate-600">
          {readFailed ? "未能读取账号记录，请检查网络后刷新。" : sync === "failed" ? (
            <>学习进度未同步 <button type="button" className="p-2 font-bold text-blue-700" onClick={() => flush()}>重试</button></>
          ) : sync === "pending" ? "正在同步学习进度…" : "学习进度已同步"}
        </div>
      )}
      {children}
    </DmvStudyContext.Provider>
  );
}

export function useDmvStudy() {
  const context = useContext(DmvStudyContext);
  if (!context) {
    throw new Error("useDmvStudy must be used within DmvStudyProvider");
  }
  return context;
}
