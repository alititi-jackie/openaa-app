"use client";

import type { DmvQuestion } from "@/features/dmv/types";

export const DMV_WRONG_KEY = "openaa_dmv_wrong_question_ids";
export const DMV_PRACTICE_PROGRESS_KEY = "openaa_dmv_practice_progress";
export const DMV_PRACTICE_RESULT_KEY = "openaa_dmv_practice_result";
export const DMV_EXAM_RESULT_KEY = "openaa_dmv_exam_result";
export const DMV_QUESTION_STATES_KEY = "openaa_dmv_question_states_v1";

export type StoredExamResult = {
  total: number;
  correct: number;
  signCorrect: number;
  passed: boolean;
  finishedAt: string;
};

// 每道题的学习状态：错题回炉规则在 recordAnswerInStates 里——
// 答错进错题本；错题要连续答对 2 次才移出。
export type DmvQuestionState = {
  wrong: boolean;
  streak: number;
  favorite: boolean;
  answered: number;
  correct: number;
};

export type DmvQuestionStates = Record<string, DmvQuestionState>;

export const EMPTY_QUESTION_STATE: DmvQuestionState = { wrong: false, streak: 0, favorite: false, answered: 0, correct: 0 };

export function readWrongQuestionIds() {
  try {
    const raw = window.localStorage.getItem(DMV_WRONG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveWrongQuestionIds(ids: string[]) {
  try {
    window.localStorage.setItem(DMV_WRONG_KEY, JSON.stringify([...new Set(ids)]));
  } catch {}
}

export function addWrongQuestion(id: string) {
  saveWrongQuestionIds([...readWrongQuestionIds(), id]);
}

export function removeWrongQuestion(id: string) {
  saveWrongQuestionIds(readWrongQuestionIds().filter((value) => value !== id));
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
  };
}

export function readQuestionStates(): DmvQuestionStates {
  try {
    const raw = window.localStorage.getItem(DMV_QUESTION_STATES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const states: DmvQuestionStates = {};
      for (const [key, value] of Object.entries(parsed)) {
        states[key] = parseQuestionState(value);
      }
      return states;
    }
  } catch {}
  // 首次升级：把旧错题本迁移成新状态表
  const seeded: DmvQuestionStates = {};
  for (const id of readWrongQuestionIds()) {
    seeded[id] = { ...EMPTY_QUESTION_STATE, wrong: true, answered: 1 };
  }
  return seeded;
}

export function saveQuestionStates(states: DmvQuestionStates) {
  try {
    window.localStorage.setItem(DMV_QUESTION_STATES_KEY, JSON.stringify(states));
  } catch {}
  // 旧错题本 key 保持同步，老代码/外部读取仍然准确
  saveWrongQuestionIds(Object.entries(states).filter(([, state]) => state.wrong).map(([id]) => id));
}

export function recordAnswerInStates(states: DmvQuestionStates, id: string, correct: boolean): DmvQuestionStates {
  const current = states[id] ?? { ...EMPTY_QUESTION_STATE };
  const next: DmvQuestionState = {
    ...current,
    answered: current.answered + 1,
    correct: current.correct + (correct ? 1 : 0),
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
  return { ...states, [id]: { ...current, favorite: !current.favorite } };
}

export function savePracticeProgress(progress: { currentIndex: number; total: number; answered: number; correct: number }) {
  try {
    window.localStorage.setItem(DMV_PRACTICE_PROGRESS_KEY, JSON.stringify({ ...progress, updatedAt: new Date().toISOString() }));
  } catch {}
}

export function savePracticeResult(result: { total: number; correct: number }) {
  try {
    window.localStorage.setItem(DMV_PRACTICE_RESULT_KEY, JSON.stringify({ ...result, finishedAt: new Date().toISOString() }));
  } catch {}
}

export function saveExamResult(result: StoredExamResult) {
  try {
    window.localStorage.setItem(DMV_EXAM_RESULT_KEY, JSON.stringify(result));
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
