import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CONFIGURED } from "@/lib/config";
import { PANELS, pagesOf } from "@/data/panels";
import { PanelApp } from "@/features/panel-app";

export default async function Page({ params }: { params: Promise<{ panel: string; slug?: string[] }> }) {
  const { panel, slug = [] } = await params;
  const [page = "", id, ...rest] = slug;
  // A page is reachable only if it appears in that role's navigation.
  if (!Object.hasOwn(PANELS, panel) || rest.length || !pagesOf(panel).some((p) => p[0] === page)) notFound();
  // Real sessions are required whenever Supabase is configured, except in the private sample-data view.
  const jar = await cookies();
  if (CONFIGURED && !jar.has("wli-demo") && !jar.has("wli-refresh")) redirect("/login");
  return <PanelApp panel={panel} slug={page} id={id} />;
}
