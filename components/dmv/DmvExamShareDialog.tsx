"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { DMV_SHARE_FILENAME, buildExamShareCard, buildExamShareText, type ExamShareCardData } from "@/components/dmv/dmvShareCard";
import { useDmvSharePreference } from "@/components/dmv/dmvSharePreference";

type DmvExamShareDialogProps = {
  open: boolean;
  onClose: () => void;
  result: {
    correct: number;
    total: number;
    signCorrect: number;
    signTotal: number;
    passed: boolean;
  };
  durationSeconds: number;
  finishedAt: Date;
};

export function DmvExamShareDialog({ open, onClose, result, durationSeconds, finishedAt }: DmvExamShareDialogProps) {
  const { showName, setShowName, nickname } = useDmvSharePreference();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const blobRef = useRef<Blob | null>(null);
  const urlRef = useRef<string | null>(null);

  function currentCardData(): ExamShareCardData {
    return { ...result, durationSeconds, finishedAt, showName, nickname };
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void buildExamShareCard({ ...result, durationSeconds, finishedAt, showName, nickname })
      .then((blob) => {
        if (cancelled) return;
        blobRef.current = blob;
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setImageUrl(url);
        setMessage("");
      })
      .catch(() => {
        if (!cancelled) setMessage("图卡生成失败，请稍后再试");
      });
    return () => {
      cancelled = true;
    };
    // 开关（showName）或昵称变化时重绘预览，让用户立刻看到效果。
    // result/durationSeconds/finishedAt 在弹窗打开期间不变，不入依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, showName, nickname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  if (!open) return null;

  function downloadImage() {
    const url = urlRef.current;
    if (!url) return;
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = DMV_SHARE_FILENAME;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    // 保存已触发就直接关弹窗，不再多一步手动关闭。
    onClose();
  }

  async function shareImage() {
    const blob = blobRef.current;
    if (!blob) return;
    const text = buildExamShareText(currentCardData());
    const file = new File([blob], DMV_SHARE_FILENAME, { type: "image/png" });
    if (typeof navigator !== "undefined" && navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        // 分享成功直接关弹窗；用户在系统面板里取消时留着弹窗，方便改存图片。
        onClose();
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setMessage("分享已取消");
          return;
        }
      }
    }
    downloadImage();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 py-8" role="presentation">
      <div role="dialog" aria-modal="true" aria-label="分享成绩" className="max-h-full w-full max-w-[360px] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <p className="text-center text-[17px] font-semibold leading-7 text-zinc-950">分享成绩</p>

        <div className="relative mt-4 overflow-hidden rounded-xl border border-slate-100">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="模拟考试成绩图卡预览" className="block w-full" />
          ) : (
            <div className="grid aspect-[4/5] place-items-center bg-slate-50 text-sm font-bold text-slate-400">图卡生成中…</div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white transition hover:bg-black/60"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-700">显示我的用户名</span>
          <button
            type="button"
            onClick={() => setShowName(!showName)}
            aria-pressed={showName}
            className={`min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-black ${
              showName ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            显示用户名 {showName ? "开" : "关"}
          </button>
        </div>
        <p className="mt-1.5 text-xs leading-5 text-slate-400">默认不显示；改过一次后会记在你的账号里，下次分享沿用。</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" onClick={downloadImage} className="min-h-11 rounded-xl bg-zinc-100 px-4 text-[15px] font-semibold text-zinc-700 transition hover:bg-zinc-200">
            保存图片
          </button>
          <button type="button" onClick={shareImage} className="min-h-11 rounded-xl bg-blue-600 px-4 text-[15px] font-semibold text-white transition hover:bg-blue-700">
            分享图片
          </button>
        </div>
        {message ? <p className="mt-3 text-center text-xs font-bold text-blue-600">{message}</p> : null}
      </div>
    </div>
  );
}
