"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type Phase = "idle" | "loading" | "done";

// Thin progress bar at the very top of every admin page. Admin pages load
// their data on the server, so a tab/pagination click can take a few seconds
// before anything changes on screen; the bar appears the moment an internal
// link is clicked so the click never looks ignored, and completes as soon as
// the new route (pathname or query string) is rendered.
export function AdminNavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;
  const [phase, setPhase] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle");
  const lastRouteKey = useRef(routeKey);
  const timers = useRef<number[]>([]);

  function updatePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function clearTimers() {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest?.("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) return;

      const url = new URL(href, window.location.origin);
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      clearTimers();
      updatePhase("loading");
      // Failsafe: never leave the bar stuck if a navigation is cancelled.
      timers.current.push(window.setTimeout(() => updatePhase("idle"), 10000));
    }

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (lastRouteKey.current === routeKey) return;
    lastRouteKey.current = routeKey;
    if (phaseRef.current !== "loading") return;

    const completeTimer = window.setTimeout(() => updatePhase("done"), 30);
    const hideTimer = window.setTimeout(() => updatePhase("idle"), 330);
    return () => {
      window.clearTimeout(completeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [routeKey]);

  if (phase === "idle") return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] bg-blue-600/15">
      <div
        className="h-full bg-blue-600"
        style={{
          width: phase === "done" ? "100%" : "70%",
          transition: phase === "done" ? "width 200ms ease-out" : "width 5s cubic-bezier(0.1, 0.6, 0.2, 1)",
        }}
      />
    </div>
  );
}
