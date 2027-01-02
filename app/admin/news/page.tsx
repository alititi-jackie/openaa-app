import { NewsViewSettings } from "@/components/news/NewsViewSettings";
import { readNewsViewSettings } from "@/features/news/viewQueries";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { AdminActionGroup } from "@/components/admin/AdminActionGroup";
import { AdminAlert } from "@/components/admin/AdminAlert";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminTopActions } from "@/components/admin/AdminTopActions";
import { NewsAdminManager, NewsAdminPermissions } from "@/components/news/NewsAdminForm";
import { getAdminNewsData } from "@/features/news/queries";
import { ADMIN_NEWS_LIMIT } from "@/features/news/constants";
import { hasAdminModule } from "@/lib/permissions/admin";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "新闻管理",
  description: "OpenAA 后台新闻管理。",
  path: "/admin/news",
  noIndex: true,
});

export default async function AdminNewsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string }> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().replace(/[%,()\\"]/g, " ").replace(/\s+/g, " ").slice(0, 80) : "";
  const status = params.status === "draft" || params.status === "published" || params.status === "hidden" ? params.status : "all";
  const categoryId = typeof params.category === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.category) ? params.category : undefined;
  const page = Math.max(1, Math.min(10000, Math.floor(Number(params.page)) || 1));
  return (
    <AdminAuthGate>
      {async () => {
        if (!(await hasAdminModule("news"))) {
          return (
            <div className="space-y-4">
              <AdminTopActions />
              <AdminPageHeader title="新闻管理" description="管理新闻内容、分类、发布状态和回收站。" />
              <AdminAccessDenied title="无权限" message="当前管理员没有新闻管理模块权限。" permission="news" />
            </div>
          );
        }

        const [data, viewConfig] = await Promise.all([getAdminNewsData({ q, status, categoryId, page }), readNewsViewSettings()]);
        const canRead = data.permissions.viewNews || data.permissions.createNews || data.permissions.editNews || data.permissions.publishNews || data.permissions.deleteNews;

        if (!canRead && !data.permissions.manageNewsCategories) {
          return (
            <div className="space-y-4">
              <AdminTopActions />
              <AdminPageHeader title="新闻管理" description="管理新闻内容、分类、发布状态和回收站。">
                <NewsAdminPermissions permissions={data.permissions} />
              </AdminPageHeader>
              <AdminAccessDenied title="无权限" message="当前管理员没有新闻管理相关权限。" permission="news" />
            </div>
          );
        }

        return (
          <div className="space-y-4">
            <AdminActionGroup>
              <AdminTopActions />
              <AdminActionButton href="/admin/recycle-bin?tab=news">回收站</AdminActionButton>
            </AdminActionGroup>

            <AdminPageHeader title="新闻管理" description="管理新闻内容、分类、发布状态和回收站。">
              <NewsAdminPermissions permissions={data.permissions} />
            </AdminPageHeader>

            {data.state === "error" ? <AdminAlert>新闻后台读取暂时不可用：{data.error ?? "请稍后再试。"}</AdminAlert> : null}

            <NewsViewSettings initial={viewConfig.settings} available={viewConfig.ok} canEdit={data.permissions.publishNews} />

            <NewsAdminManager key={JSON.stringify([q, status, categoryId, page])} posts={data.posts} categories={data.categories} categoryCounts={data.categoryCounts} permissions={data.permissions} filters={{ q, status, categoryId: categoryId ?? "all", page }} total={data.postTotal} pageSize={ADMIN_NEWS_LIMIT} />
          </div>
        );
      }}
    </AdminAuthGate>
  );
}
