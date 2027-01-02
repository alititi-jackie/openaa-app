"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { SiteAnalyticsSummary } from "@/features/analytics/adminQueries";
import { readUserActivity } from "@/features/analytics/userActivityActions";
import { USER_ACTIVITY_LABELS, USER_ACTIVITY_PAGE_SIZE, type UserActivityDetail, type UserActivityKind } from "@/features/analytics/userActivity";

const base = "flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-2 text-center";
const dateTime = new Intl.DateTimeFormat("zh-CN", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const displayTime = (value: string | null) => value ? dateTime.format(new Date(value)) : "—";

export function DashboardUserStats({ summary }: { summary: SiteAnalyticsSummary }) {
  const [kind, setKind] = useState<UserActivityKind | null>(null);
  const [detail, setDetail] = useState<UserActivityDetail | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const activity = summary.userActivity;
  const ready = summary.state === "ready";
  const stats: { label: string; value: number | undefined; kind?: UserActivityKind; href?: string }[] = [
    { label: "今日访客", value: summary.todayVisitors },
    { label: "今日浏览", value: summary.todayViews },
    { label: "7天访客", value: summary.sevenDayVisitors },
    { label: USER_ACTIVITY_LABELS.online, value: summary.activeVisitors, kind: "online" },
    { label: "今日登录", value: activity?.todayLogins, kind: "login" },
    { label: "今日活跃", value: activity?.todayActiveUsers, kind: "today" },
    { label: "今日新增", value: activity?.todayNewUsers, kind: "new" },
    { label: "7天活跃", value: activity?.sevenDayActiveUsers, kind: "week" },
    { label: "30天活跃", value: activity?.thirtyDayActiveUsers, kind: "month" },
    { label: "总用户数", value: activity?.totalUsers, href: "/admin/users" },
  ];

  function close() {
    request.current++;
    setKind(null);
    setDetail(null);
    setLoading(false);
    setFailed(false);
  }

  async function load(next: UserActivityKind, nextPage: number) {
    const id = ++request.current;
    setKind(next);
    setPage(nextPage);
    setLoading(true);
    setFailed(false);
    setDetail(null);
    try {
      const result = await readUserActivity(next, nextPage);
      if (id !== request.current) return;
      setDetail(result);
      setFailed(!result);
    } catch {
      if (id === request.current) setFailed(true);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  return (
    <div className="mt-2 space-y-2">
      {summary.userActivityUnavailable ? <p className="text-sm text-amber-800">用户活跃统计暂时不可用，请检查数据库迁移及权限。</p> : null}
      <div className="grid grid-cols-3 gap-x-1 gap-y-1 sm:grid-cols-5">
        {stats.map((item, index) => {
          const itemKind = item.kind;
          const interactive = ready && activity !== null && (itemKind || item.href);
          const cell = `${base} ${index < 5 ? "sm:border-b sm:border-slate-100" : ""}`;
          const content = <>
            <span className="text-xs font-semibold leading-4 text-slate-500">{item.label}</span>
            <span className={`max-w-full break-all text-lg font-black leading-6 tabular-nums sm:text-xl ${interactive ? "text-blue-700" : "text-slate-950"}`}>{ready ? item.value ?? "—" : "—"}</span>
          </>;
          if (interactive && itemKind) return <button key={item.label} type="button" className={`${cell} cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-blue-600 ${kind === itemKind ? "bg-blue-50 ring-1 ring-inset ring-blue-500" : "hover:bg-slate-50"}`} aria-expanded={kind === itemKind} aria-controls={kind === itemKind ? "dashboard-user-activity" : undefined} onClick={() => kind === itemKind ? close() : void load(itemKind, 1)}>{content}</button>;
          if (interactive && item.href) return <Link key={item.label} href={item.href} prefetch={false} className={`${cell} rounded-md hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600`}>{content}</Link>;
          return <div key={item.label} className={cell}>{content}</div>;
        })}
      </div>

      {kind ? <section id="dashboard-user-activity" className="rounded-xl border border-slate-200 p-3" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black">{USER_ACTIVITY_LABELS[kind]}{detail ? `（${detail.total + (kind === "online" ? detail.anonymous : 0)}）` : ""}</h3>
          <div className="flex gap-2">
            <button type="button" className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold" onClick={() => void load(kind, 1)}>刷新</button>
            <button type="button" className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white" onClick={close}>收起</button>
          </div>
        </div>
        {loading ? <p role="status" className="py-4 text-sm text-slate-500">正在读取…</p> : null}
        {failed ? <p role="alert" className="py-4 text-sm text-amber-800">读取失败，请刷新重试或检查权限。</p> : null}
        {detail ? <>
          {kind === "online" ? <p className="mt-2 text-sm font-bold">已登录用户：{detail.total}　未登录访客：{detail.anonymous}</p> : null}
          <p className="mt-2 text-xs text-slate-500">更新于 {displayTime(detail.asOf)}（纽约时间）</p>
          {detail.rows.length ? <ul className="mt-2 divide-y divide-slate-100">
            {detail.rows.map((row) => <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <Link className="min-w-0 break-all font-bold text-blue-700" href={`/admin/users?q=${encodeURIComponent(row.id)}`} prefetch={false}>{row.nickname || "未设置昵称"}</Link>
              <div className="shrink-0 text-right">
                <p>{displayTime(kind === "login" ? row.lastLoginAt : kind === "new" ? row.createdAt : row.lastSeen)}</p>
                <p className={`text-xs ${row.online ? "text-emerald-700" : "text-slate-500"}`}>{row.online ? "近5分钟活跃" : "近5分钟未活跃"}</p>
              </div>
            </li>)}
          </ul> : <p className="py-4 text-sm text-slate-500">暂无符合条件的注册用户。</p>}
          {(page > 1 || detail.total > USER_ACTIVITY_PAGE_SIZE) ? <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <button type="button" disabled={page <= 1} className="rounded-lg bg-slate-100 px-3 py-2 disabled:opacity-40" onClick={() => void load(kind, page - 1)}>上一页</button>
            <span>第 {page} 页 · 共 {detail.total} 位注册用户</span>
            <button type="button" disabled={page * USER_ACTIVITY_PAGE_SIZE >= detail.total} className="rounded-lg bg-slate-100 px-3 py-2 disabled:opacity-40" onClick={() => void load(kind, page + 1)}>下一页</button>
          </div> : null}
        </> : null}
      </section> : null}
    </div>
  );
}
