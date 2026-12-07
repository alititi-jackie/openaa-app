import { toolShare, toolButton } from "@/lib/seo/toolShare";
import Link from "next/link";
import { BackButton } from "@/components/common/BackButton";
import { PageShareButton } from "@/components/common/PageShareButton";
import { detailActionButtonClass } from "@/components/common/detailActionStyles";

const tools = {
  ledger: {
    ...toolShare.ledger,
    loginTitle: "登录版",
    loginText: "账目保存在个人账号中，换手机或电脑后，登录同一账号就能继续记账。",
    loginLabel: "登录开始记账",
    guestTitle: "免登录版",
    guestText: "打开即可记账。账目只保存在当前浏览器，清除网站数据可能导致账目丢失，请定期备份。",
    guestLabel: "进入免登录版记账",
    href: "https://tools.openaa.com/usa/life-ledger/",
    notice: "两个版本的账目不会自动同步。",
  },
  directory: {
    ...toolShare.directory,
    loginTitle: "个人地址电话本",
    loginText: "登录后可添加和管理自己的地址和电话。资料仅自己可见，换设备也能查看。",
    loginLabel: "登录使用地址电话本",
    guestTitle: "纽约常用地址导航",
    guestText: "无需登录，直接查找纽约景点、购物商场、品牌门店和常用地铁站，一键打开地图导航。",
    guestLabel: "查看纽约常用地址",
    href: "https://tools.openaa.com/usa/nyc-attractions/",
  },
  navigation: {
    ...toolShare.navigation,
    loginTitle: "个人导航",
    loginText: "登录后可添加和整理自己的常用网站，换设备也能继续使用。",
    loginLabel: "登录设置我的导航",
    guestTitle: "OpenAA 导航",
    guestText: "无需登录，直接浏览 OpenAA 收录的常用网站和实用服务。",
    guestLabel: "浏览 OpenAA 导航",
    href: "/navigation",
  },
};

const button = "mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-bold";

export function ToolGuestCard({ tool, book }: { tool: keyof typeof tools; book?: string }) {
  const item = tools[tool];
  const returnTo = tool === "ledger" && typeof book === "string" &&
    ["income", "expense", "remittance", "summary"].includes(book)
    ? item.path + "?book=" + book
    : item.path;
  return (
    <div className="mx-auto max-w-xl space-y-3 pb-24">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/profile" className={detailActionButtonClass} />
        <PageShareButton {...toolButton(tool)} />
      </div>
      <article className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
        <h1 className="text-center text-2xl font-black text-slate-950">{item.title}</h1>
        <p className="mt-2 text-center text-sm leading-6 text-slate-600">{item.description}</p>
        <section className="py-5">
          <h2 className="font-bold text-slate-950">{item.loginTitle}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{item.loginText}</p>
          <Link href={`/login?returnTo=${encodeURIComponent(returnTo)}`} className={`${button} bg-blue-600 text-white hover:bg-blue-700`}>
            {item.loginLabel}
          </Link>
        </section>
        <section className="border-t border-slate-200 pt-5">
          <h2 className="font-bold text-slate-950">{item.guestTitle}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{item.guestText}</p>
          {"notice" in item && <p className="mt-2 text-sm font-medium text-amber-800">{item.notice}</p>}
          <Link href={item.href} className={`${button} border border-blue-200 bg-white text-blue-700 hover:bg-blue-50`}>
            {item.guestLabel}
          </Link>
        </section>
      </article>
    </div>
  );
}
