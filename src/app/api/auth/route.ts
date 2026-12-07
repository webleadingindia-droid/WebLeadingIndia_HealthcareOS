import { cookies } from "next/headers";
import { z } from "zod";
import { DataError, loadSession, toLoginEmail } from "@/server/data";
import { handle } from "@/server/http";
import { ACCESS, ORG, api, clearTokens, requireUser, restFor, saveTokens } from "@/server/supabase";

const email = z.string().trim().toLowerCase().email();
const password = z.string().min(8).max(72);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), email: z.string().trim().toLowerCase().min(3).max(200), password: z.string().min(1).max(72) }),
  z.object({ action: z.literal("logout") }),
  z.object({ action: z.literal("brand"), code: z.string().trim().toLowerCase().regex(/^[a-z0-9]{3,20}$/) }),
  z.object({ action: z.literal("recover"), email }),
  z.object({ action: z.literal("set-password"), token: z.string().min(20).max(4000), password }),
  z.object({ action: z.literal("change-password"), password }),
  z.object({ action: z.literal("switch-org"), orgId: z.string().max(100) }),
]);

export const POST = (request: Request) => handle(request, async (body) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new DataError("Check the details and try again. Passwords need at least 8 characters.");
  const input = parsed.data;
  switch (input.action) {
    case "login": {
      const res = await api("/auth/v1/token?grant_type=password", { method: "POST", body: { email: toLoginEmail(input.email), password: input.password } });
      if (res.status === 429) throw new DataError("Too many attempts. Wait a minute and try again.", 429);
      if (res.status !== 200) throw new DataError("Incorrect email, login ID or password", 401);
      const session = await loadSession(restFor(res.data.access_token), res.data.user);
      await saveTokens(res.data);
      (await cookies()).delete("wli-demo");
      return { panel: session.panel, mustChange: session.mustChange };
    }
    case "brand": {
      const res = await api("/rest/v1/rpc/login_brand", { method: "POST", body: { code: input.code } });
      return { brand: res.status === 200 ? res.data?.[0] ?? null : null };
    }
    case "logout": {
      const token = (await cookies()).get(ACCESS)?.value;
      if (token) await api("/auth/v1/logout", { method: "POST", token });
      await clearTokens();
      return;
    }
    case "recover": {
      const back = process.env.APP_URL ?? "http://localhost:3000";
      await api(`/auth/v1/recover?redirect_to=${encodeURIComponent(`${back}/reset-password`)}`, { method: "POST", body: { email: input.email } });
      return; // same answer whether or not the account exists
    }
    case "set-password": {
      const res = await api("/auth/v1/user", { method: "PUT", token: input.token, body: { password: input.password } });
      if (res.status !== 200) throw new DataError("This link has expired. Request a new one.", 401);
      await restFor(input.token)("rpc/password_changed", { method: "POST", body: {} });
      return;
    }
    case "change-password": {
      const { token, rest } = await requireUser();
      const res = await api("/auth/v1/user", { method: "PUT", token, body: { password: input.password } });
      if (res.status !== 200) throw new DataError(res.data?.msg ?? "Password could not be changed");
      await rest("rpc/password_changed", { method: "POST", body: {} });
      return;
    }
    case "switch-org": {
      const { user, rest } = await requireUser();
      const session = await loadSession(rest, user, input.orgId);
      if (session.orgId !== input.orgId) throw new DataError("You do not belong to that organisation", 403);
      (await cookies()).set(ORG, input.orgId, { httpOnly: true, sameSite: "lax", path: "/" });
      return { panel: session.panel };
    }
  }
});
