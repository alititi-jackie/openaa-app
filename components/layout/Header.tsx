"use client";

import { toolForPath } from "@/lib/seo/toolShare";
import { canonicalUrl } from "@/lib/seo/siteConfig";
import { StatusToast, useStatusToast } from "@/components/common/StatusToast";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronUp, MapPin, Search, Share2 } from "lucide-react";
import { useState } from "react";
import { getFallbackTopQuickLinks, type TopQuickLink } from "@/features/navigation/topQuickLinks";
import type { Site } from "@/features/site-menu/model";
import { SiteMenu } from "./SiteMenu";
import styles from "./SiteMenu.module.css";
import { CityQuickLinks } from "./CityQuickLinks";

export function Header({
  sites,
  quickLinks = getFallbackTopQuickLinks("ny"),
}: {
  sites: Site[];
  quickLinks?: TopQuickLink[];
}) {
  const [quickLinksOpen, setQuickLinksOpen] = useState(false);
  const [sitesOpen, setSitesOpen] = useState(false);
  const [toast, showToast] = useStatusToast();
  const ChevronIcon = quickLinksOpen ? ChevronUp : ChevronDown;

  async function shareApp() {
    const tool = toolForPath(window.location.pathname);
    const shareData = tool ? {
      title: tool.title,
      text: tool.description,
      url: canonicalUrl(tool.path),
    } : {
      title: "OpenAA",
      text: "OpenAA 纽约华人生活信息平台",
      url: window.location.origin,
    };

    if (navigator.share) {
      const shared = await navigator
        .share(shareData)
        .then(() => true)
        .catch(() => false);
      if (shared) return;
    }

    const copied = await navigator.clipboard
      ?.writeText(shareData.url)
      .then(() => true)
      .catch(() => false);
    showToast(
      copied ? "链接已复制，可以发送给朋友" : "复制失败，请手动复制链接",
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-sm backdrop-blur">
      <div className={`${styles.row} relative flex h-14 items-center justify-between px-4`}>
        <button
          type="button"
          disabled={!quickLinks.length}
          aria-expanded={quickLinksOpen}
          aria-controls="city-quick-links"
          onClick={() => {
            setSitesOpen(false);
            setQuickLinksOpen((current) => !current);
          }}
          className="z-10 inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-1 text-sm font-bold text-slate-700 active:opacity-70"
        >
          <MapPin size={14} className="text-blue-600" aria-hidden="true" />
          <span>纽约</span>
          {quickLinks.length > 0 && <ChevronIcon size={15} className="text-blue-600" aria-hidden="true" />}
        </button>

        <Link
          href="/"
          className={`${styles.brand} absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5`}
          aria-label="OpenAA 首页"
        >
          <Image
            src="/openaa-logo.png"
            alt="OpenAA"
            width={36}
            height={36}
            className="h-9 w-9 rounded-xl object-contain"
            priority
          />
          <span className="text-[20px] font-black leading-none tracking-normal">
            <span className="text-blue-600">Open</span>
            <span className="text-slate-900">AA</span>
          </span>
        </Link>

        <div className={styles.actions}>
          <Link href="/search" className={styles.icon} aria-label="搜索">
            <Search size={22} aria-hidden="true" />
          </Link>
          <SiteMenu
            sites={sites}
            open={sitesOpen}
            close={() => setSitesOpen(false)}
            toggle={() => {
              setQuickLinksOpen(false);
              setSitesOpen((current) => !current);
            }}
          />
          <button type="button" onClick={shareApp} className={styles.icon} aria-label="分享">
            <Share2 size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {quickLinksOpen ? (
        <div id="city-quick-links">
          <CityQuickLinks links={quickLinks} onNavigate={() => setQuickLinksOpen(false)} />
        </div>
      ) : null}
      <StatusToast toast={toast} />
    </header>
  );
}
