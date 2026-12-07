import { buildToolMetadata } from "@/lib/seo/metadata";
import { cookies } from "next/headers";
import { ToolGuestCard } from "@/components/tools/ToolGuestCard";
import {
  createSupabaseServerClient,
  getCurrentUser,
} from "@/lib/supabase/server";
import { Ledger } from "@/features/ledger/Ledger";
export const dynamic = "force-dynamic";
export const metadata = {
  ...buildToolMetadata("ledger"),
  manifest: "/ledger.webmanifest",
  appleWebApp: { capable: true, title: "生活账本" },
};

export default async function LedgerPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const user = await getCurrentUser();
  const { book } = await searchParams;
  if (!user) return <ToolGuestCard tool="ledger" book={book} />;
  const preference = (await cookies()).get("ledger-mode-" + user.id)?.value;
  const fallback =
    preference === "income" ||
    preference === "expense" ||
    preference === "remittance"
      ? preference
      : "full";
  const db = await createSupabaseServerClient();
  const result = await db?.rpc("ledger_display_mode", {
    expected_owner: user.id,
    requested: fallback,
    initialize: true,
  });
  const initialMode = result?.data ?? fallback;
  return (
    <div className="mx-auto max-w-3xl space-y-3 pb-24">
      <Ledger key={user.id} owner={user.id} initialMode={initialMode} requestedBook={book} />
    </div>
  );
}
