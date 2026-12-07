import "server-only";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaults, parseSites } from "./model";

export const menuKey = "openaa_header_sites";
export async function readMenu() {
  const { data, error } = await createSupabaseAdminClient()
    .from("site_settings")
    .select("value,updated_at")
    .eq("key", menuKey)
    .maybeSingle();
  if (error) throw error;
  const sites = data ? parseSites(data.value) : defaults;
  if (!sites) throw new Error("Invalid site menu");
  return { sites, version: data?.updated_at ?? null };
}

const cachedMenu = unstable_cache(
  async () => {
    const { sites } = await readMenu();
    return sites.filter((site) => site.enabled);
  },
  [menuKey],
  { tags: [menuKey], revalidate: 300 },
);

export async function publicMenu() {
  try {
    return await cachedMenu();
  } catch {
    return defaults.filter((site) => site.enabled);
  }
}
