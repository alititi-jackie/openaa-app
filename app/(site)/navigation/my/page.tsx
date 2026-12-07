import { ToolGuestCard } from "@/components/tools/ToolGuestCard";
import { ChannelPageChrome } from "@/components/channels/ChannelPageChrome";
import { NavigationModeSwitch } from "@/components/navigation/NavigationModeSwitch";
import { MyNavigationList } from "@/components/navigation/MyNavigationList";
import { getCurrentUserNavigationLinks } from "@/features/navigation/queries";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "我的导航",
  description: "保存自己的 OpenAA 常用导航链接。",
  path: "/navigation/my",
  noIndex: true,
});

export default async function MyNavigationPage() {
  const data = await getCurrentUserNavigationLinks();

  if (!data.userId) return <ToolGuestCard tool="navigation" />;

  return (
    <ChannelPageChrome
      channelKey="navigation"
      path="/navigation/my"
      title="我的导航"
      description="保存自己的常用网站，下次打开 OpenAA 更方便。"
    >
      <NavigationModeSwitch />
      <MyNavigationList links={data.data} />
    </ChannelPageChrome>
  );
}
