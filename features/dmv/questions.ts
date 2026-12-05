import "server-only";

import auditedQuestionBank from "@/data/dmv/openaa-ny-dmv-questions-v1.json";
import { isRoadSignCategory } from "./questionPredicates";
import type { DmvQuestion, DmvQuestionBank } from "./types";

type AuditedEnglish = {
  question: string;
  choices: string[];
  explanation: string;
};

type AuditedQuestion = {
  id: number;
  conceptId?: string | null;
  category: string;
  question: string;
  image?: string | null;
  options: string[];
  answerIndex: number;
  answerText: string;
  explanation?: string | null;
  difficulty?: string | null;
  tags?: string[];
  english?: AuditedEnglish | null;
};

const defaultDisclaimer = "OpenAA 纽约 DMV 中文练习题库仅供学习参考，实际考试内容以 New York DMV 官方资料为准。";

// 题库唯一数据源是仓库内的审计版 JSON 文件（data/dmv/）。
// 不要再从数据库读题：2026-12-04 起 dmv_questions 的 NY 行已清空，文件为准。
export async function getDmvQuestionBank(): Promise<DmvQuestionBank> {
  const meta = auditedQuestionBank._meta;
  const questions = (auditedQuestionBank.questions as AuditedQuestion[]).map(mapAuditedQuestion);

  return {
    questions,
    source: questions.length > 0 ? "audited_json" : "empty",
    sourceVersion: meta.version ?? null,
    disclaimer: meta.disclaimer || defaultDisclaimer,
  };
}

function mapAuditedQuestion(question: AuditedQuestion): DmvQuestion {
  const english = question.english ?? null;
  const optionsEn = english && english.choices.length === question.options.length ? english.choices : null;

  return {
    id: `legacy-${question.id}`,
    legacyId: String(question.id),
    conceptId: question.conceptId ?? null,
    category: question.category,
    questionText: question.question,
    questionTextEn: english?.question ?? null,
    imageUrl: question.image ?? null,
    options: question.options,
    optionsEn,
    correctAnswerIndex: question.answerIndex,
    correctAnswer: question.answerText,
    correctAnswerEn: optionsEn ? optionsEn[question.answerIndex] ?? null : null,
    explanation: question.explanation ?? null,
    explanationEn: english?.explanation ?? null,
    difficulty: question.difficulty ?? null,
    tags: question.tags ?? [],
    isRoadSign: isRoadSignCategory(question.category, question.tags ?? []),
    sortOrder: question.id,
  };
}
