"use client";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { NavigationFilter } from "./NavigationFilter";
import { emptyFilter, matches, filtered, urlKey, type NavFilter } from "@/features/navigation/adminFilter";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { AdminConfirmDialog } from "./AdminConfirmDialog";
import { StatusToast, useStatusToast } from "@/components/common/StatusToast";
import { reorder } from "@/features/navigation/reorder";
import { saveMenu } from "@/features/site-menu/actions";
import { validUrl, type Site } from "@/features/site-menu/model";
import { upsertTopQuickLink, deleteTopQuickLink, setTopQuickLinkVisibility } from "@/features/admin-home/actions";
import { upsertNavigationLink, deleteNavigationLink, toggleNavigationLinkFlag } from "@/features/navigation/actions";
import type { NavigationCategory } from "@/features/navigation/types";
import { CityQuickLinks } from "@/components/layout/CityQuickLinks";
import { SiteList } from "@/components/layout/SiteMenu";

export const btn =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 disabled:opacity-35";
export const field = "mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal";
export const primary = btn + " !border-blue-100 !bg-blue-50 !text-blue-700";
export const initial = { ok: true, message: "" };
type Result = { ok: boolean; message: string; id?: string };
type Item = Omit<Site, "mode"> & {
  mode: Site["mode"] | "auto";
  description?: string | null;
  category?: string | null;
  updatedAt?: string;
};
type Kind = "public" | "top" | "sites";
export function Arrows({
  index,
  count,
  move,
  disabled,
}: {
  index: number;
  count: number;
  move: (d: number) => void;
  disabled: boolean;
}) {
  return (
    <>
      {[-1, 1].map((d) => {
        const Icon = d < 0 ? ArrowUp : ArrowDown;
        return (
          <button
            type="button"
            className={btn + " !px-2"}
            key={d}
            disabled={disabled || index + d < 0 || index + d >= count}
            aria-label={d < 0 ? "上移" : "下移"}
            onClick={() => move(d)}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </>
  );
}
export function useList<T extends { id: string | null }>(rows: T[], persist: (next: T[]) => Promise<Result>) {
  const router = useRouter();
  const [draft, setDraft] = useState<T[] | null>(null);
  const [highlight, mark] = useState<string | null>(null);
  const [operation, setOperation] = useState("");
  const [busy, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);
  const [toast, notify] = useStatusToast();
  const list = draft ?? rows;
  function run(fn: () => Promise<Result>, done?: () => void, action = "正在保存…") {
    setOperation(action);
    start(async () => {
      try {
        const result = await fn();
        notify(result.message);
        if (result.ok) {
          done?.();
          if (result.id) {
            if (highlightTimer.current) clearTimeout(highlightTimer.current);
            mark(result.id);
            highlightTimer.current = setTimeout(() => mark(null), 2200);
          }
        }
      } catch {
        notify("保存结果未确认，请刷新检查。");
      } finally {
        setDraft(null);
        // A rejected reorder can mean another administrator changed the list.
        router.refresh();
      }
    });
  }
  function move(i: number, d: number) {
    if (busy || !list[i + d]) return;
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setDraft(next);
    mark(list[i].id);
    if (timer.current) clearTimeout(timer.current);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    timer.current = setTimeout(() => {
      run(() => persist(next));
      highlightTimer.current = setTimeout(() => mark(null), 1100);
    }, 260);
  }
  return { list, move, busy, locked: busy || !!draft, highlight, run, status: <><StatusToast toast={toast} />{(draft || busy) && <p role="status" className="text-sm font-bold text-blue-700">{draft ? "正在保存排序…" : operation}</p>}</> };
}
function suggest(value: string) {
  try {
    return new URL(value.includes("://") ? value : "https://" + value).hostname
      .replace(/^www\./, "")
      .split(".")[0]
      .replace(/^./, (v) => v.toUpperCase());
  } catch {
    return "";
  }
}
function Editor({
  existing,
  item,
  categories,
  kind,
  save,
  cancel,
  busy,
}: {
  existing: { id: string; url: string }[];
  item: Item;
  categories: NavigationCategory[];
  kind: Kind;
  save: (v: Item) => void;
  cancel: () => void;
  busy: boolean;
}) {
  const [url, setUrl] = useState(item.url);
  const [label, setLabel] = useState(item.label);
  const custom = useRef(!!item.label);
  const [original] = useState(item);
  return (
    <form
      className="grid gap-3 rounded-xl border border-blue-200 bg-blue-50/30 p-3 text-sm font-semibold sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({
          ...original,
          enabled: f.has("enabled"),
          label: label.trim() || suggest(url),
          url: url.trim(),
          mode: f.get("mode") as Item["mode"],
          category: String(f.get("category") || ""),
          description: String(f.get("description") || ""),
        });
      }}
    >
      <label>
        网址
        <input
          className={field}
          required
          placeholder={kind === "top" ? "/jobs 或 https://…" : "https://…"}
          value={url}
          onChange={(e) => {
            const v = e.target.value;
            setUrl(v);
            if (!custom.current) setLabel(v.startsWith("/") ? "" : suggest(v));
          }}
        />
      </label>
      <label>
        网站名称
        <input
          className={field}
          required
          maxLength={kind === "sites" ? 40 : 120}
          value={label}
          onChange={(e) => {
            custom.current = !!e.target.value;
            setLabel(e.target.value);
          }}
        />
      </label>
      <label>
        打开方式
        <select className={field} name="mode" defaultValue={item.mode}>
          {kind === "public" && <option value="auto">自动判断</option>}
          <option value="same">当前窗口</option>
          <option value="new">新窗口</option>
        </select>
      </label>
      {kind === "public" && (
        <>
          <label>
            所属分类
            <select name="category" className={field} defaultValue={item.category || ""}>
              {categories.map((c) => (
                <option key={c.slug} value={c.id || ""}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            网站说明
            <input name="description" defaultValue={item.description || ""} className={field} />
          </label>
        </>
      )}
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" name="enabled" defaultChecked={item.enabled} />在前台显示
      </label>
      {urlKey(url) && url.trim() && existing.some(s => s.id !== item.id && urlKey(s.url) === urlKey(url)) && (
        <p role="status" className="text-amber-800 sm:col-span-2">已有相同网址，请核对。确认需要重复入口时可继续保存。</p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={busy} className={primary}>
          {busy ? "保存中…" : "保存"}
        </button>
        <button type="button" className={btn} disabled={busy} onClick={cancel}>
          取消
        </button>
      </div>
    </form>
  );
}
export function NavigationManager({
  kind,
  rows,
  version = null,
  category = null,
  categories = [],
  preview,
  filter, categoryName, existing, onLock,
}: {
  filter?: NavFilter;
  categoryName?: string;
  existing?: { id: string; url: string }[];
  onLock?: (id: string, value: boolean) => void;
  kind: Kind;
  rows: Item[];
  version?: string | null;
  category?: string | null;
  categories?: NavigationCategory[];
  preview?: (ids: string[]) => ReactNode;
}) {
  const [editing, edit] = useState<string | null>(null);
  const [remove, ask] = useState<Item | null>(null);
  const [show, toggle] = useState(false);
  const [editVersion, setEditVersion] = useState(version);
  async function sites(next: Item[]) {
    const r = await saveMenu(
      next.map((v, i) => ({ ...v, order: (i + 1) * 10 })),
      editing !== null ? editVersion : version,
    );
    return { ok: "version" in r, message: r.message };
  }
  const { list, move, locked, busy, highlight, run, status } = useList(rows, (next) =>
    kind === "sites"
      ? sites(next)
      : reorder(
          kind,
          category,
          rows.map((r) => r.id),
          next.map((r) => r.id),
        ),
  );
  const [localFilter, setFilter] = useState(emptyFilter);
  const active = filter ?? localFilter;
  const blocked = editing !== null || locked || !!remove;
  useEffect(() => {
    if (!category || !onLock || !blocked) return;
    onLock(category, true);
    return () => onLock(category, false);
  }, [blocked, category, onLock]);
  const visible = list.filter(s => matches(active, s.label, s.url, s.enabled, categoryName));
  const enabled = list.filter((v) => v.enabled);
  function change(v: Item, action: "save" | "toggle" | "delete") {
    run(
      async () => {
        if (kind === "sites") {
          const item = { ...v, id: v.id || crypto.randomUUID(), url: v.url.includes("://") ? v.url : "https://" + v.url };
          if (action === "delete") return sites(list.filter((s) => s.id !== v.id));
          if (!validUrl(item.url)) return { ok: false, message: "请填写有效的 HTTPS 地址。" };
          return { ...await sites(!v.id ? [item, ...list] : list.map((s) => (s.id === v.id ? item : s))), id: item.id };
        }
        const f = new FormData();
        f.set("id", v.id);
        if (v.updatedAt) f.set("updated_at", v.updatedAt);
        f.set("url", v.url);
        f.set("title", v.label);
        f.set("open_mode", v.mode);
        f.set("category_id", v.category || "");
        f.set("description", v.description || "");
        if (v.enabled) f.set("is_active", "on");
        const isTop = kind === "top";
        if (action === "delete") return (isTop ? deleteTopQuickLink : deleteNavigationLink)(initial, f);
        if (action === "toggle") {
          f.set("is_active", String(v.enabled));
          f.set("field", "is_active");
          f.set("value", String(v.enabled));
          return (isTop ? setTopQuickLinkVisibility : toggleNavigationLinkFlag)(initial, f);
        }
        return (isTop ? upsertTopQuickLink : upsertNavigationLink)(initial, f);
      },
      () => {
        edit(null);
        ask(null);
      },
      action === "delete" ? "正在删除…" : "正在保存…",
    );
    ask(null);
  }
  const editor = (item: Item) => (
    <Editor
      existing={existing ?? rows}
      item={item}
      categories={categories}
      kind={kind}
      busy={locked}
      cancel={() => edit(null)}
      save={(v) => change(v, "save")}
    />
  );
  return (
    <div className="min-w-0 space-y-3">
      {status}
      {!filter && <NavigationFilter value={active} change={setFilter} count={visible.length} disabled={blocked} />}
      {editing !== null && <p role="status" className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
        {editing ? "正在编辑「" + rows.find(s => s.id === editing)?.label + "」" : "正在新增网站"}，请先保存或取消。
      </p>}
      <div className="flex gap-2">
        <button
          className={primary}
          disabled={locked || editing !== null}
          onClick={() => {
            setEditVersion(version);
            edit("");
          }}
        >
          ＋ 新增网站
        </button>
        <button className={btn} type="button" onClick={() => toggle(!show)}>
          {show ? "收起预览" : "预览效果"}
        </button>
      </div>
      {show && (
        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
          {!enabled.length ? (
            "暂无显示的网站"
          ) : kind === "sites" ? (
            <SiteList sites={enabled as Site[]} />
          ) : kind === "top" ? (
            <CityQuickLinks
              links={enabled.map((s) => ({
                id: s.id,
                url: s.url,
                title: s.label,
                open_mode: s.mode === "new" ? "new" : "same",
                city_id: null,
                is_active: true,
                sort_order: s.order,
              }))}
            />
          ) : (
            preview?.(enabled.map((v) => v.id))
          )}
        </div>
      )}
      {editing === "" &&
        editor({ id: "", label: "", url: "", category, mode: kind === "public" ? "auto" : "new", enabled: true, order: 0 })}
      {!list.length && editing === null && <p className="text-sm text-slate-500">暂无网站</p>}
      {!filter && list.length > 0 && visible.length === 0 && editing === null && (
        <p className="text-sm text-slate-500">未找到匹配的网站，请调整关键词或清除筛选。</p>
      )}
      {visible.map((s, i) => (
        <article
          key={s.id}
          ref={(node) => { if (node && highlight === s.id && !locked) node.scrollIntoView({ block: "nearest" }); }}
          className={
            "min-w-0 rounded-xl border p-3 transition-colors " +
            (highlight === s.id ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white")
          }
        >
          {editing === s.id ? (
            editor(s)
          ) : (
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <h3 className="break-words text-sm font-bold">{s.label}</h3>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-xs leading-6 text-blue-700"
                >
                  {s.url}
                </a>
                <p className="text-xs text-slate-500">
                  <span className={s.enabled ? "text-emerald-700" : ""}>{s.enabled ? "显示" : "隐藏"}</span> ·{" "}
                  {{ auto: "自动判断", same: "当前窗口", new: "新窗口" }[s.mode]}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                <Arrows count={list.length} index={i} disabled={busy || editing !== null || filtered(active)} move={(d) => move(i, d)} />
                <button
                  className={btn}
                  disabled={locked || editing !== null}
                  onClick={() => {
                    setEditVersion(version);
                    edit(s.id);
                  }}
                >
                  修改
                </button>
                <button
                  className={btn}
                  disabled={locked || editing !== null}
                  onClick={() => change({ ...s, enabled: !s.enabled }, "toggle")}
                >
                  {s.enabled ? "隐藏" : "显示"}
                </button>
                <button className={btn + " !text-red-600"} disabled={locked || editing !== null} onClick={() => ask(s)}>
                  删除
                </button>
              </div>
            </div>
          )}
        </article>
      ))}
      <AdminConfirmDialog
        open={!!remove}
        title={"删除「" + remove?.label + "」？"}
        description={kind === "public" ? "删除后可从导航回收站恢复。" : "删除后无法恢复。"}
        tone="danger"
        confirmLabel="删除"
        onCancel={() => ask(null)}
        onConfirm={() => remove && change(remove, "delete")}
      />
    </div>
  );
}
