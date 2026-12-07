"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser, createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminModulePermission } from "@/lib/permissions/admin";
import { writeAdminAuditLog } from "@/lib/permissions/adminAuditLog";

const ORDER_TABLE = {
  public: "navigation_links",
  categories: "navigation_categories",
  top: "top_quick_links",
} as const;

type OrderDb = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

// 排序提交前核对：提交方看到的顺序必须仍是服务器上的当前顺序，
// 否则说明列表已在其它窗口被改过，本次排序拒绝保存（客户端会提示并刷新）。
async function currentOrderMatches(db: OrderDb, kind: keyof typeof ORDER_TABLE, before: string[]) {
  if (before.length <= 1) return true;
  const { data, error } = await db.from(ORDER_TABLE[kind]).select("id,sort_order").in("id", before);
  if (error) return true;
  if (!data || data.length !== before.length) return false;
  const sorted = [...data].sort((a, b) => a.sort_order - b.sort_order).map((row) => row.id as string);
  return sorted.every((id, index) => id === before[index]);
}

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
  if (!(await currentOrderMatches(db, kind, before))) {
    revalidatePath("/admin/navigation");
    return { ok: false, message: "列表已在其它窗口更新，本次排序未保存，请按最新顺序重试。" };
  }
  const { error } = await db.rpc("reorder_admin_navigation", {
    list_kind: kind,
    group_id: group,
    previous_ids: before,
    next_ids: after,
  });
  if (error) return { ok: false, message: "排序未保存，请刷新列表后重试。" };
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
