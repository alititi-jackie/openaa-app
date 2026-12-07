"use client";
import { useState } from "react";
import { AdminPermissionBadge } from "@/components/admin/AdminPermissionBadge";
import { NavigationManager, Arrows, useList, btn, field, primary, initial } from "@/components/admin/NavigationManager";
import { NavigationPublicSections } from "./NavigationPublicSections";
import type { AdminNavigationPermissions, NavigationCategory, NavigationLink } from "@/features/navigation/types";
import { upsertNavigationCategory, updateNavigationCategoryDisplayLimit } from "@/features/navigation/actions";
import { reorder } from "@/features/navigation/reorder";

export function NavigationAdminPermissions({ permissions }: { permissions: AdminNavigationPermissions }) {
  return <AdminPermissionBadge allowed={permissions.manageNavigation} label="manage_navigation" />;
}
export function NavigationLinkAdminList({
  links,
  categories,
}: {
  links: NavigationLink[];
  categories: NavigationCategory[];
}) {
  const [creating, create] = useState(false);
  const [expanded, expand] = useState<string[]>([]);
  const [limit, setLimit] = useState<string | null>(null);
  const { list, move, busy, locked, highlight, run, status } = useList(categories, (next) =>
    reorder(
      "categories",
      null,
      categories.map((c) => c.id!),
      next.map((c) => c.id!),
    ),
  );
  return (
    <div className="space-y-3">
      {status}
      <button className={primary} disabled={locked} onClick={() => create(!creating)}>
        {creating ? "取消新增" : "＋ 新增分类"}
      </button>
      {creating && (
        <form
          className="grid gap-3 rounded-xl bg-white p-4 text-sm sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            f.set("is_active", "on");
            run(
              () => upsertNavigationCategory(initial, f),
              () => create(false),
            );
          }}
        >
          <label>
            分类名称
            <input name="name" required className={field} />
          </label>
          <label>
            分类标识（小写英文、数字或连字符）
            <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" className={field} />
          </label>
          <label>
            前台显示数量
            <input type="number" min={0} max={999} required name="display_limit" defaultValue={12} className={field} />
          </label>
          <div className="flex items-end gap-2">
            <button disabled={locked} className={primary}>
              保存
            </button>
            <button className={btn} type="button" onClick={() => create(false)}>
              取消
            </button>
          </div>
        </form>
      )}
      {list.map((c, i) => {
        const group = links.filter((l) => l.categoryId === c.id || l.categorySlug === c.slug);
        const open = expanded.includes(c.slug);
        return (
          <section
            key={c.slug}
            className={
              "min-w-0 rounded-2xl border p-3 shadow-sm " +
              (highlight === c.id ? "border-blue-300 bg-blue-50" : "border-slate-100 bg-white")
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                className="text-left text-sm font-bold"
                aria-expanded={open}
                onClick={() => expand(open ? expanded.filter((s) => s !== c.slug) : [...expanded, c.slug])}
              >
                {c.name} · {group.length} 个网站 <span className="text-blue-700">{open ? "收起" : "展开"}</span>
              </button>
              <div className="flex flex-wrap gap-1.5">
                <Arrows index={i} count={list.length} disabled={busy || !c.id} move={(d) => move(i, d)} />
                <button className={btn} disabled={locked || !c.id} onClick={() => setLimit(c.slug)}>
                  显示数量 {c.displayLimit}
                </button>
              </div>
            </div>
            {limit === c.slug && (
              <form
                className="mt-3 flex flex-wrap items-end gap-2 text-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  f.set("id", c.id!);
                  run(
                    () => updateNavigationCategoryDisplayLimit(initial, f),
                    () => setLimit(null),
                  );
                }}
              >
                <label>
                  前台显示数量
                  <input
                    type="number"
                    min={0}
                    max={999}
                    required
                    name="display_limit"
                    defaultValue={c.displayLimit}
                    className={field}
                  />
                </label>
                <button className={primary} disabled={locked}>
                  保存
                </button>
                <button type="button" className={btn} onClick={() => setLimit(null)}>
                  取消
                </button>
              </form>
            )}
            {open && c.id && (
              <div className="mt-3">
                <NavigationManager
                  kind="public"
                  category={c.id}
                  categories={list}
                  rows={group.map((l) => ({
                    id: l.id,
                    label: l.title,
                    url: l.url,
                    mode: l.openMode,
                    enabled: l.isActive,
                    category: l.categoryId,
                    description: l.description,
                    order: l.sortOrder,
                    updatedAt: l.updatedAt,
                  }))}
                  preview={(ids) =>
                    c.displayLimit && c.isActive ? (
                      <NavigationPublicSections categories={[c]} links={ids.map((id) => group.find((l) => l.id === id)!)} />
                    ) : (
                      <p>该分类当前未在前台显示</p>
                    )
                  }
                />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
