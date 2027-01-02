"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share2 } from "lucide-react";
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
import { ChannelHero } from "@/components/posts/ChannelHero";
import { DmvLanguageToggle } from "@/components/dmv/DmvLanguage";
import { DmvScoreShareDialog } from "@/components/dmv/DmvScoreShareDialog";
import { buildPracticeCardFields } from "@/components/dmv/dmvShareCard";
import { useDmvStudy } from "@/components/dmv/DmvStudy";
import { readPracticeSession, practiceSessionAfterClear, savePracticeResult, shuffleQuestions, type DmvPracticeSession } from "@/components/dmv/dmvStorage";
import { getDmvCategoryLabel } from "@/components/dmv/dmvCategoryLabels";
import type { DmvQuestion } from "@/features/dmv/types";

type PracticeMode = "setup" | "practice" | "done";
type OrderMode = "random" | "sequential";
type CountOption = "10" | "20" | "30" | "50" | "all";

const practiceFaq = [
  {
    question: "随机练习和顺序练习有什么区别？",
    answer: "随机练习适合查漏补缺，顺序练习适合系统刷完整题库。两种模式都会在答题后即时显示答案和解释。",
  },
  {
    question: "每次练多少题比较合适？",
    answer: "时间少时可以做 10 或 20 题，考前冲刺建议做 50 题或全部题目，并结合模拟考试检验节奏。",
  },
  {
    question: "答错的题会自动加入错题本吗？",
    answer: "会。答错的题会加入错题本，登录状态下会同步到你的 OpenAA 账号，换设备也能接着复盘；错题连续答对 2 次后自动移出。",
  },
];

export function DmvPracticeClient({ questions }: { questions: DmvQuestion[] }) {
  const { owner, recordAnswer, cloudPracticeSession, localResumeCutoff, practiceResumeReady, savePracticeSession } = useDmvStudy();
  const [mode, setMode] = useState<PracticeMode>("setup");
  const [orderMode, setOrderMode] = useState<OrderMode>("random");
  const [countOption, setCountOption] = useState<CountOption>("20");
  const [practiceQuestions, setPracticeQuestions] = useState<DmvQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedById, setSelectedById] = useState<Record<string, number>>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [finishedAt, setFinishedAt] = useState<Date | null>(null);
  const [localSession, setLocalSession] = useState<DmvPracticeSession | null>(null);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [autoNext, setAutoNext] = useState(false);
  const autoNextTimer = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLocalSession(readPracticeSession(owner));
      try {
        setAutoNext(window.localStorage.getItem("openaa_dmv_practice_auto_next") === "1");
      } catch {}
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (autoNextTimer.current) window.clearTimeout(autoNextTimer.current);
    };
  }, [owner]);

  // 断点续练候选：本机与账号两份快照取保存时间新的一份。
  const resumeCandidate = useMemo(() => {
    if (mode !== "setup" || resumeDismissed || !practiceResumeReady) return null;
    const local = practiceSessionAfterClear(localSession, localResumeCutoff);
    const best = !local ? cloudPracticeSession : !cloudPracticeSession ? local : cloudPracticeSession.savedAt > local.savedAt ? cloudPracticeSession : local;
    if (!best || best.questionIds.length === 0) return null;
    if (Object.keys(best.selectedById).length === 0 && best.currentIndex === 0) return null;
    return best;
  }, [mode, resumeDismissed, localSession, cloudPracticeSession, localResumeCutoff, practiceResumeReady]);

  // 练习进行中持续保存会话快照，关掉页面回来能接着练。
  useEffect(() => {
    if (mode !== "practice" || practiceQuestions.length === 0) return;
    savePracticeSession({
      questionIds: practiceQuestions.map((question) => question.id),
      currentIndex,
      selectedById,
      orderMode,
      countOption,
      savedAt: Date.now(),
    });
  }, [mode, practiceQuestions, currentIndex, selectedById, orderMode, countOption, savePracticeSession]);

  function resumePractice() {
    if (!resumeCandidate) return;
    const byId = new Map(questions.map((question) => [question.id, question]));
    const restored = resumeCandidate.questionIds.map((id) => byId.get(id)).filter((question): question is DmvQuestion => Boolean(question));
    if (restored.length === 0) {
      discardResume();
      return;
    }
    const restoredAnswers: Record<string, number> = {};
    for (const question of restored) {
      const value = resumeCandidate.selectedById[question.id];
      if (typeof value === "number") restoredAnswers[question.id] = value;
    }
    setPracticeQuestions(restored);
    setSelectedById(restoredAnswers);
    const firstUnanswered = restored.findIndex((question) => restoredAnswers[question.id] === undefined);
    setCurrentIndex(firstUnanswered >= 0 ? firstUnanswered : Math.min(resumeCandidate.currentIndex, restored.length - 1));
    setOrderMode(resumeCandidate.orderMode === "sequential" ? "sequential" : "random");
    setCountOption((["10", "20", "30", "50", "all"].includes(resumeCandidate.countOption) ? resumeCandidate.countOption : "20") as CountOption);
    setMode("practice");
  }

  function discardResume() {
    savePracticeSession(null);
    setLocalSession(null);
    setResumeDismissed(true);
  }

  function toggleAutoNext() {
    setAutoNext((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem("openaa_dmv_practice_auto_next", next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  const currentQuestion = practiceQuestions[currentIndex];
  const answeredCount = Object.keys(selectedById).length;
  const correctCount = useMemo(
    () => practiceQuestions.filter((question) => selectedById[question.id] === question.correctAnswerIndex).length,
    [practiceQuestions, selectedById],
  );
  const wrongCount = answeredCount - correctCount;
  const correctRate = answeredCount === 0 ? 0 : Math.round((correctCount / answeredCount) * 100);
  const currentAnswered = currentQuestion ? selectedById[currentQuestion.id] !== undefined : false;

  function buildPracticeQuestions() {
    const base = orderMode === "random" ? shuffleQuestions(questions) : [...questions].sort((a, b) => a.sortOrder - b.sortOrder);
    if (countOption === "all") return base;
    return base.slice(0, Number(countOption));
  }

  function startPractice() {
    savePracticeSession(null);
    setLocalSession(null);
    setResumeDismissed(true);
    const nextQuestions = buildPracticeQuestions();
    setPracticeQuestions(nextQuestions);
    setCurrentIndex(0);
    setSelectedById({});
    setFinishedAt(null);
    setMode(nextQuestions.length > 0 ? "practice" : "setup");
  }

  function selectAnswer(optionIndex: number) {
    if (!currentQuestion || selectedById[currentQuestion.id] !== undefined) return;
    const nextSelected = { ...selectedById, [currentQuestion.id]: optionIndex };
    setSelectedById(nextSelected);

    recordAnswer(currentQuestion.id, optionIndex === currentQuestion.correctAnswerIndex);

    if (autoNext && currentIndex < practiceQuestions.length - 1) {
      if (autoNextTimer.current) window.clearTimeout(autoNextTimer.current);
      autoNextTimer.current = window.setTimeout(() => {
        setCurrentIndex((value) => Math.min(practiceQuestions.length - 1, value + 1));
      }, 700);
    }
  }

  function goPrevious() {
    if (autoNextTimer.current) window.clearTimeout(autoNextTimer.current);
    setCurrentIndex((value) => Math.max(0, value - 1));
  }

  function goNext() {
    if (autoNextTimer.current) window.clearTimeout(autoNextTimer.current);
    if (!currentAnswered) return;
    if (currentIndex >= practiceQuestions.length - 1) {
      savePracticeResult(owner, { total: practiceQuestions.length, correct: correctCount });
      savePracticeSession(null);
      setLocalSession(null);
      setFinishedAt(new Date());
      setMode("done");
      return;
    }
    setCurrentIndex((value) => Math.min(practiceQuestions.length - 1, value + 1));
  }

  if (questions.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-100 bg-white p-6 text-sm leading-6 text-slate-600 shadow-sm">
        <h2 className="text-lg font-black text-slate-950">题库暂未导入</h2>
        <p className="mt-2">当前没有可练习的 DMV 题目。</p>
      </section>
    );
  }

  if (mode === "setup") {
    return (
      <div className="space-y-4">
        <DmvPracticeSetupHeader questionCount={questions.length} />

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold text-slate-500">题目语言</p>
          <DmvLanguageToggle />
        </div>

        {resumeCandidate ? (
          <section className="rounded-2xl border border-blue-100 bg-blue-50 p-4 shadow-sm">
            <p className="text-sm font-black text-blue-950">上次练习 · {resumeCandidate.orderMode === "sequential" ? "顺序练习" : "随机练习"}</p>
            <p className="mt-1 text-xs leading-5 text-blue-800">
              共 {resumeCandidate.questionIds.length} 题，已答 {Object.keys(resumeCandidate.selectedById).length} 题，可以接着上次的进度继续。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" onClick={resumePractice} className="min-h-11 rounded-xl bg-blue-600 px-4 py-2 text-sm font-black text-white">
                继续练习
              </button>
              <button type="button" onClick={discardResume} className="min-h-11 rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-black text-blue-700">
                放弃重练
              </button>
            </div>
          </section>
        ) : null}

        <section className="grid gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:grid-cols-2">
          <h2 className="font-black text-slate-900 sm:col-span-2">开始新的练习</h2>
          <label className="grid gap-1 text-sm font-bold text-slate-700">
            练习顺序
            <select
              value={orderMode}
              onChange={(event) => setOrderMode(event.target.value as OrderMode)}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            >
              <option value="random">随机练习</option>
              <option value="sequential">顺序练习</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold text-slate-700">
            本次题数
            <select
              value={countOption}
              onChange={(event) => setCountOption(event.target.value as CountOption)}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            >
              <option value="10">10 题</option>
              <option value="20">20 题</option>
              <option value="30">30 题</option>
              <option value="50">50 题</option>
              <option value="all">全部题目</option>
            </select>
          </label>
        </section>

        <button type="button" onClick={startPractice} className="min-h-12 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-black text-white">
          开始练习
        </button>

        <div className="grid grid-cols-2 gap-3">
          <Link href="/dmv/questions" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-black text-slate-700">
            查看题库
          </Link>
          <Link href="/dmv/sign-test" className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-center text-sm font-black text-amber-700">
            交通标志专项
          </Link>
        </div>

        <DmvFaqSection items={practiceFaq} />
        <DmvLearningDisclaimerCard />
        <DmvSeoContentSection {...dmvSeoContent.practice} />
      </div>
    );
  }

  if (mode === "done") {
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black text-slate-950">练习完成</h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <DmvStatCard label="正确" value={correctCount} tone="green" shadow={false} />
            <DmvStatCard label="错误" value={wrongCount} tone="red" shadow={false} />
            <DmvStatCard label="正确率" value={`${correctRate}%`} tone="blue" shadow={false} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" onClick={startPractice} className="min-h-12 rounded-xl bg-blue-600 px-4 py-3 text-sm font-black text-white">
              再来一次
            </button>
            <Link href="/dmv/wrong-questions" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-center text-sm font-black text-red-700">
              去错题练习
            </Link>
            <button type="button" onClick={() => setShareOpen(true)} className="col-span-2 min-h-12 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700">
              分享结果
            </button>
          </div>
        </section>

        <DmvScoreShareDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          correct={correctCount}
          total={practiceQuestions.length}
          {...buildPracticeCardFields("笔试练习成绩", { correct: correctCount, total: practiceQuestions.length, wrong: wrongCount }, finishedAt ?? new Date())}
        />

        <div className="flex justify-center">
          <button type="button" onClick={() => setMode("setup")} className={dmvBackLinkClassName}>
            退出练习
          </button>
        </div>
        <DmvLoginPrompt />
        <DmvResultDisclaimer text="本练习结果仅供学习参考，题目、解析和统计结果不代表 DMV 官方考试结果。正式考试规则、题目和要求请以 New York DMV 官方信息为准。" />
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <section className="rounded-2xl border border-slate-100 bg-white p-6 text-sm leading-6 text-slate-600 shadow-sm">
        <h2 className="text-lg font-black text-slate-950">题目加载异常</h2>
        <button type="button" onClick={() => setMode("setup")} className="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-sm font-black text-white">
          返回练习入口
        </button>
      </section>
    );
  }

  const progress = ((currentIndex + 1) / practiceQuestions.length) * 100;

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
            {currentIndex + 1} / {practiceQuestions.length}
          </span>
          <span>已答 {answeredCount} 题</span>
          <span>
            {orderMode === "random" ? "随机练习" : "顺序练习"} · {countOption === "all" ? "全部题目" : `${countOption} 题`}
          </span>
      </DmvProgressBar>

      <div className="space-y-4 px-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={toggleAutoNext}
            className={`min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-black ${autoNext ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}
          >
            自动下一题 {autoNext ? "开" : "关"}
          </button>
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
            onClick={goPrevious}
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
          <button type="button" onClick={() => setMode("setup")} className={dmvBackLinkClassName}>
            退出练习
          </button>
        </div>
      </div>
    </div>
  );
}

function DmvPracticeSetupHeader({ questionCount }: { questionCount: number }) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <DetailBackButton fallbackHref="/dmv" />
        <div className="flex items-center gap-2">
          <PageShareButton
            path="/dmv/practice"
            title="随机 / 顺序 DMV 中文练习"
            text="使用完整题库练习：随机或顺序；支持选择题数。"
            label={
              <span className="inline-flex items-center gap-1.5">
                <Share2 size={15} aria-hidden="true" />
                分享
              </span>
            }
          />
        </div>
      </div>
      <ChannelHero title="随机 / 顺序 DMV 中文练习" description="使用完整题库练习：随机或顺序；支持选择题数。" />
      <p className="text-xs font-bold text-slate-400">当前题库：{questionCount} 题</p>
      <DmvHorizontalNav activeValue="practice" />
    </>
  );
}

function DmvResultDisclaimer({ text }: { text: string }) {
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 shadow-sm">
      <h2 className="text-base font-black text-amber-950">免责声明</h2>
      <p className="mt-2">{text}</p>
    </section>
  );
}
