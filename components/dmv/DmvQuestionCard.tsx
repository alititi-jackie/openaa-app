"use client";

import { Star } from "lucide-react";
import { useDmvLang } from "@/components/dmv/DmvLanguage";
import { useDmvStudy } from "@/components/dmv/DmvStudy";
import { isRoadSignQuestion } from "@/features/dmv/questionPredicates";
import type { DmvQuestion } from "@/features/dmv/types";

type DmvQuestionCardProps = {
  question: DmvQuestion;
  index: number;
  categoryLabel?: string;
  selectedIndex?: number | null;
  revealAnswer?: boolean;
  feedbackMode?: "instant" | "selected";
  disabled?: boolean;
  onSelect?: (index: number) => void;
};

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export function DmvQuestionCard({
  question,
  index,
  categoryLabel,
  selectedIndex = null,
  revealAnswer = false,
  feedbackMode = "instant",
  disabled = false,
  onSelect,
}: DmvQuestionCardProps) {
  const { mode } = useDmvLang();
  const { states, toggleFavorite } = useDmvStudy();
  const isFavorite = states[question.id]?.favorite === true;

  const displayCategory = categoryLabel ?? question.category;
  const showRoadSignBadge = isRoadSignQuestion(question) && displayCategory !== "交通标志";
  const showInstantFeedback = feedbackMode === "instant";
  const selectedWrong = !revealAnswer && showInstantFeedback && selectedIndex !== null && selectedIndex !== question.correctAnswerIndex;
  const selectedCorrect = !revealAnswer && showInstantFeedback && selectedIndex !== null && selectedIndex === question.correctAnswerIndex;

  const englishPrimary = mode === "en" && Boolean(question.questionTextEn);
  const primaryQuestion = englishPrimary ? question.questionTextEn! : question.questionText;
  const secondaryQuestion = mode === "bi" ? question.questionTextEn : null;
  const primaryAnswer = englishPrimary ? question.correctAnswerEn ?? question.correctAnswer : question.correctAnswer;
  const primaryExplanation = englishPrimary ? question.explanationEn ?? question.explanation : question.explanation;
  const secondaryExplanation = mode === "bi" ? question.explanationEn : null;

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">第 {index + 1} 题</span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{displayCategory}</span>
        {showRoadSignBadge ? <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">标志题</span> : null}
        <button
          type="button"
          onClick={() => toggleFavorite(question.id)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? "取消收藏" : "收藏这道题"}
          className={`ml-auto grid h-8 w-8 place-items-center rounded-full border transition active:scale-95 ${
            isFavorite ? "border-amber-200 bg-amber-50 text-amber-500" : "border-slate-200 bg-white text-slate-400 hover:text-amber-500"
          }`}
        >
          <Star size={16} fill={isFavorite ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>

      <h2 className="mt-3 text-base font-black leading-7 text-slate-950">{primaryQuestion}</h2>
      {secondaryQuestion ? <p className="mt-1 text-sm font-semibold leading-6 text-slate-500">{secondaryQuestion}</p> : null}

      {question.imageUrl ? (
        <div className="mt-3 flex justify-center rounded-xl bg-slate-50 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={question.imageUrl} alt="DMV question visual" className="max-h-44 max-w-full object-contain" loading="lazy" />
        </div>
      ) : null}

      <div className="mt-4 grid gap-2">
        {question.options.map((option, optionIndex) => {
          const isCorrect = optionIndex === question.correctAnswerIndex;
          const isSelected = optionIndex === selectedIndex;
          const showState = revealAnswer || (showInstantFeedback && selectedIndex !== null);
          const stateClass =
            showState && isCorrect
              ? "border-green-200 bg-green-50 text-green-800"
              : showState && isSelected
                ? "border-red-200 bg-red-50 text-red-800"
                : !showInstantFeedback && isSelected
                  ? "border-blue-300 bg-blue-50 text-blue-800"
                  : "border-slate-200 bg-white text-slate-800";
          const primaryOption = englishPrimary ? question.optionsEn?.[optionIndex] ?? option : option;
          const secondaryOption = mode === "bi" ? question.optionsEn?.[optionIndex] ?? null : null;

          return (
            <button
              key={`${question.id}-${optionIndex}`}
              type="button"
              disabled={disabled || revealAnswer}
              onClick={() => onSelect?.(optionIndex)}
              className={`min-h-12 rounded-xl border px-3 py-3 text-left text-sm font-bold leading-6 transition active:scale-[0.99] disabled:cursor-default ${stateClass}`}
            >
              <span className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border border-current text-xs font-black opacity-70">
                  {OPTION_LETTERS[optionIndex] ?? optionIndex + 1}
                </span>
                <span className="flex-1">
                  {primaryOption}
                  {secondaryOption ? <span className="mt-0.5 block text-xs font-semibold leading-5 opacity-75">{secondaryOption}</span> : null}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {revealAnswer || (showInstantFeedback && selectedIndex !== null) ? (
        <div
          className={`mt-4 rounded-xl border p-3 text-sm leading-6 ${
            selectedWrong ? "border-red-100 bg-red-50 text-red-800" : "border-green-100 bg-green-50 text-green-800"
          }`}
        >
          {selectedCorrect ? <p className="font-black">回答正确！</p> : null}
          {selectedWrong ? <p className="font-black">回答错误</p> : null}
          <p className={selectedIndex !== null ? "mt-1 font-black" : "font-black"}>正确答案：{primaryAnswer}</p>
          {mode === "bi" && question.correctAnswerEn ? <p className="font-semibold opacity-80">Correct answer: {question.correctAnswerEn}</p> : null}
          {primaryExplanation ? <p className="mt-1">{primaryExplanation}</p> : null}
          {secondaryExplanation ? <p className="mt-1 font-semibold opacity-80">{secondaryExplanation}</p> : null}
        </div>
      ) : null}
    </article>
  );
}
