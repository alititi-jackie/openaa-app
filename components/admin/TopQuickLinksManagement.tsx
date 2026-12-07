import type { AdminTopQuickLinkRow } from "@/features/admin-home/types";
import { AdminCard } from "./AdminCard";
import { NavigationManager } from "./NavigationManager";
export function TopQuickLinksManagement({ topLinks }: { topLinks: AdminTopQuickLinkRow[] }) {
  return (
    <AdminCard title="顶部快捷导航" description="管理网站顶部左侧的快捷导航菜单。新增网站默认排在最前，点击上下箭头自动保存排序。">
      <NavigationManager
        kind="top"
        rows={topLinks.map((v) => ({
          id: v.id,
          label: v.title,
          url: v.href,
          order: v.sort_order,
          updatedAt: v.updated_at,
          enabled: v.is_active,
          mode: v.open_mode,
        }))}
      />
    </AdminCard>
  );
}
