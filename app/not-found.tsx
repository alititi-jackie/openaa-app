import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";

export default function NotFound() {
  return (
    <AppShell>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&display=swap"
        rel="stylesheet"
      />
      <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center px-4 py-10">
        <section className="w-full max-w-[640px] bg-white text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-3.5 text-slate-900 no-underline hover:opacity-85"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/openaa-logo.png"
              alt="OpenAA"
              className="block rounded-full"
              style={{ width: "clamp(56px,5vw,72px)", height: "clamp(56px,5vw,72px)" }}
            />
            <span
              className="font-bold leading-none text-[#202124]"
              style={{
                fontFamily: '"Playfair Display",Georgia,"Times New Roman","Songti SC",serif',
                fontSize: "clamp(50px,5vw,72px)",
                letterSpacing: "-0.03em",
              }}
            >
              <em className="not-italic text-[#1769ff]">Open</em>AA
            </span>
          </Link>
          <p
            className="mt-3.5 text-[15px] text-[#70757a]"
            style={{ fontFamily: '"Songti SC","STSong","SimSun",serif' }}
          >
            生活在美国，发现更多精彩
          </p>
          <p className="mt-12 text-[64px] font-extrabold leading-none text-[#1a73e8]">404</p>
          <p className="mt-4 text-base leading-relaxed text-[#4b5563]">
            这个页面找不到了，可能已被移动或删除。
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#1a73e8] px-7 text-[15px] font-semibold text-white hover:bg-[#1765cc]"
            >
              回首页
            </Link>
            <a
              href="https://go.openaa.com/"
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#dfe1e5] bg-white px-7 text-[15px] font-semibold text-[#1f2937] hover:border-[#94a3b8]"
            >
              GO 首页
            </a>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#dfe1e5] bg-white px-7 text-[15px] font-semibold text-[#1f2937] hover:border-[#94a3b8]"
            >
              OpenAA 主站
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
