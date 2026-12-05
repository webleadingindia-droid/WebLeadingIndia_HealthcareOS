// Server-only Supabase access over its REST APIs. Tokens live in httpOnly cookies and never reach browser code.
import { cookies } from "next/headers";
import type { Rest } from "./data";
import { DataError } from "./data";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const ACCESS = "wli-access", REFRESH = "wli-refresh", ORG = "wli-org";

export async function api(path: string, { method = "GET", body, token = ANON, key = ANON, prefer }: { method?: string; body?: unknown; token?: string; key?: string; prefer?: string } = {}) {
  if (!URL_ || !ANON) throw new DataError("Supabase is not configured", 503);
  const res = await fetch(`${URL_}${path}`, {
    method, cache: "no-store",
    headers: { apikey: key, ...(token.startsWith("sb_") ? {} : { Authorization: `Bearer ${token}` }), "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
  return { status: res.status, data };
}
export const restFor = (token: string): Rest => (path, init) => api(`/rest/v1/${path}`, { ...init, token });

const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
export async function saveTokens(t: { access_token: string; refresh_token: string; expires_in: number }) {
  const jar = await cookies();
  jar.set(ACCESS, t.access_token, { ...cookieOptions, maxAge: t.expires_in });
  jar.set(REFRESH, t.refresh_token, { ...cookieOptions, maxAge: 60 * 60 * 24 * 14 });
}
export async function clearTokens() {
  const jar = await cookies();
  for (const name of [ACCESS, REFRESH, ORG]) jar.delete(name);
}

/** The verified user and a REST client acting as them. Refreshes an expired session. Route handlers only. */
export async function requireUser() {
  const jar = await cookies();
  let token = jar.get(ACCESS)?.value;
  let user = token ? await api("/auth/v1/user", { token }) : null;
  if (!user || user.status !== 200) {
    const refresh = jar.get(REFRESH)?.value;
    const next = refresh ? await api("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: refresh } }) : null;
    if (!next || next.status !== 200) throw new DataError("Please sign in", 401);
    await saveTokens(next.data);
    token = next.data.access_token as string;
    user = { status: 200, data: next.data.user };
  }
  return { user: user.data as { id: string; email: string }, token: token!, rest: restFor(token!), org: jar.get(ORG)?.value };
}
