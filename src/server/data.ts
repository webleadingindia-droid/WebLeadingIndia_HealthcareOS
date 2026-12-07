// Translates the app's records to database rows. Every call runs with the signed-in user's token, so RLS decides access.
// No Next.js imports here, which keeps it testable on its own.
import { z } from "zod";
import type { DB, Session } from "@/types";

export type Rest = (path: string, init?: { method?: string; body?: unknown; prefer?: string }) => Promise<{ status: number; data: any; count?: number }>;
export class DataError extends Error { constructor(message: string, public status = 400) { super(message); } }

// "ro" columns are read but never written from the browser.
type Kind = "s" | "n" | "n?" | "d" | "d?" | "s?" | "b" | "j" | "a" | "ro";
interface Spec { table: string; org: boolean; cols: Record<string, [string, Kind]> }
const c = (list: string): Spec["cols"] =>
  Object.fromEntries(list.split(" ").map((item) => {
    const [name, kind = "s"] = item.split(":");
    const [app, db = app] = name.split("=");
    return [app, [db, kind as Kind]];
  }));
const spec = (table: string, org: boolean, cols: string): Spec => ({ table, org, cols: c(cols) });

export const SPECS: Record<string, Spec> = {
  orgs: spec("organisations", false, "name type city plan status owner=owner_name email=owner_email joined:d storageGb=storage_gb:n expiresOn=expires_on:d? maxUsers=max_users:n? maxBranches=max_branches:n? maxStorageGb=max_storage_gb:n? address phone loginCode=login_code:ro logo:ro"),
  plans: spec("subscription_plans", false, "name price:n users:n branches:n storageGb=storage_gb:n features modules:a"),
  enquiries: spec("website_enquiries", false, "name:ro clinic:ro phone:ro email:ro city:ro message:ro status created=created_at:ro"),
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
  "n?": z.union([z.literal(""), z.null(), z.number().int().min(1).max(1e9)]).transform((v) => v || null),
  a: z.array(z.string().max(60)).max(20),
  ro: z.any(),
  j: z.array(z.object({ from: z.string().max(200), text: z.string().max(4000), date: day })).max(500),
};
const idSchema = z.string().min(1).max(100).regex(/^[A-Za-z0-9_:-]+$/, "Invalid record id");

/** Whitelists and validates a record from the browser. Unknown keys are dropped. */
export function toRow(collection: string, record: Record<string, unknown>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [app, [db, kind]] of Object.entries(SPECS[collection].cols)) {
    if (kind === "ro" || !Object.hasOwn(record, app)) continue;
    const parsed = kinds[kind].safeParse(record[app]);
    if (!parsed.success) throw new DataError(`${app}: ${parsed.error.issues[0].message}`);
    row[db] = parsed.data;
  }
  return row;
}
const fromRow = (collection: string, row: any) => ({
  id: row.id,
  ...Object.fromEntries(Object.entries(SPECS[collection].cols).map(([app, [db, kind]]) => [app, row[db] ?? (kind === "n" ? 0 : kind === "b" ? false : kind === "j" || kind === "a" ? [] : "")])),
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
const WINDOW_DAYS = 215; // covers the six-month trend charts
const addDaysIso = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);
/** Where the working set starts: about six months back by default, or any earlier date a report asks for. */
export const cutoffFrom = (since?: string | null) =>
  since === "all" ? "1900-01-01" : since && /^\d{4}-\d{2}-\d{2}$/.test(since) && since < addDaysIso(todayIndia(), -WINDOW_DAYS) ? since : addDaysIso(todayIndia(), -WINDOW_DAYS);

/** Reads every row, a thousand at a time and four pages together, so totals are never silently cut short. */
async function all(rest: Rest, query: string, init?: Parameters<Rest>[1]): Promise<any[]> {
  const page = (offset: number): Promise<any[]> => call(rest, `${query}${query.includes("?") ? "&" : "?"}limit=1000&offset=${offset}`, init);
  const out = await page(0);
  if (out.length < 1000) return out;
  for (let start = 1000; start < 500_000; start += 4000) {
    for (const rows of await Promise.all([0, 1, 2, 3].map((i) => page(start + i * 1000)))) {
      out.push(...rows);
      if (rows.length < 1000) return out;
    }
  }
  throw new DataError("There are too many records to load. Please contact support.", 413);
}

// People who sign in with a login ID instead of an email are stored under this domain.
const ID_DOMAIN = process.env.LOGIN_ID_DOMAIN || "login.webleadingindia.invalid";
export const toLoginEmail = (value: string) => (value.includes("@") ? value : `${value}@${ID_DOMAIN}`);
export const fromLoginEmail = (email: string) => (email.endsWith(`@${ID_DOMAIN}`) ? email.slice(0, -ID_DOMAIN.length - 1) : email);
const todayIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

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
  const base = { userId: user.id, email: fromLoginEmail(user.email), name, mustChange: !!profile?.must_change_password, expiresOn: "", logo: "" };
  if (admin) return { ...base, panel: admin.role_key, orgId: "", orgName: "", orgs: [], branch: "" };
  const memberships = (await call(rest, `user_roles?user_id=${eq(user.id)}`)).filter((m: any) => m.status !== "Disabled");
  const orgs = (await all(rest, "organisations?order=name")).filter((o) => memberships.some((m: any) => m.organisation_id === o.id) && ["Active", "Trial"].includes(o.status) && (!o.expires_on || o.expires_on >= todayIndia()));
  const org = orgs.find((o) => o.id === wantedOrg) ?? orgs[0];
  if (!org) throw new DataError("Your account has no active organisation. The subscription may have expired or access may be suspended. Contact your administrator.", 403);
  const panel = memberships.find((m: any) => m.organisation_id === org.id).role_key;
  const [access] = await call(rest, `user_branch_access?organisation_id=${eq(org.id)}&user_id=${eq(user.id)}`);
  const [branch] = access ? await call(rest, `branches?organisation_id=${eq(org.id)}&id=${eq(access.branch_id)}`) : [undefined];
  return { ...base, panel, orgId: org.id, orgName: org.name, expiresOn: org.expires_on ?? "", logo: org.logo ?? "", orgs: orgs.map((o) => ({ id: o.id, name: o.name })), branch: branch?.name ?? "" };
}

const settingScope = (s: Session, name: string) => (name === "profile" ? `user:${s.userId}` : s.orgId || "platform");

const ORG_COLLECTIONS = ["branches", "services", "leads", "patients", "followups", "appointments", "cases", "invoices", "payments", "tasks", "notices"];
const orderFor = (k: string) => (k === "branches" || k === "services" ? "name,id" : "created_at.desc,id");
/**
 * Screens work on a recent window: everything from the cutoff date, plus everything still open (unpaid invoices,
 * unfinished leads, open follow-ups and tasks). Older history is reached through the paged lists and by opening a record.
 */
async function readCollection(rest: Rest, s: Session, key: string, cutoff: string) {
  const org = `organisation_id=${eq(s.orgId)}`;
  const base = `${SPECS[key].table}?${org}&order=${orderFor(key)}`;
  const rows = await (async () => {
    switch (key) {
      case "leads": return all(rest, `${base}&or=(created.gte.${cutoff},status.not.in.(Converted,Lost))`);
      case "patients": return all(rest, `${base}&registered=gte.${cutoff}`);
      case "followups": return all(rest, `${base}&or=(date.gte.${cutoff},status.eq.Open)`);
      case "appointments": return all(rest, `${base}&date=gte.${cutoff}`);
      case "cases": return all(rest, `${base}&or=(updated.gte.${cutoff},stage.not.in.(Completed,Lost))`);
      case "tasks": return all(rest, `${base}&or=(due.gte.${cutoff},status.neq.Done)`);
      case "notices": return call(rest, `${base}&limit=100`);
      case "invoices": return all(rest, "rpc/working_invoices?order=date.desc,id", { method: "POST", body: { org: s.orgId, cutoff } });
      case "payments": return all(rest, "rpc/working_payments?order=date.desc,id", { method: "POST", body: { org: s.orgId, cutoff } });
      default: return all(rest, base);
    }
  })();
  return rows.map((r: any) => fromRow(key, r));
}

/** Only the named lists, used to refresh quickly after a save. */
export async function loadSome(rest: Rest, s: Session, names: string[], since?: string | null): Promise<{ db: Partial<DB> }> {
  const cutoff = cutoffFrom(since);
  const wanted = s.orgId && !s.mustChange ? names.filter((n) => ORG_COLLECTIONS.includes(n)) : [];
  return { db: Object.fromEntries(await Promise.all(wanted.map(async (k) => [k, await readCollection(rest, s, k, cutoff)]))) };
}

export async function loadAll(rest: Rest, s: Session, since?: string | null): Promise<{ db: DB; settings: Record<string, object>; since: string }> {
  const inOrg = s.orgId ? `organisation_id=${eq(s.orgId)}&` : "";
  const empty: DB = { orgs: [], branches: [], staff: [], leads: [], patients: [], followups: [], appointments: [], services: [], cases: [], invoices: [], payments: [], tasks: [], notices: [], tickets: [], plans: [], subPayments: [], audit: [], enquiries: [], flags: {} };
  if (s.mustChange) return { db: empty, settings: {}, since: "" }; // nothing is loaded until the temporary password is replaced
  const db: any = empty;
  const read = async (key: string, query: string) => { db[key] = (await all(rest, query)).map((r) => fromRow(key, r)); };
  const cutoff = cutoffFrom(since);
  if (s.orgId) await Promise.all(ORG_COLLECTIONS.map(async (k) => { db[k] = await readCollection(rest, s, k, cutoff); }));
  if (["super-owner", "saas-admin"].includes(s.panel)) await read("enquiries", "website_enquiries?order=created_at.desc");
  const orgRows = await call(rest, "rpc/platform_organisations", { method: "POST", body: {} });
  db.orgs = orgRows.filter((o: any) => !s.orgId || o.id === s.orgId).map((o: any) => ({ ...fromRow("orgs", o), users: o.users, branches: o.branches, mrr: Number(o.mrr), storageGb: Number(o.storage_gb) }));
  const orgName = new Map<string, string>(orgRows.map((o: any) => [o.id, o.name]));
  await read("plans", "subscription_plans?order=price");
  db.subPayments = (await all(rest, `subscriptions?${inOrg}order=date.desc`)).map((r) => ({ ...fromRow("subPayments", r), org: orgName.get(r.organisation_id) ?? "" }));
  db.tickets = (await all(rest, `support_tickets?${inOrg}order=created_at.desc`)).map((r) => ({ ...fromRow("tickets", r), org: orgName.get(r.organisation_id) ?? "" }));
  db.audit = (await call(rest, "audit_logs?order=created_at.desc&limit=500")).map((a: any) => ({ id: String(a.id), date: a.created_at.slice(0, 10), actor: a.actor, action: a.action, entity: a.entity, ip: "—" }));

  // People: members of the organisation, or for the platform team its admins and organisation owners.
  const members = await all(rest, `user_roles?${inOrg}order=created_at`);
  const admins = s.orgId ? [] : await all(rest, "platform_admins?order=created_at");
  const profiles = new Map<string, any>((await all(rest, "profiles?order=full_name")).map((p) => [p.id, p]));
  const access = s.orgId ? await all(rest, `user_branch_access?organisation_id=${eq(s.orgId)}`) : [];
  const branchName = new Map<string, string>(db.branches.map((b: any) => [b.id, b.name]));
  const person = (id: string, userId: string, role: string, status: string, org: string) => {
    const p = profiles.get(userId);
    return { id, name: p?.full_name ?? "", email: fromLoginEmail(p?.email ?? ""), role: ROLE_NAMES[role], status, org, lastActive: p?.last_active ?? "",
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
  return { db, settings, since: cutoff };
}

export const writeSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add"), collection: z.string(), row: z.record(z.unknown()) }),
  z.object({ op: z.literal("update"), collection: z.string(), id: idSchema, row: z.record(z.unknown()) }),
  z.object({ op: z.literal("remove"), collection: z.string(), id: idSchema }),
  z.object({ op: z.literal("reply"), id: idSchema, text: z.string().trim().min(1).max(4000) }),
  z.object({ op: z.literal("branding"), id: z.string().max(100).default(""), logo: z.string().max(200_000).regex(/^(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)?$/, "Invalid logo"), address: z.string().max(300), phone: z.string().max(40) }),
  z.object({ op: z.literal("flag"), key: z.string().min(1).max(200), value: z.boolean() }),
  z.object({ op: z.literal("setting"), name: z.enum(["profile", "org", "platform", "finance"]), value: z.record(z.union([z.string().max(2000), z.number()])) }),
]);

export async function write(rest: Rest, s: Session, input: unknown): Promise<{ id: string }> {
  const parsed = writeSchema.safeParse(input);
  if (!parsed.success) throw new DataError("Invalid request");
  if (s.mustChange) throw new DataError("Set your new password first", 403);
  const w = parsed.data;
  if (w.op === "reply") {
    await call(rest, "rpc/reply_ticket", { method: "POST", body: { ticket: w.id, body: w.text } });
    return { id: w.id };
  }
  if (w.op === "branding") {
    const org = s.orgId || w.id;
    await call(rest, "rpc/set_branding", { method: "POST", body: { org, new_logo: w.logo, new_address: w.address, new_phone: w.phone } });
    return { id: org };
  }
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
  name: z.string().trim().min(2).max(120),
  // An email address, or (with a temporary password) a short login ID.
  email: z.union([z.string().trim().toLowerCase().email().max(200), z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,40}$/)]),
  method: z.enum(["email", "password"]).default("email"),
  role: z.enum(Object.keys(ROLE_NAMES) as [string, ...string[]]), orgId: z.string().max(100).nullish(), branch: z.string().max(120).nullish(),
}).refine((v) => v.method === "password" || v.email.includes("@"), "An invitation email needs an email address");
/** Who may invite which role. Checked on the server before the service key is used. */
export function mayInvite(s: Session, role: string, orgId: string): boolean {
  const platformRole = ["super-owner", "saas-admin", "support", "finance"].includes(role);
  if (s.panel === "super-owner") return platformRole ? role !== "super-owner" : role === "owner" && !!orgId;
  if (s.panel === "saas-admin") return role === "owner" && !!orgId;
  if (platformRole || orgId !== s.orgId || role === "owner") return false;
  if (s.panel === "owner") return true;
  return s.panel === "clinic" && role !== "clinic";
}

// ---------- Paged lists: search, filters and sorting run in the database, one page at a time ----------
interface ListSpec { table: string; as: string; search: string[]; filters: string[]; sorts: Record<string, string>; where: Record<string, string>; order: string; branch?: boolean }
const sortsOf = (as: string, extra: Record<string, string> = {}) => ({ ...Object.fromEntries(Object.entries(SPECS[as].cols).map(([app, [db]]) => [app, db])), id: "id", ...extra });
const LISTS: Record<string, ListSpec> = {
  leads: { table: "leads", as: "leads", search: ["name", "phone", "id"], filters: ["service", "source", "counsellor", "status", "priority", "branch"], sorts: sortsOf("leads"), where: { id: "id", phone: "phone" }, order: "created_at.desc,id", branch: true },
  patients: { table: "patients", as: "patients", search: ["name", "phone", "id"], filters: ["gender", "branch"], sorts: sortsOf("patients"), where: { id: "id", leadId: "lead_id", name: "name" }, order: "registered.desc,id", branch: true },
  followups: { table: "followups", as: "followups", search: [], filters: [], sorts: sortsOf("followups"), where: { id: "id", leadId: "lead_id", patient: "patient" }, order: "date.desc,id", branch: true },
  cases: { table: "treatment_plans", as: "cases", search: [], filters: [], sorts: sortsOf("cases"), where: { id: "id", leadId: "lead_id" }, order: "updated.desc,id", branch: true },
  appointments: { table: "appointments", as: "appointments", search: ["patient", "doctor", "id"], filters: ["status", "doctor", "branch", "type"], sorts: sortsOf("appointments"), where: { id: "id", patient: "patient" }, order: "date.desc,time.desc,id", branch: true },
  invoices: { table: "invoice_view", as: "invoices", search: ["patient", "id"], filters: ["service", "branch", "status"], sorts: sortsOf("invoices", { total: "total", bal: "balance", status: "status" }), where: { id: "id", patient: "patient", leadId: "lead_id" }, order: "date.desc,id", branch: true },
  payments: { table: "payments", as: "payments", search: ["id", "invoice_id", "reference"], filters: ["method", "kind"], sorts: sortsOf("payments"), where: { id: "id", invoiceId: "invoice_id" }, order: "date.desc,id" },
};
export const LIST_NAMES = Object.keys(LISTS);
const clean = (v: string, max = 80) => v.replace(/[^\p{L}\p{N} .@+_/-]/gu, "").slice(0, max);

export async function listPage(rest: Rest, s: Session, collection: string, p: URLSearchParams): Promise<{ rows: any[]; total: number }> {
  const spec = LISTS[collection];
  if (!spec || !s.orgId || s.mustChange) throw new DataError("Unknown list", 400);
  const parts = [`organisation_id=${eq(s.orgId)}`];
  for (const f of spec.filters) { const v = p.get(`f.${f}`); if (v) parts.push(`${spec.sorts[f] ?? f}=${eq(clean(v))}`); }
  for (const [app, db] of Object.entries(spec.where)) { const v = p.get(`w.${app}`); if (v) parts.push(`${db}=${eq(clean(v, 100))}`); }
  const ids = p.get("in.invoiceId");
  if (ids && collection === "payments") parts.push(`invoice_id=in.(${ids.split(",").slice(0, 100).map((v) => encodeURIComponent(clean(v, 100))).join(",")})`);
  const branch = p.get("branch"); if (branch && spec.branch) parts.push(`branch=${eq(clean(branch))}`);
  const q = clean(p.get("q") ?? "", 60).trim();
  if (q && spec.search.length) parts.push(`or=(${spec.search.map((c) => `${c}.ilike.*${encodeURIComponent(q)}*`).join(",")})`);
  const before = p.get("before"); if (before && /^\d{4}-\d{2}-\d{2}$/.test(before) && collection === "appointments") parts.push(`date=lt.${before}`);
  if (collection === "invoices" && p.get("open") === "1") parts.push("balance=gt.0");
  const key = p.get("sort") ?? "";
  const order = spec.sorts[key] && Object.hasOwn(spec.sorts, key) ? `${spec.sorts[key]}.${p.get("dir") === "desc" ? "desc" : "asc"},id` : spec.order;
  const size = Math.min(1000, Math.max(1, Number(p.get("size")) || 10));
  const page = Math.min(100_000, Math.max(0, Number(p.get("page")) || 0));
  const res = await rest(`${spec.table}?${parts.join("&")}&order=${order}&limit=${size}&offset=${page * size}`, { prefer: "count=exact" });
  if (res.status === 401) throw new DataError("Please sign in again", 401);
  if (res.status >= 300) throw new DataError("The list could not be loaded", res.status >= 500 ? 502 : 400);
  let rows = (res.data as any[]).map((r) => {
    const out: any = fromRow(spec.as, r);
    if (collection === "invoices") out.calc = { total: Number(r.total), paid: Number(r.paid), balance: Number(r.balance), status: r.status };
    return out;
  });
  if (collection === "payments" && rows.length) {
    const ids = [...new Set(rows.map((r) => r.invoiceId))].map(encodeURIComponent).join(",");
    const inv = await call(rest, `invoices?organisation_id=${eq(s.orgId)}&id=in.(${ids})&select=id,patient`);
    const who = new Map<string, string>(inv.map((i: any) => [i.id, i.patient]));
    rows = rows.map((r) => ({ ...r, patient: who.get(r.invoiceId) ?? "" }));
  }
  return { rows, total: res.count ?? rows.length };
}
