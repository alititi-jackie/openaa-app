import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChannelPageChrome } from "@/components/channels/ChannelPageChrome";
import { PublicStatusNotice } from "@/components/common/PublicStatusNotice";
import type { ChannelKey } from "@/features/channels/types";
import { DEFAULT_PAGE_SIZE } from "@/features/posts/filters";
import type { PostOption } from "@/features/posts/options";
import type { PublicPostFilters, PostsPagination } from "@/features/posts/types";
import { ChannelFilterBar } from "./ChannelFilterBar";
import { ChannelHero } from "./ChannelHero";
import { ChannelPagination } from "./ChannelPagination";
import { ChannelSeoCard } from "./ChannelSeoCard";
import { ChannelTabs, type ChannelModeTab } from "./ChannelTabs";
import { PostList, type PostListItem } from "./PostList";
import type { PostCardVariant } from "./PostCard";
import { PublishCta } from "./PublishCta";

export type ChannelPageConfig = {
  channelKey: ChannelKey;
  title: string;
  description?: string;
  path: string;
  icon: LucideIcon;
  modeTabs?: readonly ChannelModeTab[];
  searchPlaceholder: string;
  workTypeOptions?: readonly PostOption[];
  categoryOptions?: readonly PostOption[];
  areaOptions?: readonly PostOption[];
  workTypePlaceholder?: string;
  categoryPlaceholder?: string;
  areaPlaceholder?: string;
  filters?: PublicPostFilters;
  pagination?: PostsPagination;
  posts: PostListItem[];
  queryState?: "ready" | "missing_config" | "error";
  errorMessage?: string;
  publishLabel?: string;
  seoTitle: string;
  seoContent: ReactNode;
};

function cardVariantForChannel(channelKey: ChannelKey): PostCardVariant {
  if (channelKey === "jobs" || channelKey === "housing") return "detail-list";
  if (channelKey === "marketplace") return "marketplace-grid";
  if (channelKey === "services") return "service-grid";
  return "default";
}

export function ChannelPageShell({ config }: { config: ChannelPageConfig }) {
  const filters = config.filters ?? { sort: "latest", page: 1, pageSize: DEFAULT_PAGE_SIZE };
  const filterKey = [filters.mode, filters.workType, filters.category, filters.q, filters.area, filters.min, filters.max, filters.sort, filters.page, filters.pageSize].join("|");

  return (
    <ChannelPageChrome channelKey={config.channelKey} path={config.path} title={config.title} description={config.description}>
      <ChannelHero
        title={config.title}
        description={config.description}
        icon={config.icon}
        actions={<PublishCta returnTo={config.path} label={config.publishLabel ?? "发布信息"} />}
      />
      <ChannelTabs tabs={config.modeTabs} filters={filters} path={config.path} />
      <ChannelFilterBar
        key={filterKey}
        filters={filters}
        path={config.path}
        placeholder={config.searchPlaceholder}
        workTypeOptions={config.workTypeOptions}
        categoryOptions={config.categoryOptions}
        areaOptions={config.areaOptions}
        workTypePlaceholder={config.workTypePlaceholder}
        categoryPlaceholder={config.categoryPlaceholder}
        areaPlaceholder={config.areaPlaceholder}
      />
      {config.queryState === "error" ? (
        <PublicStatusNotice tone="warning">
          内容读取暂时不可用：{config.errorMessage ?? "请稍后再试。"}
        </PublicStatusNotice>
      ) : config.queryState === "missing_config" ? (
        <PublicStatusNotice>
          Supabase 环境变量尚未配置，当前显示空列表；配置新 Supabase 后会读取公开发布内容。
        </PublicStatusNotice>
      ) : null}
      {config.pagination && config.pagination.total > 0 && config.pagination.pageCount <= 1 ? (
        <p className="text-sm text-slate-500">共 {config.pagination.total} 条</p>
      ) : null}
      <PostList posts={config.posts} cardVariant={cardVariantForChannel(config.channelKey)} />
      {config.pagination ? <ChannelPagination filters={filters} pagination={config.pagination} path={config.path} /> : null}
      <ChannelSeoCard title={config.seoTitle}>{config.seoContent}</ChannelSeoCard>
    </ChannelPageChrome>
  );
}
