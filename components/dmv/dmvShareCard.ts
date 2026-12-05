"use client";

import QRCode from "qrcode";

export const DMV_SHARE_URL = "https://openaa.com/dmv";
export const DMV_SHARE_URL_LABEL = "openaa.com/dmv";
export const DMV_SHARE_BRAND = "OpenAA · DMV 中英文题库";
export const DMV_SHARE_CTA = "免费练题，扫码试试！";
export const DMV_SHARE_FILENAME = "openaa-dmv-score.png";

export type ExamShareTextData = {
  correct: number;
  total: number;
  signCorrect: number;
  signTotal: number;
  passed: boolean;
};

export function formatExamDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes <= 0) return `${rest}秒`;
  return rest > 0 ? `${minutes}分${rest}秒` : `${minutes}分钟`;
}

export function formatExamDate(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildExamShareText(data: ExamShareTextData): string {
  return `我在 OpenAA DMV 模拟考试中答对 ${data.correct}/${data.total} 题，交通标志 ${data.signCorrect}/${data.signTotal}，${data.passed ? "通过" : "继续练习"}。${DMV_SHARE_CTA} ${DMV_SHARE_URL}`;
}

export function formatCorrectRate(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

// 成绩图卡的通用字段：模考 / 笔试练习 / 标志专项三处共用同一张卡面，
// 只有归属行、徽章和明细行按场景不同。
export type ScoreCardTone = "green" | "amber" | "blue";

export type ScoreCardFields = {
  heading: string;
  badgeText: string;
  badgeTone: ScoreCardTone;
  detailText: string;
};

export type ScoreShareCardData = ScoreCardFields & {
  correct: number;
  total: number;
  showName: boolean;
  nickname: string | null;
};

export function buildExamCardFields(
  result: { correct: number; total: number; signCorrect: number; signTotal: number; passed: boolean },
  durationSeconds: number,
  finishedAt: Date,
): ScoreCardFields {
  return {
    heading: "模拟考试成绩",
    badgeText: result.passed ? "✓ 已通过" : "未通过 · 继续加油",
    badgeTone: result.passed ? "green" : "amber",
    detailText: `交通标志 ${result.signCorrect}/${result.signTotal} · 用时 ${formatExamDuration(durationSeconds)} · ${formatExamDate(finishedAt)}`,
  };
}

export function buildPracticeCardFields(
  heading: string,
  stats: { correct: number; total: number; wrong: number },
  finishedAt: Date,
): ScoreCardFields {
  return {
    heading,
    badgeText: `正确率 ${formatCorrectRate(stats.correct, stats.total)}%`,
    badgeTone: "blue",
    detailText: `共 ${stats.total} 题 · 答错 ${stats.wrong} 题 · ${formatExamDate(finishedAt)}`,
  };
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;
const INK = "#0f172a";
const SUB = "#64748b";
const FAINT = "#94a3b8";
const BLUE = "#2563eb";
const LINE = "#e2e8f0";
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';

const BADGE_STYLES: Record<ScoreCardTone, { background: string; text: string }> = {
  green: { background: "#dcfce7", text: "#15803d" },
  amber: { background: "#fef3c7", text: "#b45309" },
  blue: { background: "#dbeafe", text: "#1d4ed8" },
};

function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("qr_load_failed"));
    image.src = src;
  });
}

// 成绩图卡：全部在用户设备本地用 canvas 绘制（含二维码），不走服务器、不占 Vercel 用量。
export async function buildScoreShareCard(data: ScoreShareCardData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 顶部蓝色条
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, CARD_WIDTH, 14);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // 品牌行
  ctx.fillStyle = INK;
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText(DMV_SHARE_BRAND, CARD_WIDTH / 2, 150);
  ctx.fillStyle = BLUE;
  drawRoundRect(ctx, CARD_WIDTH / 2 - 60, 178, 120, 10, 5);
  ctx.fill();

  // 成绩归属行：显示用户名时是「昵称 的XX成绩」，否则只有「XX成绩」
  const nickname = data.showName ? (data.nickname ?? "").trim() : "";
  ctx.fillStyle = SUB;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(nickname ? `${nickname} 的${data.heading}` : data.heading, CARD_WIDTH / 2, 268);

  // 大字成绩：答对数 + /总数，整体居中
  const correctText = `${data.correct}`;
  const totalText = `/${data.total}`;
  ctx.font = `900 210px ${FONT}`;
  const correctWidth = ctx.measureText(correctText).width;
  ctx.font = `800 84px ${FONT}`;
  const totalWidth = ctx.measureText(totalText).width;
  const scoreStartX = (CARD_WIDTH - correctWidth - totalWidth) / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `900 210px ${FONT}`;
  ctx.fillText(correctText, scoreStartX, 486);
  ctx.fillStyle = FAINT;
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText(totalText, scoreStartX + correctWidth, 486);
  ctx.textAlign = "center";

  // 徽章（模考是 通过/未通过，练习类是 正确率）
  const badgeStyle = BADGE_STYLES[data.badgeTone];
  ctx.font = `800 36px ${FONT}`;
  const badgeWidth = ctx.measureText(data.badgeText).width + 64;
  const badgeX = (CARD_WIDTH - badgeWidth) / 2;
  ctx.fillStyle = badgeStyle.background;
  drawRoundRect(ctx, badgeX, 536, badgeWidth, 72, 36);
  ctx.fill();
  ctx.fillStyle = badgeStyle.text;
  ctx.fillText(data.badgeText, CARD_WIDTH / 2, 586);

  // 明细行
  ctx.fillStyle = SUB;
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText(data.detailText, CARD_WIDTH / 2, 688);

  // 分隔线
  ctx.fillStyle = LINE;
  ctx.fillRect(140, 748, CARD_WIDTH - 280, 2);

  // 引导语
  ctx.fillStyle = INK;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(DMV_SHARE_CTA, CARD_WIDTH / 2, 852);

  // 二维码 + 链接
  const qrDataUrl = await QRCode.toDataURL(DMV_SHARE_URL, { errorCorrectionLevel: "M", margin: 1, width: 640 });
  const qrImage = await loadImage(qrDataUrl);
  ctx.drawImage(qrImage, (CARD_WIDTH - 320) / 2, 896, 320, 320);
  ctx.fillStyle = SUB;
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText(DMV_SHARE_URL_LABEL, CARD_WIDTH / 2, 1272);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("card_encode_failed"));
    }, "image/png");
  });
}
