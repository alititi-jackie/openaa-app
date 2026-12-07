import type { DmvQuestion } from "./types";
import { isRoadSignQuestion } from "./questionPredicates";

export const examSize = 20;
export const passCorrectCount = 14;
export const passSignCorrectCount = 2;

export function buildResult(questions: DmvQuestion[], answers: Record<string, number>) {
  const correct = questions.filter((question) => answers[question.id] === question.correctAnswerIndex).length;
  const groups = new Map<string, { category: string; total: number; correct: number }>();
  for (const question of questions) {
    const category = isRoadSignQuestion(question) ? "traffic-signs" : question.category;
    const group = groups.get(category) ?? { category, total: 0, correct: 0 };
    group.total++;
    if (answers[question.id] === question.correctAnswerIndex) group.correct++;
    groups.set(category, group);
  }
  const signs = groups.get("traffic-signs");
  const signCorrect = signs?.correct ?? 0;
  const unanswered = questions.filter((question) => answers[question.id] === undefined).length;
  const wrong = Math.max(0, questions.length - correct - unanswered);
  return {
    total: questions.length,
    correct,
    wrong,
    unanswered,
    correctRate: questions.length === 0 ? 0 : Math.round((correct / questions.length) * 100),
    signTotal: signs?.total ?? 0,
    categoryResults: [...groups.values()].sort((a, b) => b.total - a.total),
    signCorrect,
    passed: questions.length === examSize && correct >= passCorrectCount && signCorrect >= passSignCorrectCount,
  };
}
