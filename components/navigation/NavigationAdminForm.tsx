"use client";
import { NavigationFilter } from "@/components/admin/NavigationFilter";
import { emptyFilter, filtered, matches } from "@/features/navigation/adminFilter";
import { useCallback, useState } from "react";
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
  const [filter, setFilter] = useState(emptyFilter);
  const [locks, setLocks] = useState<string[]>([]);
  const onLock = useCallback((id: string, value: boolean) => {
    setLocks(ids => value ? [...ids, id] : ids.filter(v => v !== id));
  }, []);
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
  const searching = filtered(filter);
  const blocked = locked || !!locks.length || creating || !!limit;
  const groups = list.map(c => {
    const group = links.filter(l => l.categoryId === c.id || l.categorySlug === c.slug);
    const count = filter.category && filter.category !== c.slug ? 0 :
      group.filter(l => matches(filter, l.title, l.url, l.isActive, c.name)).length;
    return { c, group, count };
  });
  return (
    <div className="space-y-3">
      <NavigationFilter categories={list} disabled={blocked} value={filter} change={setFilter}
        count={groups.reduce((sum, g) => sum + g.count, 0)} />
      {!searching && <button className={btn} disabled={blocked || !list.length}
        onClick={() => expand(expanded.length === list.length ? [] : list.map(c => c.slug))}>
        {expanded.length === list.length ? "全部收起" : "全部展开"}
      </button>}
      {status}
      <button className={primary} disabled={locked || !!locks.length || !!limit || searching} onClick={() => create(!creating)}>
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
      {searching && groups.every((g) => !g.count) && (
        <p className="rounded-xl border border-slate-100 bg-white p-4 text-sm text-slate-500 shadow-sm">
          未找到匹配的网站，请调整关键词或清除筛选。
        </p>
      )}
      {groups.map(({ c, group, count }, i) => {
        if (searching && !count) return null;
        const open = searching || expanded.includes(c.slug);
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
                disabled={searching || blocked}
                onClick={() => expand(open ? expanded.filter((s) => s !== c.slug) : [...expanded, c.slug])}
              >
                {c.name} · 共 {group.length} 条 {searching ? "· 匹配 " + count + " 条" : <span className="text-blue-700">{open ? "收起" : "展开"}</span>}
              </button>
              <div className="flex flex-wrap gap-1.5">
                <Arrows index={i} count={list.length} disabled={busy || !c.id || searching || !!locks.length || creating || !!limit} move={(d) => move(i, d)} />
                <button className={btn} disabled={blocked || !c.id} onClick={() => setLimit(c.slug)}>
                  {c.isActive && c.displayLimit ? "默认显示上限 " + c.displayLimit + " 条" : "前台不显示"} · 设置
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
                  filter={filter}
                  categoryName={c.name}
                  existing={links}
                  onLock={onLock}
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
