// Creating accounts and resetting passwords. The only place the service role key is used, and only after the caller's right is checked.
import { randomInt } from "crypto";
import { z } from "zod";
import { DataError, ROLE_NAMES, inviteSchema, loadSession, mayInvite, toLoginEmail } from "@/server/data";
import { handle } from "@/server/http";
import { api, requireUser } from "@/server/supabase";

const PLATFORM = ["super-owner", "saas-admin", "support", "finance"];
const enc = encodeURIComponent;
const resetSchema = z.object({ action: z.literal("reset"), id: z.string().max(200).regex(/^[A-Za-z0-9_:-]+$/) });

/** Easy to read out, hard to guess. Shown once to the person creating the account. */
function temporaryPassword() {
  const sets = ["ABCDEFGHJKMNPQRSTUVWXYZ", "abcdefghjkmnpqrstuvwxyz", "23456789"];
  const pick = (s: string) => s[randomInt(s.length)];
  const group = () => [pick(sets[0]), pick(sets[1]), pick(sets[1]), pick(sets[2])].join("");
  return `${group()}-${group()}-${group()}`;
}

export const POST = (request: Request) => handle(request, async (body) => {
  const { user, rest, org } = await requireUser();
  const session = await loadSession(rest, user, org);
  if (session.mustChange) throw new DataError("Set your new password first", 403);
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admin = (path: string, method = "GET", data?: unknown) => {
    if (!secret) throw new DataError("Adding people needs SUPABASE_SERVICE_ROLE_KEY on the server", 503);
    return api(path, { method, body: data, key: secret, token: secret, prefer: method === "POST" ? "return=representation" : undefined });
  };
  const requireChange = (userId: string) => admin(`/rest/v1/profiles?id=eq.${enc(userId)}`, "PATCH", { must_change_password: true });

  if (body?.action === "reset") {
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) throw new DataError("Invalid request");
    const [scope, userId] = parsed.data.id.split(":");
    if (!userId || userId === session.userId) throw new DataError("Use Profile settings to change your own password", 403);
    const platformTarget = (await admin(`/rest/v1/platform_admins?user_id=eq.${enc(userId)}`)).data?.[0];
    const memberships: any[] = (await admin(`/rest/v1/user_roles?user_id=eq.${enc(userId)}`)).data ?? [];
    let allowed = false;
    if (scope === "platform") allowed = session.panel === "super-owner" && !!platformTarget && platformTarget.role_key !== "super-owner";
    else {
      const target = memberships.find((m) => m.organisation_id === scope);
      if (target && !platformTarget) {
        if (PLATFORM.includes(session.panel)) allowed = mayInvite(session, target.role_key, scope);
        // A clinic cannot reset someone who also belongs to another organisation: that password opens both.
        else allowed = scope === session.orgId && memberships.length === 1 && mayInvite(session, target.role_key, scope);
      }
    }
    if (!allowed) throw new DataError("You cannot reset this person's password", 403);
    const password = temporaryPassword();
    const done = await admin(`/auth/v1/admin/users/${enc(userId)}`, "PUT", { password });
    if (done.status !== 200) throw new DataError("The password could not be reset");
    await requireChange(userId);
    await admin("/rest/v1/audit_logs", "POST", { organisation_id: scope === "platform" ? null : scope, actor_id: session.userId, actor: session.name, action: "Password reset", entity: userId });
    return { password };
  }

  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) throw new DataError("Enter a name, a valid email or login ID, and a role");
  const { name, email: entered, role, method } = parsed.data;
  const branch = parsed.data.branch ?? "";
  const email = toLoginEmail(entered);
  const platformRole = PLATFORM.includes(role);
  const orgId = platformRole ? "" : session.orgId || parsed.data.orgId || "";
  if (!mayInvite(session, role, orgId)) throw new DataError("You cannot add someone with that role", 403);
  if (!secret) throw new DataError("Adding people needs SUPABASE_SERVICE_ROLE_KEY on the server", 503);

  let branchId = "";
  if (branch) branchId = (await rest(`branches?organisation_id=eq.${enc(orgId)}&name=eq.${enc(branch)}`)).data?.[0]?.id ?? "";
  if (["branch", "reception"].includes(role) && !branchId) throw new DataError("Choose a branch for this role");
  // Records link to people by name, so names must be unique inside an organisation.
  if (orgId) {
    const members = await admin(`/rest/v1/user_roles?organisation_id=eq.${enc(orgId)}&select=profiles(full_name)`);
    if (members.data?.some((m: any) => m.profiles?.full_name?.toLowerCase() === name.toLowerCase())) throw new DataError(`Someone named ${name} is already in this organisation`, 409);
  }

  const password = method === "password" ? temporaryPassword() : "";
  const back = process.env.APP_URL ?? "http://localhost:3000";
  const created = password
    ? await admin("/auth/v1/admin/users", "POST", { email, password, email_confirm: true, user_metadata: { full_name: name } })
    : await admin(`/auth/v1/invite?redirect_to=${enc(`${back}/reset-password`)}`, "POST", { email, data: { full_name: name } });
  if (created.status >= 300) throw new DataError(created.status === 422 ? "That email or login ID already has an account" : password ? "The account could not be created" : "The invitation could not be sent", 409);
  const userId = created.data.id as string;
  const remove = () => admin(`/auth/v1/admin/users/${userId}`, "DELETE"); // never leave an account without a role

  const saved = platformRole
    ? await admin("/rest/v1/platform_admins", "POST", { user_id: userId, role_key: role })
    : await admin("/rest/v1/user_roles", "POST", { organisation_id: orgId, user_id: userId, role_key: role, status: "Invited" });
  if (saved.status >= 300) {
    await remove();
    // Plan limit messages come from our own database rule and are safe to show.
    throw new DataError(saved.data?.code === "P0001" ? saved.data.message : `Could not assign the ${ROLE_NAMES[role]} role`);
  }
  if (branchId) await admin("/rest/v1/user_branch_access", "POST", { organisation_id: orgId, user_id: userId, branch_id: branchId });
  if (password) await requireChange(userId);
  return { id: `${orgId || "platform"}:${userId}`, password, loginId: entered };
});
