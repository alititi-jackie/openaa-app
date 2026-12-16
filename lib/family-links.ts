import sites from "@/data/openaa-family.json";

const hosts = new Set(sites.map(site => new URL(site.url).host));

export function isFamilyLink(href: string) {
  if (!href.trim()) return false;
  try {
    const url = new URL(href, "https://openaa.com/");
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password && hosts.has(url.host);
  } catch {
    return false;
  }
}

export function externalTarget(href: string) {
  return isFamilyLink(href) ? undefined : "_blank";
}
