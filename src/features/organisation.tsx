"use client";
import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import type { Branch, Case, CaseStage, Service, Staff, Task } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { LOST_REASONS } from "@/data/demo";
import { useLookups } from "@/lib/lookups";
import { LIVE } from "@/lib/config";
import { post } from "@/lib/http";
import { PANELS } from "@/data/panels";
import { Badge, Button, Card, Details, Empty, Modal, PageHeader, Stat, Stats, Toggle } from "@/components/ui";
import { MODULES, featureOn } from "@/lib/access";
import { DataTable } from "@/components/data-table";
import { Form, inputClass } from "@/components/form";
import { date, inr, sum, TODAY } from "@/utils/format";
import { Rows, useGuard } from "./shared";
import { Reminders } from "./reminders";
import { AccountForm, CredentialsModal, ResetPasswordButton, type Credentials } from "./accounts";
import { BrandingCard, ExportCard, SignInLinkCard } from "./brand";
import { daysLeft, limitsOf } from "@/lib/limits";

const STAGES: CaseStage[] = ["Interested", "Consultation", "Proposed", "Pending Decision", "Started", "Completed", "Lost"];

export function Conversions({ title, only }: { title: string; only?: CaseStage }) {
  const { db, panel } = useScope();
  const { update, toast } = useStore();
  const stages = only ? [only] : STAGES;
  const move = (c: Case, stage: CaseStage) => {
    update("cases", c.id, { stage, updated: TODAY, consultation: stage === "Interested" ? "Pending" : "Done", lostReason: stage === "Lost" ? c.lostReason || LOST_REASONS[0] : "" });
    // Doctors cannot edit leads; the database keeps the lead in step for them.
    if (LIVE && panel === "doctor") return toast(`${c.patient} moved to ${stage}`);
    // Keep the linked lead in step with the case.
    const status = ({ Interested: "Contacted", Consultation: "Consultation", Proposed: "Quoted", "Pending Decision": "Pending Decision", Started: "Converted", Completed: "Converted", Lost: "Lost" } as const)[stage];
    update("leads", c.leadId, { status, lostReason: stage === "Lost" ? c.lostReason || LOST_REASONS[0] : undefined });
    toast(`${c.patient} moved to ${stage}`);
  };
  return (
    <>
      <PageHeader title={title} description="Change a case's stage from its card." />
      <div className={only ? "max-w-xl" : "flex snap-x gap-3 overflow-x-auto pb-3"}>
        {stages.map((s) => {
          const list = db.cases.filter((c) => c.stage === s);
          return (
            <section key={s} className={only ? "" : "w-[82vw] max-w-72 shrink-0 snap-start"}>
              <h2 className="mb-2 flex justify-between text-sm font-semibold"><span>{s} ({list.length})</span><span className="font-normal text-slate-500">{inr(sum(list, (c) => c.quoted || c.estimated))}</span></h2>
              <ul className="space-y-2">
                {list.map((c) => <li key={c.id} className="rounded-xl border border-line bg-white p-3 text-sm"><b>{c.patient}</b><p className="text-xs text-slate-500">{c.service} · {panel === "doctor" ? c.branch : c.counsellor}</p><p className="my-1 tabular-nums">{inr(c.quoted || c.estimated)}</p><select aria-label={`Stage for ${c.patient}`} className={inputClass} value={c.stage} onChange={(e) => move(c, e.target.value as CaseStage)}>{(panel === "doctor" ? [...new Set([c.stage, "Consultation", "Proposed", "Started", "Completed"])] : STAGES).map((x) => <option key={x}>{x}</option>)}</select></li>)}
              </ul>
              {!list.length && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">No cases</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}

export function Services() {
  const { db } = useScope();
  const { add, update, toast } = useStore();
  const { readOnly, guard } = useGuard();
  const [edit, setEdit] = useState<Service | "new" | null>(null);
  return (
    <>
      <PageHeader title="Services" actions={<Button disabled={readOnly} onClick={() => setEdit("new")}><LuPlus />Add service</Button>} />
      <DataTable rows={db.services} exportName="services" columns={[{ key: "name", label: "Service" }, { key: "department", label: "Department", filter: true }, { key: "price", label: "Price", right: true, render: (s) => inr(s.price) }, { key: "active", label: "Active", filter: true, render: (s) => <Badge>{s.active}</Badge> }]}
        actions={(s) => <Button size="sm" variant="outline" onClick={() => setEdit(s)}>Edit</Button>} />
      <Modal open={!!edit} title={edit === "new" ? "Add service" : "Edit service"} onClose={() => setEdit(null)}>
        {edit && <Form initial={edit === "new" ? { active: "Yes" } : edit} onCancel={() => setEdit(null)} fields={[{ name: "name", label: "Service name" }, { name: "department", label: "Department" }, { name: "price", label: "Price (₹)", type: "number" }, { name: "active", label: "Active", type: "select", options: ["Yes", "No"] }]}
          onSubmit={(v) => guard(() => { if (edit === "new") add("services", { ...v, id: newId("SV") }); else update("services", edit.id, v); toast("Service saved"); setEdit(null); })} />}
      </Modal>
    </>
  );
}

const STAFF_ROLES = ["Clinic Admin", "Branch Manager", "Receptionist", "Counsellor", "Doctor", "Finance Staff"];
const NEEDS_BRANCH = ["Branch Manager", "Receptionist"];

export function StaffPage({ title, access }: { title: string; access?: boolean }) {
  const { branches } = useLookups();
  const { invite, db: all, session } = useStore();
  const { db, branch, panel, me } = useScope();
  const { add, update, toast } = useStore();
  const { readOnly, guard } = useGuard();
  const [adding, setAdding] = useState(false);
  const [viewId, setViewId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const myOrg = all.orgs[0];
  const view = db.staff.find((s) => s.id === viewId);
  const toggle = (s: Staff) => { update("staff", s.id, { status: s.status === "Disabled" ? "Active" : "Disabled" }); toast("Access updated"); };
  // Owners are managed by the platform; clinic admins cannot change other administrators; nobody changes themselves.
  const mayChange = (s: Staff) => !readOnly && s.role !== "Organisation Owner" && !(panel === "clinic" && s.role === "Clinic Admin") && (LIVE ? !s.id.endsWith(session?.userId ?? "-") : s.name !== me);
  const roles = panel === "clinic" ? STAFF_ROLES.slice(1) : STAFF_ROLES;
  const work = view && {
    leads: all.leads.filter((l) => l.counsellor === view.name), followups: all.followups.filter((f) => f.staff === view.name),
    appointments: all.appointments.filter((a) => a.doctor === view.name), tasks: all.tasks.filter((t) => t.assignee === view.name),
    audit: all.audit.filter((a) => a.actor === view.name).slice(0, 10),
  };
  return (
    <>
      <PageHeader title={title} description="Select a person to see their work or change their role and branch." actions={<Button disabled={readOnly} onClick={() => setAdding(true)}><LuPlus />{access ? "Add user" : "Add staff"}</Button>} />
      <DataTable rows={db.staff} onRow={(s) => setViewId(s.id)} exportName="staff" columns={[{ key: "name", label: "Name" }, { key: "role", label: "Role", filter: true }, { key: "branch", label: "Branch", filter: true }, { key: "email", label: "Email" }, { key: "status", label: "Status", filter: true, render: (s) => <Badge>{s.status}</Badge> }, { key: "lastActive", label: "Last active", render: (s) => date(s.lastActive) }]}
        actions={(s) => mayChange(s) ? <><Button size="sm" variant="outline" onClick={() => setViewId(s.id)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => toggle(s)}>{s.status === "Disabled" ? "Enable" : "Disable"}</Button></> : null} />
      <Modal drawer open={!!view} title={view?.name ?? "Staff"} onClose={() => setViewId(null)}>
        {view && work && <div className="space-y-5">
          <Details items={[["Role", view.role], ["Branch", view.branch], ["Email", view.email], ["Status", view.status], ["Last active", date(view.lastActive)]]} />
          <div><h3 className="mb-2 text-sm font-semibold">Work on record</h3>
            <Details items={[["Assigned enquiries", work.leads.length], ["Open follow-ups", work.followups.filter((f) => f.status === "Open").length], ["Follow-ups done", work.followups.filter((f) => f.status === "Done").length], ["Appointments as doctor", work.appointments.length], ["Open tasks", work.tasks.filter((t) => t.status !== "Done").length]]} />
          </div>
          {work.audit.length > 0 && <div><h3 className="mb-1 text-sm font-semibold">Recent activity</h3><Rows items={work.audit.map((a) => ({ key: a.id, title: a.action, sub: date(a.date) }))} /></div>}
          {LIVE && mayChange(view) && <ResetPasswordButton staffId={view.id} name={view.name} loginId={view.email} loginCode={myOrg?.loginCode} onDone={setCredentials} />}
          {mayChange(view) && <div className="border-t border-line pt-4"><h3 className="mb-2 text-sm font-semibold">Change role or branch</h3>
            <p className="mb-3 text-xs text-slate-500">Names cannot be changed because records refer to them. Reassign open work before changing a counsellor's or doctor's role.</p>
            <Form key={view.id} initial={view} submit="Save changes" fields={[{ name: "role", label: "Role", type: "select", options: roles }, { name: "branch", label: "Branch", type: "select", options: branches, optional: true }]}
              check={(v): Record<string, string> => (NEEDS_BRANCH.includes(v.role) && !v.branch ? { branch: "This role needs a branch" } : {})}
              onSubmit={(v) => { update("staff", view.id, { role: v.role, branch: v.branch }); toast("Staff member updated"); setViewId(null); }} />
          </div>}
        </div>}
      </Modal>
      <CredentialsModal value={credentials} onClose={() => setCredentials(null)} />
      <Modal drawer open={adding} title={access ? "Add user" : "Add staff"} onClose={() => setAdding(false)}>
        {LIVE ? <AccountForm initial={{ branch }} onCancel={() => setAdding(false)}
          fields={[{ name: "role", label: "Role", type: "select", options: roles }, { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches, optional: true }]}
          check={(v): Record<string, string> => (NEEDS_BRANCH.includes(v.role) && !v.branch ? { branch: "This role needs a branch" } : {})}
          toPerson={(v) => ({ role: Object.entries(PANELS).find(([, p]) => p.name === v.role)![0], branch: v.branch, loginCode: myOrg?.loginCode })}
          onDone={(c) => { setAdding(false); if (c) setCredentials(c); }} />
        : <Form initial={{ branch }} onCancel={() => setAdding(false)} fields={[{ name: "name", label: "Full name" }, { name: "email", label: "Email", type: "email" }, { name: "role", label: "Role", type: "select", options: roles }, { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches }]}
          check={(v): Record<string, string> => (db.staff.some((s) => s.email.toLowerCase() === v.email.toLowerCase()) ? { email: "This email is already in use" } : {})}
          onSubmit={(v) => guard(async () => {
            if (LIVE) {
              const role = Object.entries(PANELS).find(([, p]) => p.name === v.role)?.[0];
              if (!(await invite({ name: v.name, email: v.email, role: role!, branch: v.branch }))) return;
              toast("Invitation email sent");
            } else { add("staff", { ...v, id: newId("ST"), status: "Invited", lastActive: TODAY }); toast("Added as invited. No email is sent in demo mode."); }
            setAdding(false);
          })} />}
      </Modal>
    </>
  );
}

export function Branches() {
  const { db } = useScope();
  const { add, update, toast } = useStore();
  const { readOnly, guard } = useGuard();
  const [edit, setEdit] = useState<Branch | "new" | null>(null);
  return (
    <>
      <PageHeader title="Branches" actions={<Button disabled={readOnly} onClick={() => setEdit("new")}><LuPlus />Add branch</Button>} />
      <div className="grid gap-3 sm:grid-cols-2">
        {db.branches.map((b) => <Card key={b.id} title={b.name} action={<Button size="sm" variant="outline" onClick={() => setEdit(b)}>Edit</Button>}><p className="text-sm">{b.city} · {b.manager}</p><p className="mb-2 text-xs text-slate-500">{b.phone}</p><Badge>{b.status}</Badge></Card>)}
      </div>
      {!db.branches.length && <Empty title="No branches yet" />}
      <Modal open={!!edit} title={edit === "new" ? "Add branch" : "Edit branch"} onClose={() => setEdit(null)}>
        {/* Branch names link to existing records, so they cannot be renamed here. */}
        {edit && <Form initial={edit === "new" ? { status: "Active" } : edit} onCancel={() => setEdit(null)} fields={[...(edit === "new" ? [{ name: "name", label: "Branch name" }] : []), { name: "city", label: "City" }, { name: "manager", label: "Manager" }, { name: "phone", label: "Phone", type: "tel" as const }, { name: "status", label: "Status", type: "select" as const, options: ["Active", "Inactive"] }]}
          check={(v): Record<string, string> => (edit === "new" && db.branches.some((b) => b.name.toLowerCase() === v.name.toLowerCase()) ? { name: "Branch already exists" } : {})}
          onSubmit={(v) => guard(() => { if (edit === "new") add("branches", { ...v, id: newId("BR") }); else update("branches", edit.id, v); toast("Branch saved"); setEdit(null); })} />}
      </Modal>
    </>
  );
}

export function Tasks() {
  const { branches } = useLookups();
  const { db, branch, me, panel } = useScope();
  const { add, update, toast } = useStore();
  const { readOnly, guard } = useGuard();
  const [adding, setAdding] = useState(false);
  const names = panel === "counsellor" ? [me] : [...new Set(db.staff.map((s) => s.name))];
  return (
    <>
      <PageHeader title="Tasks" actions={<Button disabled={readOnly} onClick={() => setAdding(true)}><LuPlus />Add task</Button>} />
      <div className="grid gap-3 lg:grid-cols-3">
        {(["To do", "In progress", "Done"] as const).map((s) => {
          const list = db.tasks.filter((t) => t.status === s);
          return <Card key={s} title={`${s} (${list.length})`}><Rows items={list.map((t) => ({ key: t.id, title: t.title, sub: `${t.assignee} · ${t.branch} · due ${date(t.due)} · ${t.priority}`, end: <select aria-label={`Status of ${t.title}`} className={`${inputClass} !w-32`} value={t.status} onChange={(e) => { update("tasks", t.id, { status: e.target.value as Task["status"] }); toast("Task updated"); }}><option>To do</option><option>In progress</option><option>Done</option></select> }))} /></Card>;
        })}
      </div>
      <Modal open={adding} title="Add task" onClose={() => setAdding(false)}>
        <Form initial={{ branch, priority: "Medium", due: TODAY }} onCancel={() => setAdding(false)} fields={[{ name: "title", label: "Task", full: true }, { name: "assignee", label: "Assignee", type: "select", options: names }, { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches }, { name: "due", label: "Due date", type: "date" }, { name: "priority", label: "Priority", type: "select", options: ["High", "Medium", "Low"] }]}
          onSubmit={(v) => guard(() => { add("tasks", { ...v, id: newId("TK"), status: "To do" }); toast("Task added"); setAdding(false); })} />
      </Modal>
    </>
  );
}

export function Notifications() {
  const { db } = useScope();
  const { update } = useStore();
  const unread = db.notices.filter((n) => !n.read);
  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="outline" disabled={!unread.length} onClick={() => unread.forEach((n) => update("notices", n.id, { read: true }))}>Mark all read</Button>} />
      <Reminders />
      <Card className="mt-4" title="Alerts"><Rows empty="No notifications" items={db.notices.map((n) => ({ key: n.id, title: n.title, sub: `${n.body} · ${date(n.date)}`, end: n.read ? <Badge>Read</Badge> : <Button size="sm" variant="outline" onClick={() => update("notices", n.id, { read: true })}>Mark read</Button> }))} /></Card>
    </>
  );
}

/** Settings are stored per browser until the backend phase. */
function useOrgSelf() { const { db, tenant } = useScope(); return db.orgs.find((o) => o.name === tenant); }

/** Settings are stored per browser until the backend phase. */
export function Settings({ title, name }: { title: string; name: "profile" | "org" | "platform" | "finance" }) {
  const { me, def, tenant, panel } = useScope();
  const mine = useOrgSelf();
  const { toast } = useStore();
  const { readOnly, guard } = useGuard();
  const key = `wli-settings:${name}:${name === "profile" ? panel : tenant}`;
  const base = {
    profile: { fields: [{ name: "name", label: "Display name" }, { name: "email", label: "Email", type: "email" as const }, { name: "phone", label: "Phone", type: "tel" as const, optional: true }], initial: { name: me, email: "demo@example.com" } },
    org: { fields: [{ name: "name", label: "Organisation name" }, { name: "email", label: "Billing email", type: "email" as const }, { name: "address", label: "Address", type: "textarea" as const, optional: true }], initial: { name: tenant, email: "billing@example.com" } },
    platform: { fields: [{ name: "product", label: "Product name" }, { name: "support", label: "Support email", type: "email" as const }, { name: "trial", label: "Trial length (days)", type: "number" as const }], initial: { product: "Healthcare Revenue OS", support: "support@example.com", trial: 14 } },
    finance: { fields: [{ name: "prefix", label: "Invoice prefix" }, { name: "terms", label: "Payment terms (days)", type: "number" as const }, { name: "email", label: "Finance email", type: "email" as const }], initial: { prefix: "SINV", terms: 7, email: "finance@example.com" } },
  }[name];
  const { settings, saveSetting } = useStore();
  // Only rendered in the browser (PanelApp waits for mount), so storage can be read directly.
  const [initial] = useState<object>(() => {
    if (LIVE) return settings[name] ?? (name === "profile" ? { name: me } : name === "org" ? { name: tenant } : base.initial);
    try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? base.initial; } catch { return base.initial; }
  });
  return (
    <>
      <PageHeader title={title} description={name === "profile" ? `Signed in as ${def.name}` : LIVE ? "Saved for your account or organisation." : "Saved in this browser only."} />
      <Card className="max-w-3xl"><Form fields={base.fields} initial={initial} submit={readOnly ? "Read-only" : "Save changes"} onSubmit={(v) => guard(async () => {
        if (LIVE) { if (await saveSetting(name, v)) toast("Saved"); return; }
        try { localStorage.setItem(key, JSON.stringify(v)); toast("Saved"); } catch { toast("Could not save in this browser", "error"); }
      })} /></Card>
      {name === "org" && (panel === "owner" || panel === "clinic") && (mine ? <div className="mt-4 grid max-w-3xl gap-4"><SignInLinkCard org={mine} />{panel === "owner" && <BrandingCard key={mine.id} org={mine} />}{panel === "owner" && LIVE && <ExportCard />}</div> : null)}
      {LIVE && name === "profile" && <Card className="mt-4 max-w-3xl" title="Change password"><Form resetOnSubmit submit="Change password" fields={[{ name: "password", label: "New password", type: "password" }, { name: "confirm", label: "Confirm password", type: "password" }]}
        check={(v): Record<string, string> => v.password.length < 8 ? { password: "Use at least 8 characters" } : v.password !== v.confirm ? { confirm: "Passwords do not match" } : {}}
        onSubmit={async (v) => { try { await post("/api/auth", { action: "change-password", password: v.password }); toast("Password changed"); } catch (e) { toast((e as Error).message, "error"); } }} /></Card>}
    </>
  );
}

export function Security() {
  const on = [
    ["Organisation isolation", "Database row level security keeps every organisation's records separate."],
    ["Role and branch limits", "Checked by the database on every request, not only by the screens."],
    ["Session cookies", "Sign-in tokens are kept in httpOnly cookies that page scripts cannot read."],
    ["Idle sign-out", "A signed-in session ends after 30 minutes without activity."],
    ["Append-only payments", "Payments and refunds cannot be edited or deleted."],
  ];
  const outside = [
    ["Password rules and email confirmation", "Set in Supabase → Authentication."],
    ["Two-step verification", "Not available in this version."],
    ["IP restrictions and rate limits", "Set at your hosting provider or firewall."],
    ["Backups", "Enable in your Supabase project and test a restore."],
  ];
  return (
    <>
      <PageHeader title="Security settings" description={LIVE ? "What is enforced, and what you configure outside the app." : "These protections apply when connected to Supabase; demo mode has no sign-in."} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Built into the product"><Rows items={on.map(([title, sub]) => ({ key: title, title, sub, end: <Badge tone="green">Built in</Badge> }))} /></Card>
        <Card title="Your setup checklist"><Rows items={outside.map(([title, sub]) => ({ key: title, title, sub }))} /></Card>
      </div>
    </>
  );
}

export function Permissions() {
  const { db, orgId, panel } = useScope();
  const { setFlag, toast } = useStore();
  const { readOnly } = useGuard();
  const [role, setRole] = useState("clinic");
  const roles = Object.entries(PANELS).filter(([k, p]) => p.area === "org" && k !== "owner");
  const views = Object.values(PANELS[role].groups).flat().map((p) => p[2]);
  const modules = MODULES.filter((m) => m.views.some((v) => views.includes(v)));
  return (
    <>
      <PageHeader title="Permissions" description="Switch modules off for a role. A switch can only remove access that the role already has."
        actions={<select aria-label="Role" className={`${inputClass} !w-52`} value={role} onChange={(e) => setRole(e.target.value)}>{roles.map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select>} />
      <Card className="max-w-2xl"><Rows items={modules.map((m) => {
        const enabled = !m.feature || featureOn(db.flags, orgId, m.feature);
        return { key: m.key, title: m.label, sub: enabled ? undefined : "Not included for this organisation", end: <Toggle label={`${m.label} for ${PANELS[role].name}`} disabled={readOnly || !enabled || panel !== "owner"} checked={enabled && (db.flags[`perm:${role}:${m.key}`] ?? true)} onChange={(v) => { setFlag(`perm:${role}:${m.key}`, v); toast(`${m.label} ${v ? "allowed" : "blocked"} for ${PANELS[role].name}`); }} /> };
      })} /></Card>
      <p className="mt-3 max-w-2xl text-xs text-slate-500">Changes apply to people the next time their screen loads data.</p>
    </>
  );
}

export function MySubscription() {
  const { db, tenant } = useScope();
  const org = db.orgs.find((o) => o.name === tenant);
  if (!org) return <><PageHeader title="Subscription" /><Empty title="No subscription yet" /></>;
  const plan = db.plans.find((p) => p.name === org.plan);
  const limit = limitsOf(org, db.plans);
  const left = org.expiresOn ? daysLeft(org.expiresOn) : null;
  return (
    <>
      <PageHeader title="Subscription" />
      {left !== null && left <= 14 && <p className={`mb-4 rounded-lg p-3 text-sm ${left < 0 ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>{left < 0 ? "Your subscription has ended." : `Your ${org.status === "Trial" ? "trial" : "subscription"} ends in ${left} day(s), on ${date(org.expiresOn!)}.`} Contact Web Leading India to continue without a break.</p>}
      <Stats><Stat label="Plan" value={org.plan} hint={plan ? `${inr(plan.price)} per month` : undefined} /><Stat label="Valid till" value={org.expiresOn ? date(org.expiresOn) : "No end date"} /><Stat label="Users" value={`${org.users} / ${limit.users}`} /><Stat label="Branches" value={`${org.branches} / ${limit.branches}`} hint={`Storage ${org.storageGb} of ${limit.storageGb} GB`} /></Stats>
      <Card title="Billing history"><Rows empty="No charges yet" items={db.subPayments.filter((p) => p.org === org.name).map((p) => ({ key: p.id, title: inr(p.amount), sub: `${date(p.date)} · ${p.method}`, end: <Badge>{p.status}</Badge> }))} /></Card>
    </>
  );
}
