import { Suspense } from "react";
import Link from "next/link";
import privacy from "@/data/openaa-privacy.json";
import { LegalPageActions } from "@/components/legal/LegalPageActions";
import { PageShell } from "@/components/layout/PageShell";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "隐私政策",
  description: "OpenAA 隐私政策，说明平台可能收集的信息、使用目的、隐私保护和数据删除请求方式。",
  path: "/privacy",
});

const copy = privacy.zh;
const policy = copy.sites.main;
const sections = policy.sections.map(key => copy.blocks[key as keyof typeof copy.blocks]);

export default function PrivacyPage() {
  return (
    <PageShell title="隐私政策" description={policy.intro} eyebrow="Legal">
      <div className="space-y-4 pb-24">
        <section className="space-y-4 rounded-2xl border border-slate-100 bg-white p-4 text-sm leading-7 text-slate-600 shadow-sm">
          <p>{copy.updatedLabel}：<time dateTime={copy.updated}>{copy.updated}</time></p>
          {sections.map((section) => (
            <div key={section.heading}>
              <h2 className="text-base font-black text-slate-950">{section.heading}</h2>
              {section.paragraphs.map(p => <p key={p} className="mt-2">{p}</p>)}
            </div>
          ))}
          <p><Link className="text-blue-700 underline" href="/feedback">{copy.feedbackLabel}</Link></p>
        </section>
        <Suspense>
          <LegalPageActions />
        </Suspense>
      </div>
    </PageShell>
  );
}
