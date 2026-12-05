// Translates the app's records to database rows. Every call runs with the signed-in user's token, so RLS decides access.
// No Next.js imports here, which keeps it testable on its own.
import { z } from "zod";
import type { DB, Session } from "@/types";

export type Rest = (path: string, init?: { method?: string; body?: unknown; prefer?: string }) => Promise<{ status: number; data: any }>;
export class DataError extends Error { constructor(message: string, public status = 400) { super(message); } }

type Kind = "s" | "n" | "d" | "d?" | "s?" | "b" | "j";
interface Spec { table: string; org: boolean; cols: Record<string, [string, Kind]> }
const c = (list: string): Spec["cols"] =>
  Object.fromEntries(list.split(" ").map((item) => {
    const [name, kind = "s"] = item.split(":");
    const [app, db = app] = name.split("=");
    return [app, [db, kind as Kind]];
  }));
const spec = (table: string, org: boolean, cols: string): Spec => ({ table, org, cols: c(cols) });

export const SPECS: Record<string, Spec> = {
  orgs: spec("organisations", false, "name type city plan status owner=owner_name email=owner_email joined:d storageGb=storage_gb:n"),
  plans: spec("subscription_plans", false, "name price:n users:n branches:n storageGb=storage_gb:n features"),
  subPayments: spec("subscriptions", false, "plan amount:n date:d due:d status method"),
  tickets: spec("support_tickets", false, "subject category priority status assignee created:d resolution messages:j"),
  branches: spec("branches", true, "name city phone manager status"),
  services: spec("services", true, "name department price:n active"),
  leads: spec("leads", true, "name phone email source service counsellor branch status priority value:n nextFollowup=next_followup:d? notes created:d lostReason=lost_reason:s?"),
  patients: spec("patients", true, "name phone email gender age:n city branch registered:d leadId=lead_id:s?"),
  followups: spec("followups", true, "leadId=lead_id patient staff branch date:d time channel status outcome notes"),
  appointments: spec("appointments", true, "patient doctor department branch date:d time type status"),
  cases: spec("treatment_plans", true, "leadId=lead_id patient service branch counsellor doctor stage consultation estimated:n quoted:n lostReason=lost_reason updated:d"),
  invoices: spec("invoices", true, "patient leadId=lead_id:s? service branch date:d due:d amount:n discount:n taxRate=tax_rate:n cancelled:b"),
  payments: spec("payments", true, "invoiceId=invoice_id date:d amount:n method reference kind"),
  tasks: spec("staff_tasks", true, "title assignee branch due:d priority status"),
  notices: spec("notifications", true, "title body type date:d read:b"),
};

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");
const kinds: Record<Kind, z.ZodTypeAny> = {
  s: z.string().max(2000).nullable().transform((v) => v ?? ""),
  "s?": z.string().max(2000).nullable().transform((v) => v || null),
  n: z.number().finite().min(0).max(1e12),
  d: day,
  "d?": z.union([day, z.literal(""), z.null()]).transform((v) => v || null),
  b: z.boolean(),
  j: z.array(z.object({ from: z.string().max(200), text: z.string().max(4000), date: day })).max(500),
};
const idSchema = z.string().min(1).max(100).regex(/^[A-Za-z0-9_:-]+$/, "Invalid record id");

/** Whitelists and validates a record from the browser. Unknown keys are dropped. */
export function toRow(collection: string, record: Record<string, unknown>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [app, [db, kind]] of Object.entries(SPECS[collection].cols)) {
    if (!Object.hasOwn(record, app)) continue;
    const parsed = kinds[kind].safeParse(record[app]);
    if (!parsed.success) throw new DataError(`${app}: ${parsed.error.issues[0].message}`);
    row[db] = parsed.data;
  }
  return row;
}
const fromRow = (collection: string, row: any) => ({
  id: row.id,
  ...Object.fromEntries(Object.entries(SPECS[collection].cols).map(([app, [db, kind]]) => [app, row[db] ?? (kind === "n" ? 0 : kind === "b" ? false : kind === "j" ? [] : "")])),
});

const SAFE_CODES: Record<string, [string, number]> = { "23505": ["This record already exists", 409], "42501": ["You do not have permission to do that", 403] };
async function call(rest: Rest, path: string, init?: Parameters<Rest>[1]): Promise<any> {
  const { status, data } = await rest(path, init);
  if (status < 300) return data;
  if (status === 401) throw new DataError("Please sign in again", 401);
  const known = SAFE_CODES[data?.code];
  if (known) throw new DataError(...known);
  // Messages raised by our own triggers are safe to show; anything else stays generic.
  if (["23503", "23514", "P0001"].includes(data?.code) && !/constraint/i.test(data.message)) throw new DataError(data.message);
  if (data?.code?.startsWith("23")) throw new DataError("The database rejected these values");
  throw new DataError("The request could not be completed", status >= 500 ? 502 : 400);
}
async function all(rest: Rest, query: string): Promise<any[]> {
  const out: any[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const page = await call(rest, `${query}${query.includes("?") ? "&" : "?"}limit=1000&offset=${offset}`);
    out.push(...page);
    if (page.length < 1000) break;
  }
  return out;
}

export const ROLE_NAMES: Record<string, string> = {
  "super-owner": "Super Owner", "saas-admin": "SaaS Admin", support: "Support Admin", finance: "Finance Admin",
  owner: "Organisation Owner", clinic: "Clinic Admin", branch: "Branch Manager", reception: "Receptionist", counsellor: "Counsellor", doctor: "Doctor", billing: "Finance Staff",
};
const eq = (v: string) => `eq.${encodeURIComponent(v)}`;

export async function loadSession(rest: Rest, user: { id: string; email: string }, wantedOrg?: string): Promise<Session> {
  await call(rest, "rpc/touch_session", { method: "POST", body: {} });
  const [profile] = await call(rest, `profiles?id=${eq(user.id)}`);
  const name = profile?.full_name || user.email;
  const [admin] = await call(rest, `platform_admins?user_id=${eq(user.id)}&active=eq.true`);
  const base = { userId: user.id, email: user.email, name };
  if (admin) return { ...base, panel: admin.role_key, orgId: "", orgName: "", orgs: [], branch: "" };
  const memberships = (await call(rest, `user_roles?user_id=${eq(user.id)}`)).filter((m: any) => m.status !== "Disabled");
  const orgs = (await all(rest, "organisations?order=name")).filter((o) => memberships.some((m: any) => m.organisation_id === o.id) && ["Active", "Trial"].includes(o.status));
  const org = orgs.find((o) => o.id === wantedOrg) ?? orgs[0];
  if (!org) throw new DataError("Your account has no active organisation. Contact your administrator.", 403);
  const panel = memberships.find((m: any) => m.organisation_id === org.id).role_key;
  const [access] = await call(rest, `user_branch_access?organisation_id=${eq(org.id)}&user_id=${eq(user.id)}`);
  const [branch] = access ? await call(rest, `branches?organisation_id=${eq(org.id)}&id=${eq(access.branch_id)}`) : [undefined];
  return { ...base, panel, orgId: org.id, orgName: org.name, orgs: orgs.map((o) => ({ id: o.id, name: o.name })), branch: branch?.name ?? "" };
}

const settingScope = (s: Session, name: string) => (name === "profile" ? `user:${s.userId}` : s.orgId || "platform");

export async function loadAll(rest: Rest, s: Session): Promise<{ db: DB; settings: Record<string, object> }> {
  const inOrg = s.orgId ? `organisation_id=${eq(s.orgId)}&` : "";
  const empty: DB = { orgs: [], branches: [], staff: [], leads: [], patients: [], followups: [], appointments: [], services: [], cases: [], invoices: [], payments: [], tasks: [], notices: [], tickets: [], plans: [], subPayments: [], audit: [], flags: {} };
  const db: any = empty;
  const read = async (key: string, query: string) => { db[key] = (await all(rest, query)).map((r) => fromRow(key, r)); };
  if (s.orgId) {
    await Promise.all(["branches", "services", "leads", "patients", "followups", "appointments", "cases", "invoices", "payments", "tasks", "notices"]
      .map((k) => read(k, `${SPECS[k].table}?${inOrg}order=${k === "branches" || k === "services" ? "name" : "created_at.desc"}`)));
  }
  const orgRows = await call(rest, "rpc/platform_organisations", { method: "POST", body: {} });
  db.orgs = orgRows.filter((o: any) => !s.orgId || o.id === s.orgId).map((o: any) => ({ ...fromRow("orgs", o), users: o.users, branches: o.branches, mrr: Number(o.mrr), storageGb: Number(o.storage_gb) }));
  const orgName = new Map<string, string>(orgRows.map((o: any) => [o.id, o.name]));
  await read("plans", "subscription_plans?order=price");
  db.subPayments = (await all(rest, "subscriptions?order=date.desc")).map((r) => ({ ...fromRow("subPayments", r), org: orgName.get(r.organisation_id) ?? "" }));
  db.tickets = (await all(rest, "support_tickets?order=created_at.desc")).map((r) => ({ ...fromRow("tickets", r), org: orgName.get(r.organisation_id) ?? "" }));
  db.audit = (await call(rest, "audit_logs?order=created_at.desc&limit=500")).map((a: any) => ({ id: String(a.id), date: a.created_at.slice(0, 10), actor: a.actor, action: a.action, entity: a.entity, ip: "—" }));

  // People: members of the organisation, or for the platform team its admins and organisation owners.
  const members = await all(rest, `user_roles?${inOrg}order=created_at`);
  const admins = s.orgId ? [] : await all(rest, "platform_admins?order=created_at");
  const profiles = new Map<string, any>((await all(rest, "profiles?order=full_name")).map((p) => [p.id, p]));
  const access = s.orgId ? await all(rest, `user_branch_access?organisation_id=${eq(s.orgId)}`) : [];
  const branchName = new Map<string, string>(db.branches.map((b: any) => [b.id, b.name]));
  const person = (id: string, userId: string, role: string, status: string, org: string) => {
    const p = profiles.get(userId);
    return { id, name: p?.full_name ?? "", email: p?.email ?? "", role: ROLE_NAMES[role], status, org, lastActive: p?.last_active ?? "",
      branch: branchName.get(access.find((a) => a.user_id === userId)?.branch_id) ?? "" };
  };
  db.staff = [
    ...admins.map((a) => person(`platform:${a.user_id}`, a.user_id, a.role_key, a.active ? "Active" : "Disabled", "Platform")),
    ...members.filter((m) => s.orgId || m.role_key === "owner").map((m) => person(`${m.organisation_id}:${m.user_id}`, m.user_id, m.role_key, m.status, orgName.get(m.organisation_id) ?? "")),
  ];

  // Real file usage replaces the stored figure.
  const usage: any[] = (await call(rest, "rpc/storage_usage", { method: "POST", body: {} })) ?? [];
  db.orgs = db.orgs.map((o: any) => ({ ...o, storageGb: Math.round(((Number(usage.find((u) => u.organisation_id === o.id)?.bytes) || 0) / 1e9) * 1000) / 1000 }));

  const settings: Record<string, object> = {};
  for (const row of await all(rest, "app_settings?order=key")) {
    if (typeof row.value === "boolean") {
      if (row.scope === (s.orgId || "platform")) db.flags[row.key] = row.value;
      // The platform team sees each organisation's feature switches.
      else if (!s.orgId && row.key.startsWith("feature:")) db.flags[`feature:${row.scope}:${row.key.slice(8)}`] = row.value;
      continue;
    }
    const name = row.key.replace("settings:", "");
    if (row.scope === settingScope(s, name)) settings[name] = row.value;
  }
  return { db, settings };
}

export const writeSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add"), collection: z.string(), row: z.record(z.unknown()) }),
  z.object({ op: z.literal("update"), collection: z.string(), id: idSchema, row: z.record(z.unknown()) }),
  z.object({ op: z.literal("remove"), collection: z.string(), id: idSchema }),
  z.object({ op: z.literal("flag"), key: z.string().min(1).max(200), value: z.boolean() }),
  z.object({ op: z.literal("setting"), name: z.enum(["profile", "org", "platform", "finance"]), value: z.record(z.union([z.string().max(2000), z.number()])) }),
]);

export async function write(rest: Rest, s: Session, input: unknown): Promise<{ id: string }> {
  const parsed = writeSchema.safeParse(input);
  if (!parsed.success) throw new DataError("Invalid request");
  const w = parsed.data;
  if (w.op === "flag" || w.op === "setting") {
    // "feature:<organisation>:<name>" is stored under that organisation so its members and the database can see it.
    const feature = w.op === "flag" ? /^feature:([^:]+):(.+)$/.exec(w.key) : null;
    const body = w.op === "flag" ? (feature ? { scope: feature[1], key: `feature:${feature[2]}`, value: w.value } : { scope: s.orgId || "platform", key: w.key, value: w.value }) : { scope: settingScope(s, w.name), key: `settings:${w.name}`, value: w.value };
    await call(rest, "app_settings?on_conflict=scope,key", { method: "POST", body, prefer: "resolution=merge-duplicates,return=representation" });
    return { id: body.key };
  }
  // The browser never chooses the organisation: it comes from the signed-in session.
  if (w.collection === "staff") {
    if (w.op !== "update") throw new DataError("Use an invitation to add people");
    const [scope, userId] = w.id.split(":");
    if (w.row.role !== undefined) {
      const change = z.object({ role: z.string(), branch: z.string().max(120).default("") }).safeParse(w.row);
      const key = change.success ? Object.keys(ROLE_NAMES).find((k) => ROLE_NAMES[k] === change.data.role) : undefined;
      if (!key || !userId || !s.orgId || scope !== s.orgId) throw new DataError("Invalid request");
      await call(rest, "rpc/set_member", { method: "POST", body: { org: s.orgId, member: userId, new_role: key, branch_name: change.data!.branch } });
      return { id: w.id };
    }
    const status = z.enum(["Active", "Disabled"]).safeParse(w.row.status);
    if (!status.success || !userId || (s.orgId && scope !== s.orgId)) throw new DataError("Invalid request");
    const done = scope === "platform"
      ? await call(rest, `platform_admins?user_id=${eq(userId)}`, { method: "PATCH", body: { active: status.data === "Active" }, prefer: "return=representation" })
      : await call(rest, `user_roles?organisation_id=${eq(scope)}&user_id=${eq(userId)}`, { method: "PATCH", body: { status: status.data }, prefer: "return=representation" });
    if (!done.length) throw new DataError("You do not have permission to do that", 403);
    return { id: w.id };
  }
  if (!Object.hasOwn(SPECS, w.collection)) throw new DataError("Unknown record type");
  const { table, org } = SPECS[w.collection];
  if (org && !s.orgId) throw new DataError("You do not have permission to do that", 403);
  const filter = (id: string) => `${table}?id=${eq(id)}${org ? `&organisation_id=${eq(s.orgId)}` : ""}`;
  if (w.op === "remove") {
    const done = await call(rest, filter(w.id), { method: "DELETE", prefer: "return=representation" });
    if (!done.length) throw new DataError("You do not have permission to do that", 403);
    return { id: w.id };
  }
  const row = toRow(w.collection, w.row);
  if (w.collection === "tickets" || w.collection === "subPayments") {
    // These name their organisation; RLS checks the user may act for it.
    if (w.op === "add") {
      const [o] = s.orgId ? [{ id: s.orgId }] : await call(rest, `organisations?name=${eq(String(w.row.org ?? ""))}`);
      if (!o) throw new DataError("Unknown organisation");
      row.organisation_id = o.id;
    }
  }
  if (org && w.op === "add") row.organisation_id = s.orgId;
  if (w.op === "add") {
    if (w.row.id !== undefined) row.id = idSchema.parse(w.row.id);
    const [created] = await call(rest, table, { method: "POST", body: row, prefer: "return=representation" });
    return { id: created.id };
  }
  if (!Object.keys(row).length) return { id: w.id };
  const done = await call(rest, filter(w.id), { method: "PATCH", body: row, prefer: "return=representation" });
  if (!done.length) throw new DataError("You do not have permission to change this record", 403);
  return { id: w.id };
}

export const inviteSchema = z.object({
  name: z.string().trim().min(2).max(120), email: z.string().trim().toLowerCase().email().max(200),
  role: z.enum(Object.keys(ROLE_NAMES) as [string, ...string[]]), orgId: z.string().max(100).optional(), branch: z.string().max(120).optional(),
});
/** Who may invite which role. Checked on the server before the service key is used. */
export function mayInvite(s: Session, role: string, orgId: string): boolean {
  const platformRole = ["super-owner", "saas-admin", "support", "finance"].includes(role);
  if (s.panel === "super-owner") return platformRole ? role !== "super-owner" : role === "owner" && !!orgId;
  if (s.panel === "saas-admin") return role === "owner" && !!orgId;
  if (platformRole || orgId !== s.orgId || role === "owner") return false;
  if (s.panel === "owner") return true;
  return s.panel === "clinic" && role !== "clinic";
}
