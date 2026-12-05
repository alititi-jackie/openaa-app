"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DMV_EXAM_RESULT_KEY,
  DMV_PRACTICE_PROGRESS_KEY,
  DMV_PRACTICE_RESULT_KEY,
  readQuestionStates,
  recordAnswerInStates,
  savePracticeProgress,
  saveQuestionStates,
  toggleFavoriteInStates,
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
};

type DmvStudyContextValue = {
  ready: boolean;
  authenticated: boolean | null;
  states: DmvQuestionStates;
  wrongIds: string[];
  favoriteIds: string[];
  recordAnswer: (id: string, correct: boolean) => void;
  toggleFavorite: (id: string) => void;
  clearWrong: () => void;
  clearAllData: () => Promise<void>;
  syncPracticeProgress: (progress: { currentIndex: number; total: number; answered: number; correct: number }) => void;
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
  };
}

// 合并本机与云端：答题数多的一边为准，收藏取并集，同量时错题状态优先保留。
function mergeStates(local: DmvQuestionStates, cloud: DmvQuestionStates): DmvQuestionStates {
  const merged: DmvQuestionStates = { ...local };
  for (const [key, cloudState] of Object.entries(cloud)) {
    const localState = merged[key];
    if (!localState) {
      merged[key] = cloudState;
      continue;
    }
    const winner = cloudState.answered > localState.answered ? cloudState : localState;
    const loser = winner === cloudState ? localState : cloudState;
    merged[key] = {
      answered: Math.max(localState.answered, cloudState.answered),
      correct: Math.max(localState.correct, cloudState.correct),
      favorite: localState.favorite || cloudState.favorite,
      wrong: winner.wrong || (loser.wrong && loser.answered === winner.answered),
      streak: winner.streak,
    };
  }
  return merged;
}

export function DmvStudyProvider({ children }: { children: ReactNode }) {
  const [states, setStates] = useState<DmvQuestionStates>({});
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const statesRef = useRef<DmvQuestionStates>({});
  const authenticatedRef = useRef<boolean | null>(null);
  const dirtyRef = useRef<Set<string>>(new Set());
  const progressRef = useRef<Record<string, unknown> | null>(null);
  const flushTimerRef = useRef<number | null>(null);

  const flush = useCallback((useKeepalive = false) => {
    if (authenticatedRef.current !== true) return;
    const dirtyIds = [...dirtyRef.current];
    const progress = progressRef.current;
    if (dirtyIds.length === 0 && !progress) return;
    dirtyRef.current = new Set();
    progressRef.current = null;
    const current = statesRef.current;
    const payload: { states?: CloudStateRow[]; progress?: Record<string, unknown> } = {};
    if (dirtyIds.length > 0) {
      payload.states = dirtyIds.filter((id) => current[id]).map((id) => toCloudRow(id, current[id]));
    }
    if (progress) {
      payload.progress = progress;
    }
    void fetch("/api/dmv/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: useKeepalive,
    }).catch(() => {});
  }, []);

  const scheduleFlush = useCallback(() => {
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
    const timer = window.setTimeout(() => {
      const local = readQuestionStates();
      statesRef.current = local;
      setStates(local);
      setReady(true);
    }, 0);

    (async () => {
      try {
        const sessionResponse = await fetch("/api/auth/session", { credentials: "same-origin" });
        const session = (await sessionResponse.json()) as { authenticated?: boolean };
        if (cancelled) return;
        const isAuthed = session.authenticated === true;
        setAuthenticated(isAuthed);
        authenticatedRef.current = isAuthed;
        if (!isAuthed) return;

        const stateResponse = await fetch("/api/dmv/state", { credentials: "same-origin" });
        const data = (await stateResponse.json()) as { states?: CloudStateRow[] };
        if (cancelled || !Array.isArray(data.states)) return;
        const cloud: DmvQuestionStates = {};
        for (const row of data.states) {
          cloud[row.questionKey] = fromCloudRow(row);
        }
        const merged = mergeStates(statesRef.current, cloud);
        statesRef.current = merged;
        setStates(merged);
        saveQuestionStates(merged);
        // 合并结果与云端不一致时，把合并后的全量状态回写云端
        const cloudJson = JSON.stringify(data.states.map((row) => [row.questionKey, row.isWrong, row.isFavorite, row.correctStreak, row.timesAnswered, row.timesCorrect]).sort());
        const mergedJson = JSON.stringify(
          Object.entries(merged)
            .filter(([, state]) => state.answered > 0 || state.wrong || state.favorite)
            .map(([id, state]) => [id, state.wrong, state.favorite, state.streak, state.answered, state.correct])
            .sort(),
        );
        if (cloudJson !== mergedJson) {
          for (const id of Object.keys(merged)) dirtyRef.current.add(id);
          flush();
        }
      } catch {
        if (!cancelled) setAuthenticated(false);
      }
    })();

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush(true);
    };
    const onUnload = () => flush(true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [flush]);

  const recordAnswer = useCallback(
    (id: string, correct: boolean) => {
      setStates((previous) => {
        const next = recordAnswerInStates(previous, id, correct);
        statesRef.current = next;
        saveQuestionStates(next);
        return next;
      });
      dirtyRef.current.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setStates((previous) => {
        const next = toggleFavoriteInStates(previous, id);
        statesRef.current = next;
        saveQuestionStates(next);
        return next;
      });
      dirtyRef.current.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const clearWrong = useCallback(() => {
    setStates((previous) => {
      const next: DmvQuestionStates = {};
      for (const [id, state] of Object.entries(previous)) {
        next[id] = state.wrong ? { ...state, wrong: false, streak: 0 } : state;
        if (state.wrong) dirtyRef.current.add(id);
      }
      statesRef.current = next;
      saveQuestionStates(next);
      return next;
    });
    scheduleFlush();
  }, [scheduleFlush]);

  const clearAllData = useCallback(async () => {
    if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    dirtyRef.current = new Set();
    progressRef.current = null;
    statesRef.current = {};
    setStates({});
    saveQuestionStates({});
    try {
      window.localStorage.removeItem(DMV_PRACTICE_PROGRESS_KEY);
      window.localStorage.removeItem(DMV_PRACTICE_RESULT_KEY);
      window.localStorage.removeItem(DMV_EXAM_RESULT_KEY);
    } catch {}
    if (authenticatedRef.current === true) {
      await Promise.all([
        fetch("/api/dmv/state", { method: "DELETE", credentials: "same-origin" }).catch(() => {}),
        fetch("/api/dmv/attempts", { method: "DELETE", credentials: "same-origin" }).catch(() => {}),
      ]);
    }
  }, []);

  const syncPracticeProgress = useCallback(
    (progress: { currentIndex: number; total: number; answered: number; correct: number }) => {
      savePracticeProgress(progress);
      progressRef.current = { ...progress, updatedAt: new Date().toISOString() };
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const recordExamAttempt = useCallback((attempt: DmvExamAttemptInput) => {
    if (authenticatedRef.current !== true) return;
    void fetch("/api/dmv/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(attempt),
      keepalive: true,
    }).catch(() => {});
  }, []);

  const value = useMemo<DmvStudyContextValue>(() => {
    const wrongIds = Object.entries(states).filter(([, state]) => state.wrong).map(([id]) => id);
    const favoriteIds = Object.entries(states).filter(([, state]) => state.favorite).map(([id]) => id);
    return {
      ready,
      authenticated,
      states,
      wrongIds,
      favoriteIds,
      recordAnswer,
      toggleFavorite,
      clearWrong,
      clearAllData,
      syncPracticeProgress,
      recordExamAttempt,
    };
  }, [states, ready, authenticated, recordAnswer, toggleFavorite, clearWrong, clearAllData, syncPracticeProgress, recordExamAttempt]);

  return <DmvStudyContext.Provider value={value}>{children}</DmvStudyContext.Provider>;
}

export function useDmvStudy() {
  const context = useContext(DmvStudyContext);
  if (!context) {
    throw new Error("useDmvStudy must be used within DmvStudyProvider");
  }
  return context;
}
