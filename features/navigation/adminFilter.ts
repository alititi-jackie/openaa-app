export const emptyFilter = { query: "", state: "", category: "" };
export type NavFilter = typeof emptyFilter;

export function matches(filter: NavFilter, label: string, url: string, enabled: boolean, category = "") {
  return (!filter.state || (filter.state === "shown") === enabled) &&
    [label, url, category].some((s) => s.toLowerCase().includes(filter.query.trim().toLowerCase()));
}

export function filtered(f: NavFilter) {
  return Boolean(f.query.trim() || f.state || f.category);
}

export function urlKey(value: string) {
  const raw = value.trim();
  try {
    return new URL(raw.startsWith("/") ? raw : raw.includes("://") ? raw : "https://" + raw, "https://openaa.com").href;
  } catch { return ""; }
}
