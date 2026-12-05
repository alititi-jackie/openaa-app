import { DetailBackButton } from "@/components/common/DetailBackButton";
import { DmvHorizontalNav } from "@/components/dmv/DmvHorizontalNav";
import { DmvAuthGate, DMV_FREE_URLS } from "@/components/dmv/DmvGate";
import { DmvWrongQuestionsClient } from "@/components/dmv/DmvWrongQuestionsClient";
import { ChannelHero } from "@/components/posts/ChannelHero";
import { getDmvQuestionBank } from "@/features/dmv/questions";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "DMV 错题练习",
  description: "纽约 DMV 中文错题练习，错题同步到你的 OpenAA 账号，连续答对 2 次移出。",
  path: "/dmv/wrong-questions",
  noIndex: true,
});

export default async function DmvWrongQuestionsPage() {
  const bank = await getDmvQuestionBank();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <DetailBackButton fallbackHref="/dmv" />
      </div>
      <ChannelHero title="DMV 错题练习" description="练习和模拟考试答错的题目会同步到你的账号，可在这里集中复盘，连续答对 2 次移出。" />
      <DmvHorizontalNav activeValue="wrong-questions" />
      <DmvAuthGate freeHref={DMV_FREE_URLS.wrongQuestions}>
        <DmvWrongQuestionsClient questions={bank.questions} />
      </DmvAuthGate>
    </div>
  );
}
