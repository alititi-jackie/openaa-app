import { toolShare } from "@/lib/seo/toolShare";
import { buildToolMetadata } from "@/lib/seo/metadata";
import { ToolGuestCard } from "@/components/tools/ToolGuestCard";
import { ChannelPageChrome } from "@/components/channels/ChannelPageChrome";
import { NavigationModeSwitch } from "@/components/navigation/NavigationModeSwitch";
import { MyNavigationList } from "@/components/navigation/MyNavigationList";
import { getCurrentUserNavigationLinks } from "@/features/navigation/queries";

export const dynamic = "force-dynamic";

export const metadata = buildToolMetadata("navigation");

export default async function MyNavigationPage() {
  const data = await getCurrentUserNavigationLinks();

  if (!data.userId) return <ToolGuestCard tool="navigation" />;

  return (
    <ChannelPageChrome
      channelKey="navigation"
      {...toolShare.navigation}
    >
      <NavigationModeSwitch />
      <MyNavigationList links={data.data} />
    </ChannelPageChrome>
  );
}
