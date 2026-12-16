"use client";

import { externalTarget } from "@/lib/family-links";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useDmvStudy } from "@/components/dmv/DmvStudy";

export const DMV_FREE_URLS = {
  questions: "https://dmv.openaa.com/ny/questions/",
  practice: "https://dmv.openaa.com/ny/practice/",
  mockTest: "https://dmv.openaa.com/ny/mock-test/",
  signTest: "https://dmv.openaa.com/ny/signs/",
  wrongQuestions: "https://dmv.openaa.com/ny/wrong-questions/",
} as const;

type DmvGateDialogProps = {
  open: boolean;
  freeHref: string;
  onClose?: () => void;
};

export function DmvGateDialog({ open, freeHref, onClose }: DmvGateDialogProps) {
  const pathname = usePathname();
  if (!open) return null;
  const returnTo = pathname && pathname.startsWith("/dmv") ? pathname : "/dmv";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 py-8" role="presentation">
      <div role="dialog" aria-modal="true" aria-label="登录后使用登录版" className="w-full max-w-[340px] rounded-2xl bg-white p-5 shadow-2xl">
        <p className="text-center text-[17px] font-semibold leading-7 text-zinc-950">你还没有登录</p>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          本页是 OpenAA 登录版：登录后错题、收藏和练习进度会同步到你的账号，换设备也能接着练，还有错题回炉和学习统计。
        </p>
        <div className="mt-5 grid gap-2.5">
          <Link
            href={`/login?returnTo=${encodeURIComponent(returnTo)}`}
            className="grid min-h-11 place-items-center rounded-xl bg-blue-600 px-4 text-[15px] font-semibold text-white transition hover:bg-blue-700"
          >
            去登录
          </Link>
          <a
            href={freeHref}
            target={externalTarget(freeHref)}
            rel="noreferrer"
            className="grid min-h-11 place-items-center rounded-xl border border-slate-200 bg-white px-4 text-[15px] font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            不登录，去免登录版练习
          </a>
          {onClose ? (
            <button type="button" onClick={onClose} className="min-h-9 text-sm font-semibold text-slate-400">
              再想想
            </button>
          ) : (
            <Link href="/dmv" className="grid min-h-9 place-items-center text-sm font-semibold text-slate-400">
              返回 DMV 首页
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function DmvAuthGate({ freeHref, children }: { freeHref: string; children: ReactNode }) {
  const { authenticated } = useDmvStudy();

  if (authenticated === null) {
    return (
      <section className="rounded-2xl border border-slate-100 bg-white p-6 text-sm font-bold text-slate-500 shadow-sm">
        正在确认登录状态…
      </section>
    );
  }

  if (!authenticated) {
    return (
      <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-black text-slate-950">登录后使用登录版</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">登录后错题、收藏和进度会同步到账号；不想登录也可以去免登录版直接练习。</p>
        <DmvGateDialog open freeHref={freeHref} />
      </section>
    );
  }

  return <>{children}</>;
}
