import type { Site } from "@/features/site-menu/model";
import { NavigationManager } from "./NavigationManager";
export function SiteMenuEditor({ sites, version }: { sites: Site[]; version: string | null }) {
  return <NavigationManager kind="sites" rows={sites} version={version} />;
}
