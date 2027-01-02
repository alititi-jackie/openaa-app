export async function shareLink(
  data: ShareData & { url: string },
  browser: Pick<Navigator, "share" | "clipboard"> = navigator,
): Promise<"shared" | "cancelled" | "copied" | "failed"> {
  if (browser.share) {
    try {
      await browser.share(data);
      return "shared";
    } catch (error) {
      if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    if (!browser.clipboard) return "failed";
    await browser.clipboard.writeText(data.url);
    return "copied";
  } catch {
    return "failed";
  }
}
