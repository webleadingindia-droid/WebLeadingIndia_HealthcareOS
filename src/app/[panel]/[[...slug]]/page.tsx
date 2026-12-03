import { notFound } from "next/navigation";
import { PANELS, pagesOf } from "@/data/panels";
import { PanelApp } from "@/features/panel-app";

export default async function Page({ params }: { params: Promise<{ panel: string; slug?: string[] }> }) {
  const { panel, slug = [] } = await params;
  const [page = "", id, ...rest] = slug;
  // A page is reachable only if it appears in that role's navigation.
  if (!Object.hasOwn(PANELS, panel) || rest.length || !pagesOf(panel).some((p) => p[0] === page)) notFound();
  return <PanelApp panel={panel} slug={page} id={id} />;
}
