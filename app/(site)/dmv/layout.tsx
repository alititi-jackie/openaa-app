import { getCurrentUser } from "@/lib/supabase/server";
import type { ReactNode } from "react";
import { DmvLanguageProvider } from "@/components/dmv/DmvLanguage";
import { DmvStudyProvider } from "@/components/dmv/DmvStudy";

export default async function DmvLayout({ children }: { children: ReactNode }) {
  const owner = (await getCurrentUser())?.id ?? "guest";
  return (
    <DmvLanguageProvider>
      <DmvStudyProvider key={owner} owner={owner}>{children}</DmvStudyProvider>
    </DmvLanguageProvider>
  );
}
