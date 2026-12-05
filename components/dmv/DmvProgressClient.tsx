"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DetailBackButton } from "@/components/common/DetailBackButton";
import { DmvHorizontalNav } from "@/components/dmv/DmvHorizontalNav";
import { DmvStatCard } from "@/components/dmv/DmvStatCard";
import { ProfilePostConfirmDialog } from "@/components/posts/ProfilePostConfirmDialog";
import { useDmvStudy } from "@/components/dmv/DmvStudy";
import { getDmvCategoryLabel } from "@/components/dmv/dmvCategoryLabels";
import type { DmvQuestion } from "@/features/dmv/types";

type ExamAttempt = {
  id: string;
  total: number;
  correct: number;
  signCorrect: number;
  signTotal: number;
  passed: boolean;
  durationSeconds: number;
  createdAt: string;
};

export function DmvProgressClient({ questions }: { questions: DmvQuestion[] }) {
  const { states, wrongIds, favoriteIds, ready, clearAllData } = useDmvStudy();
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [attemptsLoaded, setAttemptsLoaded] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dmv/attempts", { credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : { attempts: [] }))
      .then((data) => {
        if (!cancelled) {
          setAttempts(Array.isArray(data.attempts) ? data.attempts : []);
          setAttemptsLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setAttemptsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const answeredEntries = Object.entries(states).filter(([, state]) => state.answered > 0);
    const totalAnswered = answeredEntries.reduce((sum, [, state]) => sum + state.answered, 0);
    const totalCorrect = answeredEntries.reduce((sum, [, state]) => sum + state.correct, 0);
    const accuracy = totalAnswered === 0 ? 0 : Math.round((totalCorrect / totalAnswered) * 100);
    return {
      uniqueAnswered: answeredEntries.length,
      totalAnswered,
      totalCorrect,
      accuracy,
    };
  }, [states]);

  const categoryStats = useMemo(() => {
    const byId = new Map(questions.map((question) => [question.id, question]));
    const map = new Map<string, { answered: number; correct: number }>();
    for (const [id, state] of Object.entries(states)) {
      if (state.answered === 0) continue;
      const question = byId.get(id);
      if (!question) continue;
      const label = getDmvCategoryLabel(question.category);
      const current = map.get(label) ?? { answered: 0, correct: 0 };
      current.answered += state.answered;
      current.correct += state.correct;
      map.set(label, current);
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label, ...value, accuracy: value.answered === 0 ? 0 : Math.round((value.correct / value.answered) * 100) }))
      .sort((a, b) => b.answered - a.answered);
  }, [questions, states]);

  const readiness = useMemo(() => {
    const recent = attempts.slice(0, 3);
    const mockRate = recent.length > 0 ? recent.reduce((sum, attempt) => sum + attempt.correct / Math.max(1, attempt.total), 0) / recent.length : null;
    const base = mockRate ?? (stats.totalAnswered >= 20 ? stats.accuracy / 100 : null);
    if (base === null) return null;
    const coverage = questions.length === 0 ? 0 : stats.uniqueAnswered / questions.length;
    const score = Math.round(100 * (0.5 * base + 0.3 * (stats.accuracy / 100) + 0.2 * coverage));
    const label = score >= 80 ? "可以报考了" : score >= 55 ? "接近达标，重点练错题" : "还需多练习";
    const tone = score >= 80 ? "green" : score >= 55 ? "amber" : "red";
    return { score, label, tone, mockRate };
  }, [attempts, stats, questions.length]);

  const favoriteQuestions = useMemo(() => {
    const set = new Set(favoriteIds);
    return questions.filter((question) => set.has(question.id));
  }, [questions, favoriteIds]);

  const passedCount = attempts.filter((attempt) => attempt.passed).length;

  const hasAnyData = stats.uniqueAnswered > 0 || wrongIds.length > 0 || favoriteIds.length > 0 || attempts.length > 0;

  const handleClearAll = async () => {
    setClearing(true);
    await clearAllData();
    setAttempts([]);
    setClearing(false);
    setConfirmClearOpen(false);
    setCleared(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <DetailBackButton fallbackHref="/dmv" />
      </div>

      <DmvHorizontalNav activeValue="progress" />

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-xl font-black text-slate-950">我的学习统计</h1>
          <button
            type="button"
            disabled={!hasAnyData || clearing}
            onClick={() => setConfirmClearOpen(true)}
            className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-white"
          >
            清空学习数据
          </button>
        </div>
        <p className="mt-1 text-sm leading-6 text-slate-500">数据来自你的 OpenAA 账号，在任何设备登录都能看到。</p>
        {cleared ? (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-700">学习数据已清空。</p>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <DmvStatCard label="已练题目" value={`${stats.uniqueAnswered} / ${questions.length}`} tone="blue" shadow={false} />
          <DmvStatCard label="累计答题" value={stats.totalAnswered} tone="slate" shadow={false} />
          <DmvStatCard label="练习正确率" value={`${stats.accuracy}%`} tone="green" shadow={false} />
          <DmvStatCard label="当前错题" value={wrongIds.length} tone="red" shadow={false} />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <h2 className="text-base font-black text-slate-950">通过率评估</h2>
        {readiness ? (
          <>
            <div className="mt-3 flex items-end gap-3">
              <span
                className={`text-4xl font-black ${
                  readiness.tone === "green" ? "text-green-600" : readiness.tone === "amber" ? "text-amber-500" : "text-red-500"
                }`}
              >
                {readiness.score}
              </span>
              <span className="pb-1 text-sm font-black text-slate-700">{readiness.label}</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${readiness.tone === "green" ? "bg-green-500" : readiness.tone === "amber" ? "bg-amber-400" : "bg-red-400"}`}
                style={{ width: `${readiness.score}%` }}
              />
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-400">
              评估综合最近模拟考试成绩、练习正确率和题库覆盖率计算{readiness.mockRate === null ? "（暂无模考记录，先按练习正确率估算）" : ""}，仅供学习参考，不代表 DMV 官方结果。
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm leading-6 text-slate-500">数据还不够：先完成至少 20 道练习题，或做一次模拟考试，这里就会给出通过率评估。</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link href="/dmv/practice" className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-center text-sm font-black text-blue-700">
            去练习
          </Link>
          <Link href="/dmv/mock-test" className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-center text-sm font-black text-green-700">
            做模拟考试
          </Link>
        </div>
      </section>

      {categoryStats.length > 0 ? (
        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="text-base font-black text-slate-950">分类正确率</h2>
          <div className="mt-3 space-y-3">
            {categoryStats.map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-700">
                    {item.label}
                    {item.answered >= 5 && item.accuracy < 70 ? <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-black text-red-600">薄弱</span> : null}
                  </span>
                  <span className="font-bold text-slate-500">
                    {item.correct}/{item.answered} · {item.accuracy}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${item.accuracy >= 70 ? "bg-green-500" : "bg-red-400"}`} style={{ width: `${item.accuracy}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <h2 className="text-base font-black text-slate-950">模拟考试记录</h2>
        {!attemptsLoaded || !ready ? (
          <p className="mt-2 text-sm text-slate-500">正在加载…</p>
        ) : attempts.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-slate-500">还没有模拟考试记录。做一次模拟考试，这里会保存每次的成绩。</p>
        ) : (
          <>
            <p className="mt-1 text-sm font-bold text-slate-500">
              共 {attempts.length} 次 · 通过 {passedCount} 次
            </p>
            <div className="mt-3 space-y-2">
              {attempts.map((attempt) => (
                <div key={attempt.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                  <span className="font-bold text-slate-600">{formatDate(attempt.createdAt)}</span>
                  <span className="font-black text-slate-900">
                    {attempt.correct}/{attempt.total} 题
                  </span>
                  <span className="text-slate-500">
                    标志 {attempt.signCorrect}/{attempt.signTotal}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-black ${attempt.passed ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                    {attempt.passed ? "通过" : "未通过"}
                  </span>
                  <span className="ml-auto text-xs font-bold text-slate-400">用时 {formatDuration(attempt.durationSeconds)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <h2 className="text-base font-black text-slate-950">我的收藏（{favoriteQuestions.length}）</h2>
        {favoriteQuestions.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-slate-500">还没有收藏。做题时点题目右上角的星标，就能把题收藏到这里。</p>
        ) : (
          <div className="mt-3 space-y-2">
            {favoriteQuestions.map((question) => (
              <Link key={question.id} href="/dmv/questions" className="block rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-bold leading-6 text-slate-700">
                {question.questionText}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <h2 className="text-base font-black text-slate-950">数据管理</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          清空后，错题、收藏、答题统计、练习进度和模考记录都会被删除，本机和账号云端一起清，清空后无法恢复。
        </p>
        {cleared ? (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-700">学习数据已清空。</p>
        ) : (
          <button
            type="button"
            disabled={!hasAnyData || clearing}
            onClick={() => setConfirmClearOpen(true)}
            className="mt-3 rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-white"
          >
            清空学习数据
          </button>
        )}
        {!hasAnyData && !cleared ? <p className="mt-2 text-xs font-bold text-slate-400">暂无学习数据可清空。</p> : null}
      </section>

      <ProfilePostConfirmDialog
        open={confirmClearOpen}
        title="清空学习数据？"
        description="错题、收藏、答题统计、练习进度和模考记录都会被删除，本机和云端一起清，无法恢复。"
        confirmLabel="清空"
        confirmTone="danger"
        pending={clearing}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={handleClearAll}
      />
    </div>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} 秒`;
  return `${minutes}分${rest}秒`;
}
