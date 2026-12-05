"use client";

import { HorizontalPillTabs } from "@/components/common/HorizontalPillTabs";
import { useDmvStudy } from "@/components/dmv/DmvStudy";

export const dmvNavItems = [
  { value: "tools", label: "工具中心", href: "/dmv" },
  { value: "questions", label: "完整题库", href: "/dmv/questions" },
  { value: "practice", label: "笔试练习", href: "/dmv/practice" },
  { value: "mock-test", label: "模拟考试", href: "/dmv/mock-test" },
  { value: "wrong-questions", label: "错题练习", href: "/dmv/wrong-questions" },
  { value: "tickets", label: "罚单查询", href: "/dmv/tickets" },
  { value: "progress", label: "我的学习", href: "/dmv/progress" },
] as const;

type DmvHorizontalNavProps = {
  activeValue: (typeof dmvNavItems)[number]["value"];
  stickyMobile?: boolean;
};

export function DmvHorizontalNav({ activeValue, stickyMobile = false }: DmvHorizontalNavProps) {
  const { authenticated } = useDmvStudy();
  const tabs = authenticated === true ? dmvNavItems : dmvNavItems.filter((item) => item.value !== "progress");

  return (
    <HorizontalPillTabs
      tabs={tabs}
      activeValue={activeValue}
      ariaLabel="DMV 页面导航"
      className={stickyMobile ? "sticky top-[69px] z-40 bg-white/95 py-1.5 backdrop-blur sm:static" : undefined}
    />
  );
}
