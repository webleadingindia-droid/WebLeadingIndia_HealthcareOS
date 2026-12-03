"use client";
import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import type { Branch, Case, CaseStage, Service, Staff, Task } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { BRANCHES, LOST_REASONS } from "@/data/demo";
import { PANELS } from "@/data/panels";
import { Badge, Button, Card, Empty, Modal, PageHeader, Stat, Stats, Toggle } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Form, inputClass } from "@/components/form";
import { date, inr, sum, TODAY } from "@/utils/format";
import { FlagList, Rows, useGuard } from "./shared";

const STAGES: CaseStage[] = ["Interested", "Consultation", "Proposed", "Pending Decision", "Started", "Completed", "Lost"];

export function Conversions({ title, only }: { title: string; only?: CaseStage }) {
  const { db, panel } = useScope();
  const { update, toast } = useStore();
  const stages = only ? [only] : STAGES;
  const move = (c: Case, stage: CaseStage) => {
    update("cases", c.id, { stage, updated: TODAY, consultation: stage === "Interested" ? "Pending" : "Done", lostReason: stage === "Lost" ? c.lostReason || LOST_REASONS[0] : "" });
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
                {list.map((c) => <li key={c.id} className="rounded-xl border border-line bg-white p-3 text-sm"><b>{c.patient}</b><p className="text-xs text-slate-500">{c.service} · {panel === "doctor" ? c.branch : c.counsellor}</p><p className="my-1 tabular-nums">{inr(c.quoted || c.estimated)}</p><select aria-label={`Stage for ${c.patient}`} className={inputClass} value={c.stage} onChange={(e) => move(c, e.target.value as CaseStage)}>{STAGES.map((x) => <option key={x}>{x}</option>)}</select></li>)}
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

export function StaffPage({ title, access }: { title: string; access?: boolean }) {
  const { db, branch } = useScope();
  const { add, update, toast } = useStore();
  const { readOnly, guard } = useGuard();
  const [adding, setAdding] = useState(false);
  const toggle = (s: Staff) => { update("staff", s.id, { status: s.status === "Disabled" ? "Active" : "Disabled" }); toast("Access updated"); };
  return (
    <>
      <PageHeader title={title} actions={<Button disabled={readOnly} onClick={() => setAdding(true)}><LuPlus />{access ? "Invite user" : "Add staff"}</Button>} />
      <DataTable rows={db.staff} exportName="staff" columns={[{ key: "name", label: "Name" }, { key: "role", label: "Role", filter: true }, { key: "branch", label: "Branch", filter: true }, { key: "email", label: "Email" }, { key: "status", label: "Status", filter: true, render: (s) => <Badge>{s.status}</Badge> }, { key: "lastActive", label: "Last active", render: (s) => date(s.lastActive) }]}
        actions={(s) => s.role === "Organisation Owner" ? null : <Button size="sm" variant="outline" onClick={() => toggle(s)}>{s.status === "Disabled" ? "Enable" : "Disable"}</Button>} />
      <Modal drawer open={adding} title={access ? "Invite user" : "Add staff"} onClose={() => setAdding(false)}>
        <Form initial={{ branch }} onCancel={() => setAdding(false)} fields={[{ name: "name", label: "Full name" }, { name: "email", label: "Email", type: "email" }, { name: "role", label: "Role", type: "select", options: ["Clinic Admin", "Branch Manager", "Receptionist", "Counsellor", "Doctor", "Finance Staff"] }, { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : BRANCHES }]}
          check={(v): Record<string, string> => (db.staff.some((s) => s.email.toLowerCase() === v.email.toLowerCase()) ? { email: "This email is already in use" } : {})}
          onSubmit={(v) => guard(() => { add("staff", { ...v, id: newId("ST"), status: "Invited", lastActive: TODAY }); toast("Added as invited. No email is sent in demo mode."); setAdding(false); })} />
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
        <Form initial={{ branch, priority: "Medium", due: TODAY }} onCancel={() => setAdding(false)} fields={[{ name: "title", label: "Task", full: true }, { name: "assignee", label: "Assignee", type: "select", options: names }, { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : BRANCHES }, { name: "due", label: "Due date", type: "date" }, { name: "priority", label: "Priority", type: "select", options: ["High", "Medium", "Low"] }]}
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
      <Card className="max-w-3xl"><Rows empty="No notifications" items={db.notices.map((n) => ({ key: n.id, title: n.title, sub: `${n.body} · ${date(n.date)}`, end: n.read ? <Badge>Read</Badge> : <Button size="sm" variant="outline" onClick={() => update("notices", n.id, { read: true })}>Mark read</Button> }))} /></Card>
    </>
  );
}

/** Settings are stored per browser until the backend phase. */
export function Settings({ title, name }: { title: string; name: "profile" | "org" | "platform" | "finance" }) {
  const { me, def, tenant, panel } = useScope();
  const { toast } = useStore();
  const { readOnly, guard } = useGuard();
  const key = `wli-settings:${name}:${name === "profile" ? panel : tenant}`;
  const base = {
    profile: { fields: [{ name: "name", label: "Display name" }, { name: "email", label: "Email", type: "email" as const }, { name: "phone", label: "Phone", type: "tel" as const, optional: true }], initial: { name: me, email: "demo@example.com" } },
    org: { fields: [{ name: "name", label: "Organisation name" }, { name: "email", label: "Billing email", type: "email" as const }, { name: "address", label: "Address", type: "textarea" as const, optional: true }], initial: { name: tenant, email: "billing@example.com" } },
    platform: { fields: [{ name: "product", label: "Product name" }, { name: "support", label: "Support email", type: "email" as const }, { name: "trial", label: "Trial length (days)", type: "number" as const }], initial: { product: "Healthcare Revenue OS", support: "support@example.com", trial: 14 } },
    finance: { fields: [{ name: "prefix", label: "Invoice prefix" }, { name: "terms", label: "Payment terms (days)", type: "number" as const }, { name: "email", label: "Finance email", type: "email" as const }], initial: { prefix: "SINV", terms: 7, email: "finance@example.com" } },
  }[name];
  // Only rendered in the browser (PanelApp waits for mount), so storage can be read directly.
  const [initial] = useState<object>(() => { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? base.initial; } catch { return base.initial; } });
  return (
    <>
      <PageHeader title={title} description={name === "profile" ? `Signed in as ${def.name} (demo)` : "Saved in this browser only."} />
      <Card className="max-w-3xl"><Form fields={base.fields} initial={initial} submit={readOnly ? "Read-only" : "Save changes"} onSubmit={(v) => guard(() => { try { localStorage.setItem(key, JSON.stringify(v)); toast("Saved"); } catch { toast("Could not save in this browser", "error"); } })} /></Card>
    </>
  );
}

export function Security() {
  return <><PageHeader title="Security settings" description="Demo preferences. Enforcement arrives with the backend." /><div className="max-w-2xl"><FlagList title="Sign-in rules" items={[{ key: "security:2fa", label: "Two-step verification for admins", on: true }, { key: "security:timeout", label: "Sign out after 30 minutes idle", on: true }, { key: "security:ip", label: "Restrict admin access by IP" }]} /></div></>;
}

export function Permissions() {
  const { db } = useScope();
  const { setFlag } = useStore();
  const { readOnly } = useGuard();
  const [role, setRole] = useState("clinic");
  const roles = Object.entries(PANELS).filter(([k, p]) => p.area === "org" && k !== "owner");
  const areas = Object.values(PANELS[role].groups).flat().filter((p) => p[2] !== "profile");
  return (
    <>
      <PageHeader title="Permissions" description="Preview only: navigation is not restricted by these switches until the backend phase." actions={<select aria-label="Role" className={`${inputClass} !w-52`} value={role} onChange={(e) => setRole(e.target.value)}>{roles.map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select>} />
      <Card className="max-w-2xl"><Rows items={areas.map((a) => { const key = `perm:${role}:${a[2]}`; return { key, title: a[1], end: <Toggle label={a[1]} disabled={readOnly} checked={db.flags[key] ?? true} onChange={(v) => setFlag(key, v)} /> }; })} /></Card>
    </>
  );
}

export function MySubscription() {
  const { db, tenant } = useScope();
  const org = db.orgs.find((o) => o.name === tenant);
  if (!org) return <><PageHeader title="Subscription" /><Empty title="No subscription yet" /></>;
  const plan = db.plans.find((p) => p.name === org.plan)!;
  return (
    <>
      <PageHeader title="Subscription" />
      <Stats><Stat label="Plan" value={plan.name} /><Stat label="Monthly price" value={inr(plan.price)} /><Stat label="Status" value={org.status} /><Stat label="Users" value={`${org.users} / ${plan.users}`} /></Stats>
      <Card title="Billing history"><Rows items={db.subPayments.filter((p) => p.org === org.name).map((p) => ({ key: p.id, title: inr(p.amount), sub: `${date(p.date)} · ${p.method}`, end: <Badge>{p.status}</Badge> }))} /></Card>
    </>
  );
}
