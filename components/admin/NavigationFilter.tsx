import { emptyFilter, filtered, type NavFilter } from "@/features/navigation/adminFilter";

export function NavigationFilter({ value, change, count, disabled, categories }: {
  value: NavFilter; change: (v: NavFilter) => void; count: number; disabled: boolean;
  categories?: { slug: string; name: string }[];
}) {
  const style = "min-h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3";
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-wrap items-center gap-2 text-sm disabled:opacity-60">
      <input type="search" aria-label="搜索网站" className={style + " flex-auto"}
        placeholder={categories ? "搜索名称、网址或分类" : "搜索名称或网址"}
        value={value.query} onChange={(e) => change({ ...value, query: e.target.value })} />
      {categories && <select className={style} aria-label="分类" value={value.category} onChange={(e) => change({ ...value, category: e.target.value })}>
        <option value="">全部分类</option>
        {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </select>}
      <select className={style} aria-label="显示状态" value={value.state} onChange={(e) => change({ ...value, state: e.target.value })}>
        <option value="">全部状态</option><option value="shown">显示</option><option value="hidden">隐藏</option>
      </select>
      {filtered(value) && <button className={style} type="button" onClick={() => change(emptyFilter)}>清除筛选</button>}
      <span role="status" className="text-xs text-slate-600">{count} 条{filtered(value) && " · 清除筛选后可排序"}</span>
    </fieldset>
  );
}
