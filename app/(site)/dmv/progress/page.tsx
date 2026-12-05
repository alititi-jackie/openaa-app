import { DetailBackButton } from "@/components/common/DetailBackButton";
import { DmvAuthGate, DMV_FREE_URLS } from "@/components/dmv/DmvGate";
import { DmvHorizontalNav } from "@/components/dmv/DmvHorizontalNav";
import { DmvProgressClient } from "@/components/dmv/DmvProgressClient";
import { getDmvQuestionBank } from "@/features/dmv/questions";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "DMV 学习统计",
  description: "OpenAA DMV 登录版学习统计：练习正确率、分类强弱、模考记录与通过率评估。",
  path: "/dmv/progress",
  noIndex: true,
});

export default async function DmvProgressPage() {
  const bank = await getDmvQuestionBank();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <DetailBackButton fallbackHref="/dmv" />
      </div>
      <DmvHorizontalNav activeValue="progress" />
      <DmvAuthGate freeHref={DMV_FREE_URLS.practice}>
        <DmvProgressClient questions={bank.questions} />
      </DmvAuthGate>
    </div>
  );
}
