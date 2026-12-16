"use client";
import { externalTarget } from "@/lib/family-links";
import { useEffect, useRef } from "react";
import { LayoutGrid } from "lucide-react";
import { validUrl, type Site } from "@/features/site-menu/model";
import styles from "./SiteMenu.module.css";

export function SiteList({ sites, close }: { sites: Site[]; close?: () => void }) {
  return (
    <nav aria-label="OpenAA 站点导航" className={styles.menu}>
      {sites
        .filter((s) => s.enabled && validUrl(s.url))
        .map((site) => {
          const current = ["openaa.com", "www.openaa.com"].includes(new URL(site.url).hostname);
          return (
            <a
              key={site.id}
              href={site.url}
              aria-current={current ? "true" : undefined}
              target={site.mode === "new" ? externalTarget(site.url) : "_self"}
              rel="noopener noreferrer"
              onClick={close}
            >
              {site.label}
            </a>
          );
        })}
    </nav>
  );
}

export function SiteMenu({
  sites,
  open,
  toggle,
  close,
}: {
  sites: Site[];
  open: boolean;
  toggle: () => void;
  close: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, close]);
  if (!sites.length) return null;
  return (
    <div className="relative" ref={root}>
      <button
        type="button"
        ref={trigger}
        className={styles.icon}
        aria-label="OpenAA 家族站点"
        title="OpenAA 家族站点"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={toggle}
      >
        <LayoutGrid strokeWidth={1.8} aria-hidden="true" />
      </button>
      <div id="site-menu" className={styles.popup} hidden={!open}>
        {open && <SiteList sites={sites} close={close} />}
      </div>
    </div>
  );
}
