"use client";

import type { DmvQuestion } from "@/features/dmv/types";

export const DMV_WRONG_KEY = "openaa_dmv_wrong_question_ids";
export const DMV_PRACTICE_PROGRESS_KEY = "openaa_dmv_practice_progress";
export const DMV_PRACTICE_RESULT_KEY = "openaa_dmv_practice_result";
export const DMV_EXAM_RESULT_KEY = "openaa_dmv_exam_result";
export const DMV_QUESTION_STATES_KEY = "openaa_dmv_question_states_v1";
export const DMV_CLEAR_GENERATION_KEY = "openaa_dmv_clear_generation";

export type StoredExamResult = {
  total: number;
  correct: number;
  signCorrect: number;
  passed: boolean;
  finishedAt: string;
};

// 每道题的学习状态：错题回炉规则在 recordAnswerInStates 里——
// 答错进错题本；错题要连续答对 2 次才移出。
// updatedAt 是这条状态最后一次被改动的时间（毫秒），跨设备合并时按它判新旧。
export type DmvQuestionState = {
  wrong: boolean;
  streak: number;
  favorite: boolean;
  answered: number;
  correct: number;
  updatedAt: number;
};

export type DmvQuestionStates = Record<string, DmvQuestionState>;

export const EMPTY_QUESTION_STATE: DmvQuestionState = { wrong: false, streak: 0, favorite: false, answered: 0, correct: 0, updatedAt: 0 };

// Never read or migrate unowned legacy keys into a signed-in account.
export function studyKey(owner: string, key: string) {
  return key + ":" + owner;
}

export function readClearGeneration(owner: string): number | null {
  try {
    const raw = window.localStorage.getItem(studyKey(owner, DMV_CLEAR_GENERATION_KEY));
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch { return null; }
}

// Another tab may finish a clear while an earlier GET is still in flight.
export function saveClearGeneration(owner: string, value: number) {
  try {
    if (value >= (readClearGeneration(owner) ?? 0)) {
      window.localStorage.setItem(studyKey(owner, DMV_CLEAR_GENERATION_KEY), String(value));
    }
  } catch {}
}

export function hasNewerClearGeneration(owner: string, observed: number | null): boolean {
  return (readClearGeneration(owner) ?? 0) > (observed ?? 0);
}

function parseQuestionState(value: unknown): DmvQuestionState {
  if (!value || typeof value !== "object") return { ...EMPTY_QUESTION_STATE };
  const record = value as Record<string, unknown>;
  const toCount = (input: unknown) => (typeof input === "number" && Number.isFinite(input) ? Math.max(0, Math.floor(input)) : 0);
  return {
    wrong: record.wrong === true,
    streak: toCount(record.streak),
    favorite: record.favorite === true,
    answered: toCount(record.answered),
    correct: toCount(record.correct),
    updatedAt: toCount(record.updatedAt),
  };
}

export function readQuestionStates(owner: string): DmvQuestionStates {
  try {
    const raw = window.localStorage.getItem(studyKey(owner, DMV_QUESTION_STATES_KEY));
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const states: DmvQuestionStates = {};
      for (const [key, value] of Object.entries(parsed)) {
        states[key] = parseQuestionState(value);
      }
      return states;
    }
  } catch {}
  return {};
}

export function saveQuestionStates(owner: string, states: DmvQuestionStates) {
  try {
    window.localStorage.setItem(studyKey(owner, DMV_QUESTION_STATES_KEY), JSON.stringify(states));
  } catch {}
}

export function recordAnswerInStates(states: DmvQuestionStates, id: string, correct: boolean): DmvQuestionStates {
  const current = states[id] ?? { ...EMPTY_QUESTION_STATE };
  const next: DmvQuestionState = {
    ...current,
    answered: current.answered + 1,
    correct: current.correct + (correct ? 1 : 0),
    updatedAt: Date.now(),
  };
  if (!correct) {
    next.wrong = true;
    next.streak = 0;
  } else if (current.wrong) {
    next.streak = current.streak + 1;
    if (next.streak >= 2) {
      next.wrong = false;
      next.streak = 0;
    }
  }
  return { ...states, [id]: next };
}

export function toggleFavoriteInStates(states: DmvQuestionStates, id: string): DmvQuestionStates {
  const current = states[id] ?? { ...EMPTY_QUESTION_STATE };
  return { ...states, [id]: { ...current, favorite: !current.favorite, updatedAt: Date.now() } };
}

// 练习会话快照：断点续练用，存本机 + 登录时同步到账号。
// 旧版只存计数（没有 questionIds），normalize 时会被判为无效自动忽略。
export type DmvPracticeSession = {
  questionIds: string[];
  currentIndex: number;
  selectedById: Record<string, number>;
  orderMode: string;
  countOption: string;
  savedAt: number;
};

export function normalizePracticeSession(raw: unknown): DmvPracticeSession | null {
  const toCount = (input: unknown) => (typeof input === "number" && Number.isFinite(input) ? Math.max(0, Math.floor(input)) : 0);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.questionIds) || !record.questionIds.every((id) => typeof id === "string") || record.questionIds.length === 0) return null;
  if (!record.selectedById || typeof record.selectedById !== "object" || Array.isArray(record.selectedById)) return null;
  return {
    questionIds: record.questionIds as string[],
    currentIndex: toCount(record.currentIndex),
    selectedById: record.selectedById as Record<string, number>,
    orderMode: typeof record.orderMode === "string" ? record.orderMode : "random",
    countOption: typeof record.countOption === "string" ? record.countOption : "20",
    savedAt: toCount(record.savedAt),
  };
}

export function practiceSessionAfterClear(session: DmvPracticeSession | null, clearedAt: number): DmvPracticeSession | null {
  return session && (clearedAt === 0 || session.savedAt > clearedAt) ? session : null;
}

export function readPracticeSession(owner: string): DmvPracticeSession | null {
  try {
    const raw = window.localStorage.getItem(studyKey(owner, DMV_PRACTICE_PROGRESS_KEY));
    return normalizePracticeSession(raw ? JSON.parse(raw) : null);
  } catch {
    return null;
  }
}

export function savePracticeSession(owner: string, session: DmvPracticeSession) {
  try {
    window.localStorage.setItem(studyKey(owner, DMV_PRACTICE_PROGRESS_KEY), JSON.stringify(session));
  } catch {}
}

export function clearPracticeSession(owner: string) {
  try {
    window.localStorage.removeItem(studyKey(owner, DMV_PRACTICE_PROGRESS_KEY));
  } catch {}
}

export function savePracticeResult(owner: string, result: { total: number; correct: number }) {
  try {
    window.localStorage.setItem(studyKey(owner, DMV_PRACTICE_RESULT_KEY), JSON.stringify({ ...result, finishedAt: new Date().toISOString() }));
  } catch {}
}

export function saveExamResult(owner: string, result: StoredExamResult) {
  try {
    window.localStorage.setItem(studyKey(owner, DMV_EXAM_RESULT_KEY), JSON.stringify(result));
  } catch {}
}

export function shuffleQuestions(questions: DmvQuestion[]) {
  const copy = [...questions];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}
