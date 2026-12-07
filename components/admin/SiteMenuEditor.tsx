"use client";
import { useState } from "react";
import { SiteList } from "@/components/layout/SiteMenu";
import { saveMenu } from "@/features/site-menu/actions";
import type { Site } from "@/features/site-menu/model";

const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm";
const button = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40";

export function SiteMenuEditor({ sites, version }: { sites: Site[]; version: string | null }) {
  const [rows, setRows] = useState(sites);
  const [revision, setRevision] = useState(version);
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState("");
  const ordered = [...rows].sort((a, b) => a.order - b.order);
  function change(next: Site[]) {
    setRows(next);
    notify("有未保存的更改");
  }
  function edit(id: string, patch: Partial<Site>) {
    change(rows.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }
  function move(id: string, delta: number) {
    const list = [...ordered];
    const i = list.findIndex((s) => s.id === id);
    const [item] = list.splice(i, 1);
    list.splice(i + delta, 0, item);
    change(list.map((site, index) => ({ ...site, order: 10 * (index + 1) })));
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const result = await saveMenu(ordered, revision);
          if ("version" in result) {
            setRevision(result.version);
            setRows(ordered);
          }
          notify(result.message);
        } catch {
          notify("未能确认保存结果，请刷新检查。");
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-5 lg:grid-cols-[1fr_200px]">
        <div className="min-w-0 space-y-3">
          {rows.map((site) => {
            const i = ordered.indexOf(site);
            return (
              <div
                key={site.id}
                className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-2"
              >
                <label>
                  网站名称
                  <input
                    required
                    maxLength={40}
                    className={field}
                    value={site.label}
                    onChange={(e) => edit(site.id, { label: e.target.value })}
                  />
                </label>
                <label>
                  网站地址
                  <input
                    type="url"
                    required
                    maxLength={2048}
                    placeholder="https://"
                    className={field}
                    value={site.url}
                    onChange={(e) => edit(site.id, { url: e.target.value })}
                  />
                </label>
                <label>
                  排序数字
                  <input
                    type="number"
                    required
                    min={0}
                    max={999999}
                    className={field}
                    value={Number.isNaN(site.order) ? "" : site.order}
                    onChange={(e) => edit(site.id, { order: e.target.valueAsNumber })}
                  />
                </label>
                <label>
                  打开方式
                  <select
                    className={field}
                    value={site.mode}
                    onChange={(e) => edit(site.id, { mode: e.target.value === "new" ? "new" : "same" })}
                  >
                    <option value="same">当前窗口</option>
                    <option value="new">新窗口</option>
                  </select>
                </label>
                <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                  <label className="mr-auto flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={site.enabled}
                      onChange={(e) => edit(site.id, { enabled: e.target.checked })}
                    />
                    启用
                  </label>
                  <button type="button" className={button} disabled={!i} onClick={() => move(site.id, -1)}>
                    上移
                  </button>
                  <button type="button" className={button} disabled={i === rows.length - 1} onClick={() => move(site.id, 1)}>
                    下移
                  </button>
                  <button
                    type="button"
                    className={button + " text-red-700"}
                    onClick={() => {
                      if (window.confirm("删除「" + site.label + "」？保存后生效。"))
                        change(rows.filter((s) => s.id !== site.id));
                    }}
                  >
                    删除
                  </button>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            className={button}
            disabled={rows.length >= 100}
            onClick={() =>
              change([
                ...rows,
                {
                  id: crypto.randomUUID(),
                  label: "",
                  url: "",
                  order: Math.min(999999, (ordered.at(-1)?.order || 0) + 10),
                  enabled: true,
                  mode: "new",
                },
              ])
            }
          >
            ＋ 添加网站
          </button>
        </div>
        <aside className="self-start lg:sticky lg:top-20">
          <h3 className="mb-3 font-bold">菜单预览</h3>
          {rows.some((s) => s.enabled) ? (
            <div inert>
              <SiteList sites={ordered} />
            </div>
          ) : (
            <p>四方格将隐藏</p>
          )}
        </aside>
      </fieldset>
      <div className="sticky bottom-0 mt-4 flex items-center gap-3 border-t border-slate-200 bg-white py-3">
        <button disabled={busy} className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 font-bold text-white">
          {busy ? "保存中…" : "保存全部"}
        </button>
        <span className="text-sm" role="status">
          {message}
        </span>
      </div>
    </form>
  );
}
