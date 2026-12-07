export type Site = { id: string; label: string; url: string; order: number; enabled: boolean; mode: "same" | "new" };
export const defaults: Site[] = [
  ["main", "OpenAA", "openaa.com"],
  ["go", "Go导航", "go.openaa.com"],
  ["en", "EN英语", "en.openaa.com"],
  ["dmv", "DMV题库", "dmv.openaa.com"],
  ["tools", "Tools工具", "tools.openaa.com"],
  ["number", "Number手机靓号", "number.openaa.com"],
  ["box", "Box工具", "box.openaa.com"],
].map(([id, label, host], i) => ({
  id,
  label,
  url: "https://" + host + "/",
  order: 10 * (i + 1),
  enabled: id !== "box",
  mode: i ? "new" : "same",
}));

export function validUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !!url.hostname;
  } catch {
    return false;
  }
}

export function parseSites(value: unknown): Site[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const ids = new Set<string>();
  const sites: Site[] = [];
  for (const row of value) {
    if (
      !row ||
      typeof row.id !== "string" ||
      !/^[a-z0-9-]{1,64}$/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.label !== "string" ||
      !row.label.trim() ||
      row.label.length > 40 ||
      typeof row.url !== "string" ||
      row.url.length > 2048 ||
      !validUrl(row.url) ||
      typeof row.enabled !== "boolean" ||
      !["same", "new"].includes(row.mode) ||
      !Number.isSafeInteger(row.order) ||
      row.order < 0 ||
      row.order > 999999
    )
      return null;
    ids.add(row.id);
    sites.push({
      id: row.id,
      label: row.label.trim(),
      url: new URL(row.url).href,
      enabled: row.enabled,
      order: row.order,
      mode: row.mode,
    });
  }
  return sites.sort((a, b) => a.order - b.order);
}
