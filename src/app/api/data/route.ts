import { DataError, loadAll, loadSession, loadSome, write } from "@/server/data";
import { handle } from "@/server/http";
import { requireUser } from "@/server/supabase";

async function context() {
  const { user, rest, org } = await requireUser();
  return { rest, session: await loadSession(rest, user, org) };
}
export const GET = (request: Request) => handle(request, async () => {
  const { rest, session } = await context();
  const params = new URL(request.url).searchParams;
  const only = params.get("only"), since = params.get("since");
  if (only) return { orgId: session.orgId, ...(await loadSome(rest, session, only.split(",").slice(0, 20), since)) };
  return { session, ...(await loadAll(rest, session, since)) };
});
export const POST = (request: Request) => handle(request, async (body) => {
  const { rest, session } = await context();
  // The page states which organisation it is showing; refuse if another tab switched it.
  if (body?.orgId !== session.orgId) throw new DataError("Your organisation changed. Reload the page.", 409);
  return write(rest, session, body);
});
