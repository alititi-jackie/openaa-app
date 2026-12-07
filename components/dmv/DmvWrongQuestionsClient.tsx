"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { HorizontalPillTabs } from "@/components/common/HorizontalPillTabs";
import { ProfilePostConfirmDialog } from "@/components/posts/ProfilePostConfirmDialog";
import { DmvFaqSection, DmvLearningDisclaimerCard, DmvSeoContentSection } from "@/components/dmv/DmvBottomSections";
import { DmvLanguageToggle, useDmvLang } from "@/components/dmv/DmvLanguage";
import { DmvLoginPrompt } from "@/components/dmv/DmvLoginPrompt";
import { DmvProgressBar } from "@/components/dmv/DmvProgressBar";
import { dmvBackLinkClassName } from "@/components/dmv/DmvBackLink";
import { DmvQuestionCard } from "@/components/dmv/DmvQuestionCard";
import { DmvStatCard } from "@/components/dmv/DmvStatCard";
import { useDmvStudy } from "@/components/dmv/DmvStudy";
import { dmvSeoContent } from "@/components/dmv/dmvSeoContent";
import { getDmvCategoryLabel } from "@/components/dmv/dmvCategoryLabels";
import { getDmvRoadSignQuestions, isRoadSignQuestion } from "@/features/dmv/questionPredicates";
import type { DmvQuestion } from "@/features/dmv/types";

type WrongPhase = "list" | "practice" | "done";
type WrongFilter = "all" | "signs";

const wrongQuestionsFaq = [
  {
    question: "错题本里的题从哪里来？",
    answer: "题库练习、随机练习、交通标志专项和模拟考试中答错的题，会自动加入错题本。",
  },
  {
    question: "错题会同步到我的账号吗？",
    answer: "会。本页是登录版，错题、收藏和练习进度都会同步到你的 OpenAA 账号，换手机、换电脑登录后接着复盘。",
  },
  {
    question: "答对错题后会自动移除吗？",
    answer: "错题要连续答对 2 次才会移出错题本，避免只是碰巧答对；中途再答错会重新计数。",
  },
];

export function DmvWrongQuestionsClient({ questions }: { questions: DmvQuestion[] }) {
  const { wrongIds, states, recordAnswer, clearWrong } = useDmvStudy();
  const [phase, setPhase] = useState<WrongPhase>("list");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [filter, setFilter] = useState<WrongFilter>("all");
  const [practiceQuestions, setPracticeQuestions] = useState<DmvQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedById, setSelectedById] = useState<Record<string, number>>({});
  const [result, setResult] = useState({ total: 0, correct: 0, wrong: 0 });
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const wrongQuestions = useMemo(() => {
    const idSet = new Set(wrongIds);
    return questions.filter((question) => idSet.has(question.id));
  }, [questions, wrongIds]);

  const signWrongCount = useMemo(() => getDmvRoadSignQuestions(wrongQuestions).length, [wrongQuestions]);
  const filteredWrongQuestions = useMemo(
    () => (filter === "signs" ? getDmvRoadSignQuestions(wrongQuestions) : wrongQuestions),
    [filter, wrongQuestions],
  );
  const currentQuestion = practiceQuestions[currentIndex];
  const answeredCount = Object.keys(selectedById).length;
  const correctCount = useMemo(
    () => practiceQuestions.filter((question) => selectedById[question.id] === question.correctAnswerIndex).length,
    [practiceQuestions, selectedById],
  );
  const wrongCount = answeredCount - correctCount;

  function startPracticeWith(list: DmvQuestion[]) {
    if (list.length === 0) return;
    setPracticeQuestions(list);
    setCurrentIndex(0);
    setSelectedById({});
    setResult({ total: 0, correct: 0, wrong: 0 });
    setPhase("practice");
  }

  function startPractice() {
    startPracticeWith(filteredWrongQuestions);
  }

  function selectAnswer(optionIndex: number) {
    if (!currentQuestion || selectedById[currentQuestion.id] !== undefined) return;
    const nextSelected = { ...selectedById, [currentQuestion.id]: optionIndex };
    setSelectedById(nextSelected);
    recordAnswer(currentQuestion.id, optionIndex === currentQuestion.correctAnswerIndex);
  }

  function finishPractice() {
    setResult({
      total: practiceQuestions.length,
      correct: correctCount,
      wrong: wrongCount,
    });
    setPhase("done");
  }

  function goNext() {
    if (!currentQuestion || selectedById[currentQuestion.id] === undefined) return;
    if (currentIndex >= practiceQuestions.length - 1) {
      finishPractice();
      return;
    }
    setCurrentIndex((value) => Math.min(practiceQuestions.length - 1, value + 1));
  }

  function confirmClearWrongQuestions() {
    setClearConfirmOpen(false);
    clearWrong();
    setPracticeQuestions([]);
    setSelectedById({});
    setResult({ total: 0, correct: 0, wrong: 0 });
    setPhase("list");
  }

  function backToList() {
    setPracticeQuestions([]);
    setSelectedById({});
    setCurrentIndex(0);
    setPhase("list");
  }

  if (phase === "practice" && currentQuestion) {
    const progress = ((currentIndex + 1) / practiceQuestions.length) * 100;
    const currentAnswered = selectedById[currentQuestion.id] !== undefined;

    return (
      <div className="space-y-4">
        <DmvProgressBar
          progress={progress}
          barClassName="bg-red-500"
          className="sticky top-14 z-20 rounded-2xl border border-slate-100 bg-white p-4 text-sm text-slate-600 shadow-sm"
          trackClassName="h-1.5 overflow-hidden rounded-full bg-slate-100"
          metaClassName="mt-3 flex flex-wrap items-center justify-between gap-2"
        >
            <span className="font-black text-slate-950">
              {currentIndex + 1} / {practiceQuestions.length}
            </span>
            <span>已答 {answeredCount} 题</span>
            <span>{filter === "signs" ? "交通标志错题" : "全部错题"}</span>
        </DmvProgressBar>

        <div className="flex justify-end">
          <DmvLanguageToggle />
        </div>

        <DmvQuestionCard
          question={currentQuestion}
          index={currentIndex}
          categoryLabel={getDmvCategoryLabel(currentQuestion.category)}
          selectedIndex={selectedById[currentQuestion.id] ?? null}
          onSelect={selectAnswer}
        />

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setCurrentIndex((value) => Math.max(0, value - 1))}
            disabled={currentIndex === 0}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 disabled:opacity-40"
          >
            上一题
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={!currentAnswered}
            className="min-h-11 rounded-xl bg-blue-600 px-4 py-2 text-sm font-black text-white disabled:bg-slate-300"
          >
            {currentIndex >= practiceQuestions.length - 1 ? "完成练习" : "下一题"}
          </button>
        </div>

        <div className="flex justify-center">
          <button type="button" onClick={backToList} className={dmvBackLinkClassName}>
            退出错题练习 / 返回错题列表
          </button>
        </div>
      </div>
    );
  }

  if (phase === "done") {
    const finalRate = result.total === 0 ? 0 : Math.round((result.correct / result.total) * 100);

    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black text-slate-950">错题练习完成</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            <DmvStatCard label="本次题数" value={result.total} tone="slate" />
            <DmvStatCard label="答对" value={result.correct} tone="green" />
            <DmvStatCard label="答错" value={result.wrong} tone="red" />
            <DmvStatCard label="正确率" value={`${finalRate}%`} tone="blue" />
          </div>
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm font-bold text-slate-600">当前剩余错题：{wrongIds.length} 道（连续答对 2 次才会移出）</p>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={startPractice} disabled={filteredWrongQuestions.length === 0} className="min-h-12 rounded-xl bg-blue-600 px-4 py-3 text-sm font-black text-white disabled:bg-slate-300">
            再练一次
          </button>
          <button type="button" onClick={backToList} className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700">
            返回错题列表
          </button>
          <Link href="/dmv/practice" className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-center text-sm font-black text-blue-700">
            去练习模式
          </Link>
          <Link href="/dmv/mock-test" className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-center text-sm font-black text-green-700">
            去模拟考试
          </Link>
        </div>

        <DmvLoginPrompt />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-black text-slate-950">错题本</h2>
          <DmvLanguageToggle />
        </div>
        {wrongQuestions.length > 0 || signWrongCount > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                startPracticeWith(wrongQuestions);
              }}
              className="block w-full transition active:scale-[0.98]"
            >
              <DmvStatCard label="错题总数" value={wrongQuestions.length} tone="red" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFilter("signs");
                if (signWrongCount > 0) {
                  startPracticeWith(getDmvRoadSignQuestions(wrongQuestions));
                }
              }}
              className="block w-full transition active:scale-[0.98]"
            >
              <DmvStatCard label="交通标志错题" value={signWrongCount} tone="amber" />
            </button>
          </div>
        ) : null}
      </section>

      {wrongQuestions.length === 0 ? (
        <EmptyWrongQuestions />
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <HorizontalPillTabs
              tabs={[
                { value: "all", label: "全部错题" },
                { value: "signs", label: "只看交通标志错题" },
              ]}
              activeValue={filter}
              ariaLabel="错题筛选"
              onChange={(value) => { setExpanded([]); setFilter(value as WrongFilter); }}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={startPractice}
                disabled={filteredWrongQuestions.length === 0}
                className="min-h-12 rounded-xl bg-blue-600 px-4 py-3 text-sm font-black text-white disabled:bg-slate-300"
              >
                开始错题练习
              </button>
              <button type="button" onClick={() => setClearConfirmOpen(true)} className="min-h-12 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-black text-red-700">
                清空错题本
              </button>
            </div>
          </section>

          {filteredWrongQuestions.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>复习错题 · {filteredWrongQuestions.length} 题</span>
                <button type="button" className="min-h-10 text-blue-700"
                  onClick={() => setExpanded(filteredWrongQuestions.every((q) => expanded.includes(q.id)) ? [] : filteredWrongQuestions.map((q) => q.id))}>
                  {filteredWrongQuestions.every((q) => expanded.includes(q.id)) ? "全部收起" : "全部展开"}
                </button>
              </div>
              {filteredWrongQuestions.map((question, index) => (
                <div key={question.id}>
                  {expanded.includes(question.id) ? (
                    <DmvQuestionCard question={question} index={index} categoryLabel={getDmvCategoryLabel(question.category)} revealAnswer disabled />
                  ) : (
                    <WrongQuestionPreview question={question} index={index} streak={states[question.id]?.streak ?? 0} />
                  )}
                  <button type="button" className="min-h-10 w-full text-sm font-bold text-blue-700"
                    aria-expanded={expanded.includes(question.id)}
                    onClick={() => setExpanded((ids) => ids.includes(question.id) ? ids.filter((id) => id !== question.id) : [...ids, question.id])}>
                    {expanded.includes(question.id) ? "收起答案" : "查看答案与解析"}
                  </button>
                </div>
              ))}
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-100 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
              当前筛选下没有错题。
            </section>
          )}
        </>
      )}

      <ProfilePostConfirmDialog
        open={clearConfirmOpen}
        title="确定清空错题本吗？"
        description="清空后这些错题会从错题本移除，账号里的记录也会同步清空；答题次数统计不受影响。"
        confirmLabel="清空"
        confirmTone="danger"
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={confirmClearWrongQuestions}
      />

      <DmvFaqSection items={wrongQuestionsFaq} />
      <DmvLearningDisclaimerCard />
      <DmvSeoContentSection {...dmvSeoContent.wrongQuestions} />
    </div>
  );
}

function EmptyWrongQuestions() {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-6 text-center text-sm leading-6 text-slate-600 shadow-sm">
      <h2 className="text-lg font-black text-slate-950">还没有错题</h2>
      <p className="mt-2">题库、练习模式或模拟考试中答错的题目，会加入错题本并同步到你的账号。</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Link href="/dmv/questions" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700">
          去题库练习
        </Link>
        <Link href="/dmv/practice" className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-black text-blue-700">
          去练习模式
        </Link>
        <Link href="/dmv/mock-test" className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm font-black text-green-700">
          去模拟考试
        </Link>
      </div>
    </section>
  );
}

function WrongQuestionPreview({ question, index, streak }: { question: DmvQuestion; index: number; streak: number }) {
  const { mode } = useDmvLang();
  const categoryLabel = getDmvCategoryLabel(question.category);

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-red-50 px-2.5 py-1 text-red-700">错题 {index + 1}</span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{categoryLabel}</span>
        {isRoadSignQuestion(question) && categoryLabel !== "交通标志" ? <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">标志题</span> : null}
        {streak === 1 ? <span className="rounded-full bg-green-50 px-2.5 py-1 text-green-700">再答对 1 次移出</span> : null}
      </div>
      <p className="mt-3 text-sm font-black leading-6 text-slate-950">{mode === "en" ? question.questionTextEn || question.questionText : question.questionText}</p>
      {mode === "bi" && question.questionTextEn && <p className="mt-1 text-sm text-slate-600">{question.questionTextEn}</p>}
      {question.imageUrl ? (
        <div className="mt-3 flex justify-center rounded-xl bg-slate-50 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={question.imageUrl} alt="DMV question visual" className="max-h-32 max-w-full object-contain" loading="lazy" />
        </div>
      ) : null}
    </article>
  );
}
