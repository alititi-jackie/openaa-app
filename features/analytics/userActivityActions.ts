"use server";

import { hasAdminModulePermission, requireAdmin } from "@/lib/permissions/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { USER_ACTIVITY_LABELS, type UserActivityKind, type UserActivityDetail } from "./userActivity";

export async function readUserActivity(kind: UserActivityKind, page: number): Promise<UserActivityDetail | null> {
  if (!Object.hasOwn(USER_ACTIVITY_LABELS, kind) || !Number.isInteger(page) || page < 1 || page > 1000000) return null;
  if ((await requireAdmin()).status !== "authorized" || !(await hasAdminModulePermission("users", "view_users"))) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_dashboard_user_activity", { p_kind: kind, p_page: page });
  if (error || !data || !Array.isArray(data.rows)) return null;
  return data as UserActivityDetail;
}
