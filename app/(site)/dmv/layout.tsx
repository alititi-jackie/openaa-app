import type { ReactNode } from "react";
import { DmvLanguageProvider } from "@/components/dmv/DmvLanguage";
import { DmvStudyProvider } from "@/components/dmv/DmvStudy";

export default function DmvLayout({ children }: { children: ReactNode }) {
  return (
    <DmvLanguageProvider>
      <DmvStudyProvider>{children}</DmvStudyProvider>
    </DmvLanguageProvider>
  );
}
