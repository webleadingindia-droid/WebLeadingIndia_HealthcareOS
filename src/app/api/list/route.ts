// One page of a list, with search, filters and sorting done in the database. Access is decided by row level security.
import { DataError, LIST_NAMES, listPage, loadSession } from "@/server/data";
import { handle } from "@/server/http";
import { requireUser } from "@/server/supabase";

export const GET = (request: Request) => handle(request, async () => {
  const { user, rest, org } = await requireUser();
  const session = await loadSession(rest, user, org);
  const p = new URL(request.url).searchParams;
  if (p.get("org") !== session.orgId) throw new DataError("Your organisation changed. Reload the page.", 409);
  const collection = p.get("c") ?? "";
  if (!LIST_NAMES.includes(collection)) throw new DataError("Unknown list");
  return { orgId: session.orgId, ...(await listPage(rest, session, collection, p)) };
});
