"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser, createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminModulePermission } from "@/lib/permissions/admin";
import { writeAdminAuditLog } from "@/lib/permissions/adminAuditLog";

export async function reorder(
  kind: "top" | "public" | "categories",
  group: string | null,
  before: string[],
  after: string[],
) {
  const user = await getCurrentUser();
  const db = await createSupabaseServerClient();
  if (
    !db ||
    !user ||
    !(await hasAdminModulePermission("navigation", kind === "top" ? "manage_top_links" : "manage_navigation"))
  )
    return { ok: false, message: "没有排序权限。" };
  const { error } = await db.rpc("reorder_admin_navigation", {
    list_kind: kind,
    group_id: group,
    previous_ids: before,
    next_ids: after,
  });
  if (error) {
    revalidatePath("/admin/navigation");
    return { ok: false, message: "排序未保存，请刷新列表后重试。" };
  }
  revalidatePath("/admin/navigation");
  revalidatePath(kind === "top" ? "/" : "/navigation", kind === "top" ? "layout" : "page");
  const logged = await writeAdminAuditLog({
    actorId: user.id,
    action: "reorder_navigation",
    entityType: kind === "top" ? "top_quick_links" : kind === "categories" ? "navigation_categories" : "navigation_links",
    entityId: group,
    beforeData: before,
    afterData: after,
  });
  return { ok: true, message: logged ? "顺序已保存" : "顺序已保存，审计记录写入失败。" };
}
