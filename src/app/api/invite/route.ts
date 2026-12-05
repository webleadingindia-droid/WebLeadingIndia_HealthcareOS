// The only place the service role key is used. The caller's right to invite is checked first.
import { DataError, ROLE_NAMES, inviteSchema, loadSession, mayInvite } from "@/server/data";
import { handle } from "@/server/http";
import { api, requireUser } from "@/server/supabase";

export const POST = (request: Request) => handle(request, async (body) => {
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) throw new DataError("Enter a name, a valid email and a role");
  const { name, email, role, branch } = parsed.data;
  const { user, rest, org } = await requireUser();
  const session = await loadSession(rest, user, org);
  const platformRole = ["super-owner", "saas-admin", "support", "finance"].includes(role);
  const orgId = platformRole ? "" : session.orgId || parsed.data.orgId || "";
  if (!mayInvite(session, role, orgId)) throw new DataError("You cannot invite someone with that role", 403);

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new DataError("Invitations need SUPABASE_SERVICE_ROLE_KEY on the server", 503);
  const admin = (path: string, method = "GET", data?: unknown) => api(path, { method, body: data, key: secret, token: secret, prefer: method === "POST" ? "return=representation" : undefined });

  let branchId = "";
  if (["branch", "reception"].includes(role)) {
    const found = await rest(`branches?organisation_id=eq.${encodeURIComponent(orgId)}&name=eq.${encodeURIComponent(branch ?? "")}`);
    branchId = found.data?.[0]?.id ?? "";
    if (!branchId) throw new DataError("Choose a branch for this role");
  } else if (branch) {
    branchId = (await rest(`branches?organisation_id=eq.${encodeURIComponent(orgId)}&name=eq.${encodeURIComponent(branch)}`)).data?.[0]?.id ?? "";
  }
  // Records link to people by name, so names must be unique inside an organisation.
  if (orgId) {
    const members = await admin(`/rest/v1/user_roles?organisation_id=eq.${encodeURIComponent(orgId)}&select=profiles(full_name)`);
    if (members.data?.some((m: any) => m.profiles?.full_name?.toLowerCase() === name.toLowerCase())) throw new DataError(`Someone named ${name} is already in this organisation`, 409);
  }
  const back = process.env.APP_URL ?? "http://localhost:3000";
  const invited = await admin(`/auth/v1/invite?redirect_to=${encodeURIComponent(`${back}/reset-password`)}`, "POST", { email, data: { full_name: name } });
  if (invited.status !== 200) throw new DataError(invited.status === 422 ? "That email already has an account" : "The invitation could not be sent", 409);
  const userId = invited.data.id as string;

  const saved = platformRole
    ? await admin("/rest/v1/platform_admins", "POST", { user_id: userId, role_key: role })
    : await admin("/rest/v1/user_roles", "POST", { organisation_id: orgId, user_id: userId, role_key: role, status: "Invited" });
  if (saved.status >= 300) {
    await admin(`/auth/v1/admin/users/${userId}`, "DELETE"); // do not leave an account without a role
    throw new DataError(`Could not assign the ${ROLE_NAMES[role]} role`);
  }
  if (branchId) await admin("/rest/v1/user_branch_access", "POST", { organisation_id: orgId, user_id: userId, branch_id: branchId });
  return { id: `${orgId || "platform"}:${userId}` };
});
