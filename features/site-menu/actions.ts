"use server";
import { updateTag, revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasAdminModulePermission } from "@/lib/permissions/admin";
import { writeAdminAuditLog } from "@/lib/permissions/adminAuditLog";
import { parseSites } from "./model";
import { menuKey, readMenu } from "./queries";

export async function saveMenu(input: unknown, version: string | null) {
  const user = await getCurrentUser();
  if (!user || !(await hasAdminModulePermission("navigation", "manage_top_links")))
    return { message: "没有管理站点导航的权限。" };
  const sites = parseSites(input);
  if (!sites) return { message: "请检查名称、HTTPS 网址和排序数字。" };
  const before = await readMenu();
  const conflict = { message: "配置已变更，请刷新后重新编辑。" };
  if (before.version !== version) return conflict;
  const row = {
    key: menuKey,
    value: sites,
    is_public: false,
    description: "OpenAA 站点导航",
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };
  const table = createSupabaseAdminClient().from("site_settings");
  const query = version === null ? table.insert(row) : table.update(row).eq("key", menuKey).eq("updated_at", version);
  const { data, error } = await query.select("updated_at").maybeSingle();
  if (error) return error.code === "23505" ? conflict : { message: "保存失败，请稍后重试。" };
  if (!data) return conflict;
  updateTag(menuKey);
  revalidatePath("/admin/navigation");
  const logged = await writeAdminAuditLog({
    actorId: user.id,
    action: "update_site_setting",
    entityType: "site_settings",
    entityId: menuKey,
    beforeData: before.sites,
    afterData: sites,
  });
  return { version: data.updated_at, message: logged ? "已保存，刷新主站即可查看。" : "已保存，但审计日志写入失败。" };
}
