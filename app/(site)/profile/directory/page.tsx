import { toolButton } from "@/lib/seo/toolShare";
import { buildToolMetadata } from "@/lib/seo/metadata";
import { ToolGuestCard } from "@/components/tools/ToolGuestCard";
import { BackButton } from "@/components/common/BackButton";
import { detailActionButtonClass } from "@/components/common/detailActionStyles";
import { PageShareButton } from "@/components/common/PageShareButton";
import { PublicStatusNotice } from "@/components/common/PublicStatusNotice";
import { DirectoryManager } from "@/components/directory/DirectoryManager";
import { getCurrentUserDirectoryItems } from "@/features/directory/queries";

export const dynamic = "force-dynamic";

export const metadata = buildToolMetadata("directory");

export default async function ProfileDirectoryPage() {
  const result = await getCurrentUserDirectoryItems();

  if (!result.userId) return <ToolGuestCard tool="directory" />;

  return (
    <div className="-mx-4 -mt-4 min-h-[calc(100dvh-8rem)] bg-zinc-100 px-4 pb-24 pt-5">
      <div className="mx-auto w-full max-w-[860px] space-y-3">
        <h1 className="sr-only">地址电话本</h1>
        <div className="flex items-center justify-between">
          <BackButton href="/profile" label="返回" className={detailActionButtonClass} />
          <PageShareButton {...toolButton("directory")} />
        </div>

        {result.state === "error" ? (
          <PublicStatusNotice tone="error" className="rounded-2xl p-3 font-bold">地址电话本读取失败，请稍后再试。</PublicStatusNotice>
        ) : null}

        <DirectoryManager phoneItems={result.data.phone} addressItems={result.data.address} />
      </div>
    </div>
  );
}
