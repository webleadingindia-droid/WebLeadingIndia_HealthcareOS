// Private organisation documents. Every storage call uses the signed-in user's token, so storage policies decide access.
import { DataError, loadSession } from "@/server/data";
import { handle } from "@/server/http";
import { requireUser } from "@/server/supabase";

const BUCKET = "org-files";
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };

async function context() {
  const { user, rest, org, token } = await requireUser();
  const session = await loadSession(rest, user, org);
  if (session.mustChange || !["owner", "clinic", "billing"].includes(session.panel)) throw new DataError("You do not have permission to do that", 403);
  const call = (path: string, init: RequestInit = {}) => fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/${path}`, {
    ...init, cache: "no-store", headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", Authorization: `Bearer ${token}`, ...init.headers },
  });
  return { session, call, rest };
}
/** A stored name is a single path segment inside the organisation's folder. */
function safeName(name: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]{0,150}$/.test(name)) throw new DataError("Invalid file name");
  return name;
}
const objectPath = (org: string, name: string) => `${BUCKET}/${encodeURIComponent(org)}/${encodeURIComponent(safeName(name))}`;
const failure = (e: unknown) => {
  if (!(e instanceof DataError)) console.error("Files error:", e instanceof Error ? e.message : e);
  return Response.json({ error: e instanceof DataError ? e.message : "Something went wrong" }, { status: e instanceof DataError ? e.status : 500 });
};

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name");
  if (!name) return handle(request, async () => {
    const { session, call } = await context();
    const res = await call(`object/list/${BUCKET}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefix: `${session.orgId}/`, limit: 500, sortBy: { column: "created_at", order: "desc" } }) });
    if (!res.ok) throw new DataError("Files could not be listed", 502);
    const rows: any[] = await res.json();
    return { files: rows.filter((f) => f.id).map((f) => ({ name: f.name, size: f.metadata?.size ?? 0, date: String(f.created_at ?? "").slice(0, 10) })) };
  });
  try {
    const { session, call } = await context();
    const res = await call(`object/authenticated/${objectPath(session.orgId, name)}`);
    if (!res.ok) throw new DataError("File not found", 404);
    // Always a download, never rendered on our origin.
    return new Response(res.body, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
  } catch (e) { return failure(e); }
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return handle(request, async (body) => {
    const { session, call } = await context();
    if (body?.action !== "delete" || body?.orgId !== session.orgId) throw new DataError("Invalid request");
    const res = await call(`object/${objectPath(session.orgId, String(body.name))}`, { method: "DELETE" });
    if (!res.ok) throw new DataError("The file could not be deleted", 502);
    return { ok: true };
  });
  // Uploads are multipart, so the JSON wrapper cannot check them; apply the same origin rule here.
  try {
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (!origin || new URL(origin).host !== host) throw new DataError("Request blocked", 403);
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 10_000) throw new DataError("Files can be up to 5 MB", 413);
    const { session, call, rest } = await context();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) throw new DataError("Choose a file");
    if (form.get("orgId") !== session.orgId) throw new DataError("Your organisation changed. Reload the page.", 409);
    if (file.size > MAX_BYTES) throw new DataError("Files can be up to 5 MB", 413);
    const type = TYPES[file.name.split(".").pop()!.toLowerCase()];
    if (!type) throw new DataError("Allowed: PDF, images, CSV, Excel and Word files");
    const room = await rest("rpc/storage_room", { method: "POST", body: { org: session.orgId } });
    if (room.status !== 200 || Number(room.data) < file.size) throw new DataError("Storage limit of your plan is reached. Delete files or upgrade.", 413);
    const name = `${Date.now()} ${file.name.replace(/[^A-Za-z0-9._ -]/g, "_").slice(-120)}`;
    const res = await call(`object/${objectPath(session.orgId, name)}`, { method: "POST", headers: { "Content-Type": type }, body: await file.arrayBuffer() });
    if (!res.ok) throw new DataError("The file could not be saved", res.status === 403 ? 403 : 502);
    return Response.json({ name });
  } catch (e) { return failure(e); }
}
