"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { ProfilePostConfirmDialog } from "@/components/posts/ProfilePostConfirmDialog";
import { DetailBackButton } from "@/components/common/DetailBackButton";
import { PageShareButton } from "@/components/common/PageShareButton";
import { DmvFaqSection, DmvLearningDisclaimerCard, DmvSeoContentSection } from "@/components/dmv/DmvBottomSections";
import { DmvHorizontalNav } from "@/components/dmv/DmvHorizontalNav";
import { DmvLoginPrompt } from "@/components/dmv/DmvLoginPrompt";
import { DmvProgressBar } from "@/components/dmv/DmvProgressBar";
import { dmvBackLinkClassName } from "@/components/dmv/DmvBackLink";
import { DmvQuestionCard } from "@/components/dmv/DmvQuestionCard";
import { DmvStatCard } from "@/components/dmv/DmvStatCard";
import { dmvSeoContent } from "@/components/dmv/dmvSeoContent";
import { DetailShareCard } from "@/components/posts/DetailShareCard";
import { ChannelHero } from "@/components/posts/ChannelHero";
import { DmvLanguageToggle } from "@/components/dmv/DmvLanguage";
import { useDmvStudy } from "@/components/dmv/DmvStudy";
import { saveExamResult, shuffleQuestions } from "@/components/dmv/dmvStorage";
import { getDmvCategoryLabel } from "@/components/dmv/dmvCategoryLabels";
import { getDmvRoadSignQuestions, isRoadSignQuestion } from "@/features/dmv/questionPredicates";
import type { DmvQuestion } from "@/features/dmv/types";

const examSize = 20;
const examSignCount = 4;
const passCorrectCount = 14;
const passSignCorrectCount = 2;

const mockTestFaq = [
  {
    question: "模拟考试的通过标准是什么？",
    answer: "本页按纽约 DMV Permit 常见规则模拟：20 题中至少答对 14 题，交通标志题至少答对 2 题。",
  },
  {
    question: "模拟考试会显示正确答案吗？",
    answer: "考试过程中不显示正确答案，提交后会显示结果和答题详情，方便复盘。",
  },
  {
    question: "模拟考试结果会保存吗？",
    answer: "会。每次模拟考试的成绩会保存到你的 OpenAA 账号，可以在学习统计页查看历史成绩和通过率评估。",
  },
];

type MockPhase = "intro" | "exam" | "result";

export function DmvMockTestClient({ questions }: { questions: DmvQuestion[] }) {
  const { recordAnswer, recordExamAttempt } = useDmvStudy();
  const [phase, setPhase] = useState<MockPhase>("intro");
  const [examQuestions, setExamQuestions] = useState<DmvQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitWarning, setSubmitWarning] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const detailsRef = useRef<HTMLElement | null>(null);
  const submittingRef = useRef(false);

  const currentQuestion = examQuestions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = Math.max(0, examQuestions.length - answeredCount);
  const result = useMemo(() => buildResult(examQuestions, answers), [answers, examQuestions]);
  const categoryResults = useMemo(() => {
    const byCategory = new Map<string, { total: number; correct: number }>();
    for (const question of examQuestions) {
      const entry = byCategory.get(question.category) ?? { total: 0, correct: 0 };
      entry.total += 1;
      if (answers[question.id] === question.correctAnswerIndex) entry.correct += 1;
      byCategory.set(question.category, entry);
    }
    return [...byCategory.entries()]
      .map(([category, value]) => ({ category, total: value.total, correct: value.correct }))
      .sort((a, b) => b.total - a.total);
  }, [answers, examQuestions]);

  function startExam() {
    submittingRef.current = false;
    const nextExam = buildExam(questions);
    setExamQuestions(nextExam);
    setAnswers({});
    setCurrentIndex(0);
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setSubmitWarning("");
    setShareMessage("");
    setDetailsExpanded(false);
    setPhase(nextExam.length > 0 ? "exam" : "intro");
  }

  function selectAnswer(optionIndex: number) {
    if (!currentQuestion) return;
    setAnswers((current) => ({ ...current, [currentQuestion.id]: optionIndex }));
    setSubmitWarning("");
  }

  useEffect(() => {
    if (phase !== "exam" || !startedAt) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, startedAt]);

  function requestSubmit() {
    if (unansweredCount > 0 && submitWarning === "") {
      setSubmitWarning(`还有 ${unansweredCount} 道题未作答。可以补全后再提交，也可以直接交卷。`);
      return;
    }
    setConfirmOpen(true);
  }

  function submitExam() {
    // 防连点：确认键被快速点两次时，成绩和答题记录只能记一次。
    if (submittingRef.current) return;
    submittingRef.current = true;
    setConfirmOpen(false);

    for (const question of examQuestions) {
      recordAnswer(question.id, answers[question.id] === question.correctAnswerIndex);
    }

    const elapsed = startedAt ? Math.max(0, Math.round((Date.now() - startedAt) / 1000)) : 0;
    setElapsedSeconds(elapsed);
    saveExamResult({ total: result.total, correct: result.correct, signCorrect: result.signCorrect, passed: result.passed, finishedAt: new Date().toISOString() });
    recordExamAttempt({
      total: result.total,
      correct: result.correct,
      signCorrect: result.signCorrect,
      signTotal: result.signTotal,
      passed: result.passed,
      durationSeconds: elapsed,
    });
    setDetailsExpanded(false);
    setPhase("result");
  }

  async function shareResult() {
    const text = `我在 OpenAA DMV 模拟考试中答对 ${result.correct}/${result.total} 题，交通标志 ${result.signCorrect}/${result.signTotal}，${result.passed ? "通过" : "继续练习"}。`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "OpenAA DMV 模拟考试", text });
        return;
      } catch {}
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setShareMessage("考试结果已复制");
        window.setTimeout(() => setShareMessage(""), 1800);
      } catch {
        setShareMessage("暂时无法复制");
      }
    }
  }

  function scrollToDetails() {
    window.setTimeout(() => detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  function toggleDetails() {
    setDetailsExpanded((current) => {
      const next = !current;
      if (next) {
        scrollToDetails();
      }
      return next;
    });
  }

  if (questions.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-100 bg-white p-6 text-sm leading-6 text-slate-600 shadow-sm">
        <h2 className="text-lg font-black text-slate-950">题库暂未导入</h2>
        <p className="mt-2">当前没有可用于模拟考试的 DMV 题目。</p>
      </section>
    );
  }

  if (phase === "intro") {
    return (
      <div className="space-y-4">
        <DmvMockIntroHeader />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold text-slate-500">题目语言</p>
          <DmvLanguageToggle />
        </div>
        <MockIntroInstructions onStartExam={startExam} />
        <MockStudyGuide />
        <DmvFaqSection items={mockTestFaq} />
        <DmvLearningDisclaimerCard />
        <DmvSeoContentSection {...dmvSeoContent.mockTest} />
      </div>
    );
  }

  if (phase === "exam" && currentQuestion) {
    const progress = ((currentIndex + 1) / examQuestions.length) * 100;
    const currentSignCount = getDmvRoadSignQuestions(examQuestions).length;

    return (
      <div className="-mx-4 -mt-4 space-y-4">
        <DmvProgressBar
          progress={progress}
          barClassName="bg-blue-600"
          className="sticky top-[69px] z-20 border-b border-slate-100 bg-white px-4 pb-2 text-sm text-slate-600 shadow-sm"
          trackClassName="h-1.5 overflow-hidden bg-slate-100"
          metaClassName="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1"
        >
            <span className="font-black text-slate-950">
              {currentIndex + 1} / {examQuestions.length}
            </span>
            <span>已答 {answeredCount} 题</span>
            <span>用时 {formatDuration(elapsedSeconds)}</span>
            <span>标志题 {currentSignCount} 道</span>
        </DmvProgressBar>

        <div className="space-y-4 px-4">
          <div className="flex justify-end">
            <DmvLanguageToggle />
          </div>
          <DmvQuestionCard
            question={currentQuestion}
            index={currentIndex}
            categoryLabel={getDmvCategoryLabel(currentQuestion.category)}
            selectedIndex={answers[currentQuestion.id] ?? null}
            feedbackMode="selected"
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
          {currentIndex < examQuestions.length - 1 ? (
            <button type="button" onClick={() => setCurrentIndex((value) => Math.min(examQuestions.length - 1, value + 1))} className="min-h-11 rounded-xl bg-blue-600 px-4 py-2 text-sm font-black text-white">
              下一题
            </button>
          ) : (
            <button type="button" onClick={requestSubmit} className="min-h-11 rounded-xl bg-green-600 px-4 py-2 text-sm font-black text-white">
              提交考试
            </button>
          )}
        </div>

        <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-black text-slate-500">题目概览</p>
            <div className="flex gap-2">
              {unansweredCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextIndex = examQuestions.findIndex((question) => answers[question.id] === undefined);
                    if (nextIndex >= 0) setCurrentIndex(nextIndex);
                  }}
                  className="min-h-8 rounded-full border border-amber-200 bg-amber-50 px-3 text-xs font-black text-amber-700"
                >
                  下一未答题
                </button>
              ) : null}
              <button type="button" onClick={startExam} className="min-h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-black text-slate-600">
                重新组卷
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {examQuestions.map((question, index) => (
              <button
                key={question.id}
                type="button"
                onClick={() => setCurrentIndex(index)}
                className={`grid h-9 w-9 place-items-center rounded-full text-xs font-black ${
                  index === currentIndex
                    ? "bg-blue-600 text-white"
                    : answers[question.id] !== undefined
                      ? "bg-blue-100 text-blue-700"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </section>

        {submitWarning ? <p className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm font-bold text-amber-800">{submitWarning}</p> : null}

        <div className="flex justify-center">
          <Link href="/dmv" className={dmvBackLinkClassName}>
            退出考试
          </Link>
        </div>
        </div>

        <ProfilePostConfirmDialog
          open={confirmOpen}
          title="确认提交考试？"
          description={`已答 ${answeredCount} 题${unansweredCount > 0 ? `，还有 ${unansweredCount} 题未作答` : ""}。提交后会显示成绩，未答的题会计入错题本。`}
          confirmLabel="提交"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={submitExam}
        />
      </div>
    );
  }

  const correctStandardPassed = result.correct >= passCorrectCount;
  const signStandardPassed = result.signCorrect >= passSignCorrectCount;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <section className={`rounded-2xl border p-4 text-left ${result.passed ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
          <p className="text-xs font-bold text-slate-500">本次考试用时：{formatDuration(elapsedSeconds)}</p>
          <h2 className={`mt-2 flex items-center justify-center gap-2 text-2xl font-black ${result.passed ? "text-green-900" : "text-red-900"}`}>
            <span aria-hidden="true">{result.passed ? "✅" : "❗"}</span>
            <span>{result.passed ? "模拟考试通过" : "未通过，请继续练习"}</span>
          </h2>
          <div className="mt-3 space-y-0.5 text-center text-sm font-bold leading-5 text-slate-700">
            <p>
              答对 {result.correct} / {result.total} 题
            </p>
            <p>
              交通标志答对 {result.signCorrect} / {result.signTotal} 题
            </p>
          </div>
          <div className="mt-3 font-bold leading-6 text-slate-700">
            <h3 className="font-black text-slate-950">通过标准</h3>
            <p className="mt-1 text-xs text-slate-500">
              20题中至少答对14题：当前 {result.correct} 题 <span aria-hidden="true">{correctStandardPassed ? "✅" : "❌"}</span>
            </p>
            <p className="text-xs text-slate-500">
              4道交通标志题至少答对2题：当前 {result.signCorrect} 题 <span aria-hidden="true">{signStandardPassed ? "✅" : "❌"}</span>
            </p>
          </div>
        </section>

        <section className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <DmvStatCard label="正确" value={result.correct} tone="green" />
          <DmvStatCard label="错误" value={result.wrong} tone="red" />
          <DmvStatCard label="未答" value={result.unanswered} tone="slate" />
          <DmvStatCard label="正确率" value={`${result.correctRate}%`} tone="blue" />
        </section>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={startExam} className="min-h-12 rounded-xl bg-blue-600 px-4 py-3 text-sm font-black text-white">
            再考一次
          </button>
          <Link href="/dmv/wrong-questions" className="grid min-h-12 place-items-center rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-center text-sm font-black text-red-700">
            去错题练习
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-black text-slate-950">分类成绩</h3>
        <div className="mt-3 space-y-2">
          {categoryResults.map((item) => (
            <div key={item.category} className="flex items-center justify-between gap-3 text-sm">
              <span className="font-bold text-slate-600">{getDmvCategoryLabel(item.category)}</span>
              <span className="font-black text-slate-950">
                {item.correct}/{item.total} · {Math.round((item.correct / Math.max(1, item.total)) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-center">
        <Link href="/dmv" className={dmvBackLinkClassName}>
          退出考试
        </Link>
      </div>

      <div>
        <DetailShareCard
          path="/dmv/mock-test"
          title="OpenAA DMV 模拟考试结果"
          text={`我在 OpenAA DMV 模拟考试中答对 ${result.correct}/${result.total} 题，交通标志 ${result.signCorrect}/${result.signTotal}，${result.passed ? "通过" : "继续练习"}。`}
          hint="分享这次模拟考试结果"
          onClick={shareResult}
        />
        {shareMessage ? <p className="mt-2 text-center text-xs font-bold text-blue-600">{shareMessage}</p> : null}
      </div>

      <DmvLoginPrompt />

      <section ref={detailsRef} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <button type="button" onClick={toggleDetails} className="flex w-full items-center justify-between gap-3 text-left font-black text-slate-950">
          <span>答题详情</span>
          <span aria-hidden="true">{detailsExpanded ? "↑" : "↓"}</span>
        </button>
        {detailsExpanded ? (
          <div className="mt-3 space-y-3">
            {examQuestions.map((question, index) => {
              const selectedIndex = answers[question.id] ?? null;
              const isCorrect = selectedIndex === question.correctAnswerIndex;
              const categoryLabel = getDmvCategoryLabel(question.category);
              return (
                <article
                  key={question.id}
                  className={`rounded-2xl border bg-white p-4 shadow-sm ${isCorrect ? "border-green-100" : selectedIndex === null ? "border-slate-100" : "border-red-100"}`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">第 {index + 1} 题</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{categoryLabel}</span>
                    {isRoadSignQuestion(question) && categoryLabel !== "交通标志" ? <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">标志题</span> : null}
                  </div>
                  <p className="mt-3 text-sm font-black leading-6 text-slate-950">{question.questionText}</p>
                  {question.imageUrl ? (
                    <div className="mt-3 flex justify-center rounded-xl bg-slate-50 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={question.imageUrl} alt="DMV question visual" className="max-h-36 max-w-full object-contain" loading="lazy" />
                    </div>
                  ) : null}
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                    <p className={isCorrect ? "font-black text-green-700" : "font-black text-red-600"}>
                      用户答案：{selectedIndex === null ? "未作答" : question.options[selectedIndex]}
                    </p>
                    <p className="mt-1 font-black text-green-700">正确答案：{question.correctAnswer}</p>
                    {question.explanation ? <p className="mt-1">{question.explanation}</p> : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>

      <DmvResultDisclaimer text="本模拟考试结果仅供学习参考，不代表 DMV 官方考试结果。正式考试规则、题目数量、通过标准和考试要求请以 New York DMV 官方信息为准。" />
    </div>
  );
}

function DmvMockIntroHeader() {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <DetailBackButton fallbackHref="/dmv" />
        <div className="flex items-center gap-2">
          <PageShareButton
            path="/dmv/mock-test"
            title="纽约 DMV 模拟考试"
            text="纽约 DMV Permit 模拟考试。"
            label={
              <span className="inline-flex items-center gap-1.5">
                <Share2 size={15} aria-hidden="true" />
                分享
              </span>
            }
          />
        </div>
      </div>
      <ChannelHero title="纽约 DMV 模拟考试" />
      <DmvHorizontalNav activeValue="mock-test" />
    </>
  );
}

function MockIntroInstructions({ onStartExam }: { onStartExam: () => void }) {
  return (
    <section className="rounded-2xl border border-blue-100 bg-gradient-to-b from-blue-50 to-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-xl font-black text-zinc-900">
        <span className="text-xl" aria-hidden="true">
          📝
        </span>
        模拟考试说明
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">
        这是接近真实 NY DMV Permit 的 Practice Test 场景：20 题考试、14 题及格、交通标志至少答对 2 题。适合纽约华人、新移民、留学生考前冲刺。
      </p>
      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-2 text-sm text-zinc-700">
          <span>📋</span>
          <span>总共 20 道题目</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-zinc-700">
          <span>🚦</span>
          <span>包含 4 道交通标志题</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-zinc-700">
          <span>✅</span>
          <span>答对 14 题以上才能通过</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-zinc-700">
          <span>⚠️</span>
          <span>交通标志题至少答对 2 道</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-zinc-700">
          <span>🔇</span>
          <span>作答时不显示正确答案</span>
        </div>
      </div>
      <button type="button" onClick={onStartExam} className="mt-5 w-full rounded-2xl bg-blue-600 py-4 text-base font-bold text-white shadow-sm active:scale-[0.98]">
        开始考试
      </button>
    </section>
  );
}

function MockStudyGuide() {
  return (
    <section className="mt-4 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
      <h2 className="text-base font-bold text-zinc-900">如何使用模拟考试提升通过率？</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-700">
        <li>先做 Practice Test 巩固 Permit 基础</li>
        <li>再做本页模拟考试检验速度与正确率</li>
        <li>最后回到错题和 Road Signs 专项复习</li>
      </ul>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Link href="/dmv/practice" className="rounded-full bg-blue-50 px-3 py-1.5 font-medium text-blue-700">
          返回练习页
        </Link>
        <Link href="/dmv/questions" className="rounded-full bg-zinc-100 px-3 py-1.5 font-medium text-zinc-700">
          查看题库
        </Link>
        <Link href="/dmv/sign-test" className="rounded-full bg-orange-50 px-3 py-1.5 font-medium text-orange-700">
          交通标志专项
        </Link>
      </div>
    </section>
  );
}

function buildExam(questions: DmvQuestion[]) {
  const roadSignQuestions = getDmvRoadSignQuestions(questions);
  const roadSignIds = new Set(roadSignQuestions.map((question) => question.id));
  const signs = shuffleQuestions(roadSignQuestions).slice(0, examSignCount);
  const others = shuffleQuestions(questions.filter((question) => !roadSignIds.has(question.id))).slice(0, Math.max(0, examSize - signs.length));
  return shuffleQuestions([...signs, ...others]).slice(0, examSize);
}

function buildResult(questions: DmvQuestion[], answers: Record<string, number>) {
  const correct = questions.filter((question) => answers[question.id] === question.correctAnswerIndex).length;
  const signQuestions = getDmvRoadSignQuestions(questions);
  const signCorrect = signQuestions.filter((question) => answers[question.id] === question.correctAnswerIndex).length;
  const unanswered = questions.filter((question) => answers[question.id] === undefined).length;
  const wrong = Math.max(0, questions.length - correct - unanswered);
  return {
    total: questions.length,
    correct,
    wrong,
    unanswered,
    correctRate: questions.length === 0 ? 0 : Math.round((correct / questions.length) * 100),
    signTotal: signQuestions.length,
    signCorrect,
    passed: questions.length === examSize && correct >= passCorrectCount && signCorrect >= passSignCorrectCount,
  };
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} 秒`;
  return `${minutes}分${rest}秒`;
}

function DmvResultDisclaimer({ text }: { text: string }) {
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 shadow-sm">
      <h2 className="text-base font-black text-amber-950">免责声明</h2>
      <p className="mt-2">{text}</p>
    </section>
  );
}
