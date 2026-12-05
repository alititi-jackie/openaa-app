"use client";

import QRCode from "qrcode";

export const DMV_SHARE_URL = "https://openaa.com/dmv";
export const DMV_SHARE_URL_LABEL = "openaa.com/dmv";
export const DMV_SHARE_BRAND = "OpenAA · DMV 中英文题库";
export const DMV_SHARE_CTA = "扫码去练练，争取一次过";
export const DMV_SHARE_FILENAME = "openaa-dmv-exam-result.png";

export type ExamShareCardData = {
  correct: number;
  total: number;
  signCorrect: number;
  signTotal: number;
  passed: boolean;
  durationSeconds: number;
  finishedAt: Date;
  showName: boolean;
  nickname: string | null;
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

export function buildExamShareText(data: ExamShareCardData): string {
  return `我在 OpenAA DMV 模拟考试中答对 ${data.correct}/${data.total} 题，交通标志 ${data.signCorrect}/${data.signTotal}，${data.passed ? "通过" : "继续练习"}。${DMV_SHARE_CTA}：${DMV_SHARE_URL}`;
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;
const INK = "#0f172a";
const SUB = "#64748b";
const FAINT = "#94a3b8";
const BLUE = "#2563eb";
const LINE = "#e2e8f0";
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';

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
export async function buildExamShareCard(data: ExamShareCardData): Promise<Blob> {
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

  // 成绩归属行：显示用户名时是「昵称 的模拟考试成绩」，否则只有「模拟考试成绩」
  const nickname = data.showName ? (data.nickname ?? "").trim() : "";
  ctx.fillStyle = SUB;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(nickname ? `${nickname} 的模拟考试成绩` : "模拟考试成绩", CARD_WIDTH / 2, 268);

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

  // 通过徽章
  const badgeText = data.passed ? "✓ 已通过" : "未通过 · 继续加油";
  ctx.font = `800 36px ${FONT}`;
  const badgeWidth = ctx.measureText(badgeText).width + 64;
  const badgeX = (CARD_WIDTH - badgeWidth) / 2;
  ctx.fillStyle = data.passed ? "#dcfce7" : "#fef3c7";
  drawRoundRect(ctx, badgeX, 536, badgeWidth, 72, 36);
  ctx.fill();
  ctx.fillStyle = data.passed ? "#15803d" : "#b45309";
  ctx.fillText(badgeText, CARD_WIDTH / 2, 586);

  // 明细行
  ctx.fillStyle = SUB;
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText(
    `交通标志 ${data.signCorrect}/${data.signTotal} · 用时 ${formatExamDuration(data.durationSeconds)} · ${formatExamDate(data.finishedAt)}`,
    CARD_WIDTH / 2,
    688,
  );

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
