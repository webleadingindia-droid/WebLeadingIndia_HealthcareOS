"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import type { Org, Plan, SubPayment, Ticket } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { LIVE } from "@/lib/config";
import { Badge, Button, Card, Details, Empty, Modal, PageHeader, Stat, Stats } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Form, inputClass, type Field } from "@/components/form";
import { Bars, Donut, Meter, TrendChart } from "@/components/charts";
import { addDays, date, inr, monthName, months, short, sum, TODAY } from "@/utils/format";
import { useDateRange, inRange } from "@/components/date-range";
import { FEATURES } from "@/lib/access";
import { countBy, FlagList, Grid, Rows, Shortcuts } from "./shared";
import { AccountForm, CredentialsModal, ResetPasswordButton, type Credentials } from "./accounts";
import { BrandingCard, SignInLinkCard } from "./brand";
import { Toggle } from "@/components/ui";
import { daysLeft, limitsOf } from "@/lib/limits";

const ORG_TYPES = ["IVF Centre", "Eye Hospital", "Dental Clinic", "Skin Clinic", "Hospital", "Diagnostic Centre"];
const ORG_STATUS = ["Active", "Trial", "Pending", "Suspended", "Expired"] as const;
const AGENTS = ["Support Agent A", "Support Agent B"];
const CATEGORIES = ["Access", "Billing", "Account", "Performance"];
const PRIORITIES = ["High", "Medium", "Low"] as const;
const TICKET_STATUS = ["Open", "In progress", "Waiting", "Resolved"] as const;

const collectedByMonth = (rows: SubPayment[]) => {
  const keys = months(6);
  return { labels: keys.map(monthName), series: [{ name: "Collected", values: keys.map((m) => sum(rows.filter((p) => p.status === "Paid" && p.date.startsWith(m)), (p) => p.amount)) }] };
};

export function PlatformOverview({ title }: { title: string }) {
  const { db } = useScope();
  return (
    <>
      <PageHeader title={title} />
      <Stats>
        <Stat label="Organisations" value={db.orgs.length} hint={`${db.orgs.filter((o) => o.status === "Trial").length} on trial`} />
        <Stat label="Monthly recurring revenue" value={short(sum(db.orgs, (o) => o.mrr))} />
        <Stat label="Users" value={sum(db.orgs, (o) => o.users)} />
        <Stat label="Open tickets" value={db.tickets.filter((t) => t.status !== "Resolved").length} />
      </Stats>
      <Shortcuts views={["orgAdd", "onboarding", "orgs", "subscriptions", "tickets"]} />
      <ExpiringSoon />
      <Grid>
        <Card title="Subscription collections"><TrendChart {...collectedByMonth(db.subPayments)} format={short} /></Card>
        <Card title="Organisations by plan"><Donut data={countBy(db.orgs, (o) => o.plan)} /></Card>
        <Card title="Organisations by type"><Bars data={countBy(db.orgs, (o) => o.type)} /></Card>
        <Card title="Organisation status"><Bars data={countBy(db.orgs, (o) => o.status)} /></Card>
      </Grid>
    </>
  );
}

/** Organisations whose trial or subscription ends within a fortnight, or has ended. */
export function ExpiringSoon() {
  const { db, href, has } = useScope();
  const router = useRouter();
  const rows = db.orgs.filter((o) => o.expiresOn && o.status !== "Suspended" && daysLeft(o.expiresOn) <= 14).sort((a, b) => a.expiresOn!.localeCompare(b.expiresOn!));
  if (!rows.length) return null;
  const target = has("orgDetail") ?? has("orgs");
  return (
    <Card className="mb-4" title={`Ending soon or ended (${rows.length})`}>
      <Rows items={rows.slice(0, 8).map((o) => ({ key: o.id, title: o.name, sub: `${o.plan} · ${daysLeft(o.expiresOn!) < 0 ? "ended on" : "ends on"} ${date(o.expiresOn!)}`, end: <><Badge tone={daysLeft(o.expiresOn!) < 0 ? "red" : "amber"}>{daysLeft(o.expiresOn!) < 0 ? "Ended" : `${daysLeft(o.expiresOn!)} days left`}</Badge>{target && <Button size="sm" variant="outline" onClick={() => router.push(has("orgDetail") ? href(target[0], o.id) : href(target[0]))}>View</Button>}</> }))} />
    </Card>
  );
}

export function Usage() {
  const { db } = useScope();
  return (
    <>
      <PageHeader title="Usage" description="Seats and storage against each plan's limit." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {db.orgs.map((o) => <Card key={o.id} title={o.name}><div className="space-y-3"><Meter label="Users" value={o.users} max={limitsOf(o, db.plans).users} /><Meter label="Storage" value={o.storageGb} max={limitsOf(o, db.plans).storageGb} unit="GB" /><Meter label="Branches" value={o.branches} max={limitsOf(o, db.plans).branches} /></div></Card>)}
      </div>
    </>
  );
}

function useOrgForm() {
  const { db: all, add, toast } = useStore();
  const fields: Field[] = [
    { name: "name", label: "Organisation name" }, { name: "type", label: "Type", type: "select", options: ORG_TYPES }, { name: "city", label: "City" },
    { name: "owner", label: "Owner name" }, { name: "email", label: "Owner email", type: "email" }, { name: "plan", label: "Plan", type: "select", options: all.plans.map((p) => p.name) },
    { name: "status", label: "Status", type: "select", options: ORG_STATUS },
  ];
  const create = (v: Pick<Org, "name" | "type" | "city" | "owner" | "email" | "plan" | "status">) => {
    const id = newId("ORG");
    add("orgs", { ...v, id, users: 0, branches: 0, storageGb: 0, joined: TODAY, mrr: v.status === "Active" ? all.plans.find((p) => p.name === v.plan)?.price ?? 0 : 0 });
    toast(`${v.name} added`);
    return id;
  };
  return { fields, create };
}

export function OrgAdd({ title }: { title: string }) {
  const { href, has } = useScope();
  const form = useOrgForm();
  const router = useRouter();
  return <><PageHeader title={title} /><Card className="max-w-3xl"><Form fields={form.fields} initial={{ status: "Trial" }} submit="Add organisation" onSubmit={(v) => { const id = form.create(v); const detail = has("orgDetail"); router.push(detail ? href(detail[0], id) : href(has("orgs")?.[0] ?? "")); }} /></Card></>;
}

function OrgView({ id }: { id: string }) {
  const { db, panel: viewer } = useScope();
  const { update, toast } = useStore();
  const [panel, setPanel] = useState<"edit" | "owner" | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const o = db.orgs.find((x) => x.id === id);
  if (!o) return <Empty title="Organisation not found" />;
  const limit = limitsOf(o, db.plans);
  const canEdit = viewer === "super-owner" || viewer === "saas-admin";
  return (
    <div className="space-y-4">
      <Card title={o.name} action={<><Badge>{o.status}</Badge>{canEdit && <Button size="sm" variant="outline" onClick={() => setPanel("edit")}>Edit</Button>}</>}>
        <Details items={[["ID", o.id], ["Type", o.type], ["City", o.city], ["Owner", o.owner], ["Email", o.email], ["Plan", o.plan], ["Valid till", o.expiresOn ? date(o.expiresOn) : "No end date"], ["Joined", date(o.joined)],
          ["Users", `${o.users} of ${limit.users}`], ["Active branches", `${o.branches} of ${limit.branches}`], ["Storage", `${o.storageGb} of ${limit.storageGb} GB`], ["Monthly revenue", inr(o.mrr)]]} />
        <label className="mt-5 block max-w-xs text-xs font-medium text-slate-600">Status
          <select className={`${inputClass} mt-1`} value={o.status} onChange={(e) => { const status = e.target.value as Org["status"]; update("orgs", id, { status, mrr: status === "Active" ? db.plans.find((p) => p.name === o.plan)?.price ?? 0 : 0 }); toast("Status updated"); }}>{ORG_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        {o.expiresOn && daysLeft(o.expiresOn) < 0 && <p className="mt-2 text-xs text-red-600">Access has ended. Change "Valid till" with Edit, or mark a subscription charge paid.</p>}
      </Card>
      {LIVE && <Card title="Owner login" action={<Button size="sm" onClick={() => setPanel("owner")}>Create owner login</Button>}>
        <Rows empty="No owner login yet" items={db.staff.filter((s) => s.org === o.name && s.role === "Organisation Owner").map((s) => ({ key: s.id, title: s.name, sub: `${s.email} · ${s.status}`, end: <ResetPasswordButton staffId={s.id} name={s.name} loginId={s.email} loginCode={o.loginCode} onDone={setCredentials} /> }))} />
      </Card>}
      {canEdit && <><SignInLinkCard org={o} /><BrandingCard key={o.id} org={o} /></>}
      <Modal open={panel === "edit"} title={`Edit ${o.name}`} onClose={() => setPanel(null)}>
        {panel === "edit" && <Form onCancel={() => setPanel(null)} initial={{ ...o, expiresOn: o.expiresOn ?? "", maxUsers: o.maxUsers ?? "", maxBranches: o.maxBranches ?? "", maxStorageGb: o.maxStorageGb ?? "" }}
          fields={[{ name: "name", label: "Organisation name" }, { name: "type", label: "Type", type: "select", options: ORG_TYPES }, { name: "city", label: "City" }, { name: "owner", label: "Owner name" }, { name: "email", label: "Owner email", type: "email" },
            { name: "expiresOn", label: "Valid till (blank = no end)", type: "date", optional: true }, { name: "maxUsers", label: "User limit (blank = plan)", type: "number", optional: true }, { name: "maxBranches", label: "Branch limit (blank = plan)", type: "number", optional: true }, { name: "maxStorageGb", label: "Storage GB (blank = plan)", type: "number", optional: true }]}
          check={(v): Record<string, string> => (db.orgs.some((x) => x.id !== o.id && x.name.toLowerCase() === v.name.toLowerCase()) ? { name: "Another organisation has this name" } : {})}
          onSubmit={(v) => { update("orgs", id, { ...v, maxUsers: v.maxUsers || null, maxBranches: v.maxBranches || null, maxStorageGb: v.maxStorageGb || null }); toast("Organisation updated"); setPanel(null); }} />}
      </Modal>
      <Modal open={panel === "owner"} title="Create owner login" onClose={() => setPanel(null)}>
        {panel === "owner" && <AccountForm fields={[]} initial={{ name: o.owner, email: o.email }} onCancel={() => setPanel(null)} toPerson={() => ({ role: "owner", orgId: o.id, loginCode: o.loginCode })} onDone={(c) => { setPanel(null); setCredentials(c); }} />}
      </Modal>
      <CredentialsModal value={credentials} onClose={() => setCredentials(null)} />
    </div>
  );
}

export function Orgs({ mode, id, title }: { mode?: "registrations" | "support" | "subscriptions"; id?: string; title: string }) {
  const { db, href, has } = useScope();
  const { update, toast } = useStore();
  const router = useRouter();
  const [view, setView] = useState<string | null>(null);
  const detail = has("orgDetail")?.[0];
  const rows = mode === "registrations" ? db.orgs.filter((o) => o.status === "Trial" || o.status === "Pending") : db.orgs;
  const open = (o: Org) => (detail ? router.push(href(detail, o.id)) : setView(o.id));
  const setPlan = (o: Org, name: string) => { update("orgs", o.id, { plan: name, mrr: o.status === "Active" ? db.plans.find((p) => p.name === name)!.price : 0 }); toast("Plan changed"); };
  return (
    <>
      <PageHeader title={title} />
      <DataTable rows={rows} onRow={open} exportName="organisations" columns={[
        { key: "name", label: "Organisation" }, { key: "type", label: "Type", filter: true }, { key: "city", label: "City" }, { key: "plan", label: "Plan", filter: true },
        { key: "status", label: "Status", filter: true, render: (o) => <Badge>{o.status}</Badge> },
        mode === "support" ? { key: "tickets", label: "Open tickets", right: true, value: (o) => db.tickets.filter((t) => t.org === o.name && t.status !== "Resolved").length } : { key: "mrr", label: "Monthly", right: true, render: (o) => inr(o.mrr) },
        { key: "joined", label: "Joined", render: (o) => date(o.joined) },
      ]} actions={mode === "registrations" ? (o) => <Button size="sm" onClick={() => { update("orgs", o.id, { status: "Active", mrr: db.plans.find((p) => p.name === o.plan)?.price ?? 0 }); toast(`${o.name} approved`); }}>Approve</Button>
        : mode === "subscriptions" ? (o) => <select aria-label={`Plan for ${o.name}`} className={`${inputClass} !w-32`} value={o.plan} onChange={(e) => setPlan(o, e.target.value)}>{db.plans.map((p) => <option key={p.id}>{p.name}</option>)}</select> : undefined} />
      <Modal drawer open={!!view || !!id} title="Organisation" onClose={() => (id ? router.push(href(detail ?? "organisations")) : setView(null))}>{(view || id) && <OrgView id={(view ?? id)!} />}</Modal>
    </>
  );
}

export function OrgDetail({ id }: { id?: string }) {
  const { db, href, has } = useScope();
  const router = useRouter();
  const current = id ?? db.orgs[0]?.id;
  return (
    <>
      <PageHeader title="Organisation details" actions={<select aria-label="Choose organisation" className={`${inputClass} !w-64`} value={current} onChange={(e) => router.push(href(has("orgDetail")![0], e.target.value))}>{db.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>} />
      {current ? <OrgView id={current} /> : <Empty title="No organisations" />}
    </>
  );
}

export function Onboarding() {
  const { db, href, has } = useScope();
  const router = useRouter();
  const trials = db.orgs.filter((o) => o.status === "Trial" || o.status === "Pending");
  return (
    <>
      <PageHeader title="Onboarding" description="Add an organisation, then track it until it is active." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="New organisation"><OnboardForm /></Card>
        <Card title={`In onboarding (${trials.length})`}><Rows items={trials.map((o) => ({ key: o.id, title: o.name, sub: `${o.plan} · ${date(o.joined)}`, end: <Button size="sm" variant="outline" onClick={() => router.push(href(has("orgs")![0]))}>View</Button> }))} /></Card>
      </div>
    </>
  );
}
function OnboardForm() {
  const form = useOrgForm();
  return <Form resetOnSubmit fields={form.fields} initial={{ status: "Trial" }} submit="Start onboarding" onSubmit={(v) => { form.create(v); }} />;
}

export function Plans() {
  const { db } = useScope();
  const { add, update, toast } = useStore();
  const [edit, setEdit] = useState<Plan | null>(null);
  const [creating, setCreating] = useState(false);
  const limits: Field[] = [{ name: "price", label: "Monthly price (₹)", type: "number" }, { name: "users", label: "User limit", type: "number" }, { name: "branches", label: "Branch limit", type: "number" }, { name: "storageGb", label: "Storage (GB)", type: "number" }, { name: "features", label: "Features", type: "textarea" }];
  const invalid = (v: Plan): Record<string, string> => (v.users < 1 ? { users: "At least 1 user" } : v.branches < 1 ? { branches: "At least 1 branch" } : v.storageGb < 1 ? { storageGb: "At least 1 GB" } : {});
  return (
    <>
      <PageHeader title="Subscription plans" actions={<Button onClick={() => setCreating(true)}><LuPlus />New plan</Button>} />
      <div className="grid gap-3 md:grid-cols-3">
        {db.plans.map((p) => <Card key={p.id} title={p.name} action={<Button size="sm" variant="outline" onClick={() => setEdit(p)}>Edit</Button>}><p className="text-2xl font-semibold tabular-nums">{inr(p.price)}<span className="text-sm font-normal text-slate-500"> / month</span></p><p className="my-3 text-sm text-slate-600">{p.features}</p><Details items={[["Users", p.users], ["Branches", p.branches], ["Storage", `${p.storageGb} GB`], ["Subscribers", db.orgs.filter((o) => o.plan === p.name).length]]} />
          <h3 className="mb-1 mt-4 text-xs font-semibold text-slate-500">Modules in this plan</h3>
          <Rows items={FEATURES.map((f) => { const on = (p.modules ?? []).includes(f.name); return { key: f.name, title: f.name, end: <Toggle label={`${f.name} in ${p.name}`} checked={on} onChange={(v) => { update("plans", p.id, { modules: v ? [...(p.modules ?? []), f.name] : (p.modules ?? []).filter((m) => m !== f.name) }); toast("Plan modules updated"); }} /> }; })} /></Card>)}
      </div>
      <Modal open={!!edit} title={`Edit ${edit?.name}`} onClose={() => setEdit(null)}>
        {edit && <Form initial={edit} onCancel={() => setEdit(null)} fields={limits} check={invalid} onSubmit={(v) => { update("plans", edit.id, v); toast("Plan updated"); setEdit(null); }} />}
      </Modal>
      <Modal open={creating} title="New plan" onClose={() => setCreating(false)}>
        <Form onCancel={() => setCreating(false)} submit="Create plan" fields={[{ name: "name", label: "Plan name", full: true }, ...limits]}
          check={(v): Record<string, string> => (db.plans.some((p) => p.name.toLowerCase() === v.name.toLowerCase()) ? { name: "A plan with this name exists" } : invalid(v))}
          onSubmit={(v) => { add("plans", { ...v, id: newId("PL"), modules: FEATURES.map((f) => f.name) }); toast("Plan created"); setCreating(false); }} />
      </Modal>
    </>
  );
}

export function PlatformRevenue({ title }: { title: string }) {
  const { db } = useScope();
  const paid = db.subPayments.filter((p) => p.status === "Paid");
  return (
    <>
      <PageHeader title={title} />
      <Stats>
        <Stat label="Monthly recurring" value={short(sum(db.orgs, (o) => o.mrr))} />
        <Stat label="Collected" value={short(sum(paid, (p) => p.amount))} />
        <Stat label="Outstanding" value={short(sum(db.subPayments.filter((p) => p.status === "Due" || p.status === "Overdue"), (p) => p.amount))} />
        <Stat label="Refunded" value={short(sum(db.subPayments.filter((p) => p.status === "Refunded"), (p) => p.amount))} />
      </Stats>
      <Grid>
        <Card title="Monthly collections"><TrendChart {...collectedByMonth(db.subPayments)} format={short} kind="line" /></Card>
        <Card title="Collected by plan"><Donut data={countBy(paid, (p) => p.plan, (p) => p.amount)} format={short} /></Card>
      </Grid>
    </>
  );
}

export function SubPayments({ title, only, invoices }: { title: string; only?: SubPayment["status"][]; invoices?: boolean }) {
  const { db, panel } = useScope();
  const { add, update, toast } = useStore();
  const [charging, setCharging] = useState(false);
  const rows = db.subPayments.filter((p) => !only || only.includes(p.status)).sort((a, b) => b.date.localeCompare(a.date));
  const set = (p: SubPayment, status: SubPayment["status"]) => { update("subPayments", p.id, { status }); toast(`${p.id} marked ${status.toLowerCase()}`); };
  const canAct = (panel === "finance" || panel === "super-owner") && !invoices;
  return (
    <>
      <PageHeader title={title} actions={canAct && !only && <Button onClick={() => setCharging(true)}><LuPlus />New charge</Button>} />
      <Modal open={charging} title="New subscription charge" onClose={() => setCharging(false)}>
        <Form onCancel={() => setCharging(false)} submit="Create charge" initial={{ date: TODAY, due: addDays(TODAY, 7) }} fields={[{ name: "org", label: "Organisation", type: "select", options: db.orgs.map((o) => o.name), full: true }, { name: "amount", label: "Amount (₹)", type: "number" }, { name: "method", label: "Expected method", type: "select", options: ["UPI", "Card", "Bank Transfer", "Cheque"] }, { name: "date", label: "Charge date", type: "date" }, { name: "due", label: "Due date", type: "date" }]}
          check={(v): Record<string, string> => (v.amount <= 0 ? { amount: "Amount must be above zero" } : v.due < v.date ? { due: "Due date cannot precede the charge date" } : {})}
          onSubmit={(v) => { add("subPayments", { ...v, id: newId("SP"), plan: db.orgs.find((o) => o.name === v.org)!.plan, status: "Due" }); toast("Charge created"); setCharging(false); }} />
      </Modal>
      <DataTable rows={rows} exportName="subscription-payments" columns={[
        { key: "id", label: invoices ? "Invoice" : "Payment", value: (p) => (invoices ? p.id.replace("SP", "SINV") : p.id) }, { key: "org", label: "Organisation" }, { key: "plan", label: "Plan", filter: true },
        { key: "date", label: "Date", render: (p) => date(p.date) }, { key: "due", label: "Due", render: (p) => date(p.due) }, { key: "method", label: "Method", filter: true },
        { key: "status", label: "Status", filter: true, render: (p) => <Badge>{p.status}</Badge> }, { key: "amount", label: "Amount", right: true, render: (p) => inr(p.amount) },
      ]} actions={canAct ? (p) => p.status === "Due" || p.status === "Overdue" ? <Button size="sm" onClick={() => set(p, "Paid")}>Mark paid</Button> : p.status === "Paid" ? <Button size="sm" variant="ghost" onClick={() => set(p, "Refunded")}>Refund</Button> : null : undefined} />
    </>
  );
}

/** Live accounts: platform admins, or the owners of each organisation. */
function LiveUsers({ title, admins }: { title: string; admins?: boolean }) {
  const { db, panel } = useScope();
  const { update, session } = useStore();
  const [open, setOpen] = useState(false);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const rows = db.staff.filter((u) => (u.org === "Platform") === !!admins);
  const roles = admins ? ["SaaS Admin", "Support Admin", "Finance Admin"] : ["Organisation Owner"];
  const roleKey: Record<string, string> = { "SaaS Admin": "saas-admin", "Support Admin": "support", "Finance Admin": "finance", "Organisation Owner": "owner" };
  const canAdd = panel === "super-owner" || !admins;
  const orgOf = (name: string) => db.orgs.find((o) => o.name === name);
  return (
    <>
      <PageHeader title={title} actions={canAdd && <Button onClick={() => setOpen(true)}><LuPlus />Add person</Button>} />
      <DataTable rows={rows} exportName="users" columns={[{ key: "name", label: "Name" }, { key: "email", label: "Email or login ID" }, { key: "role", label: "Role", filter: true }, { key: "org", label: "Organisation" }, { key: "status", label: "Status", filter: true, render: (u) => <Badge>{u.status}</Badge> }]}
        actions={(u) => u.id.endsWith(session?.userId ?? "-") || !canAdd ? null : <><Button size="sm" variant="outline" onClick={() => update("staff", u.id, { status: u.status === "Disabled" ? "Active" : "Disabled" })}>{u.status === "Disabled" ? "Enable" : "Disable"}</Button>{u.role !== "Super Owner" && <ResetPasswordButton staffId={u.id} name={u.name} loginId={u.email} loginCode={orgOf(u.org ?? "")?.loginCode} onDone={setCredentials} />}</>} />
      <Modal open={open} title="Add person" onClose={() => setOpen(false)}>
        {open && <AccountForm onCancel={() => setOpen(false)} fields={[{ name: "role", label: "Role", type: "select", options: roles }, ...(admins ? [] : [{ name: "org", label: "Organisation", type: "select" as const, options: db.orgs.map((o) => o.name) }])]}
          toPerson={(v) => ({ role: roleKey[v.role], orgId: orgOf(v.org)?.id, loginCode: orgOf(v.org)?.loginCode })} onDone={(c) => { setOpen(false); setCredentials(c); }} />}
      </Modal>
      <CredentialsModal value={credentials} onClose={() => setCredentials(null)} />
    </>
  );
}

export function PlatformUsers(props: { title: string; admins?: boolean }) {
  return LIVE ? <LiveUsers {...props} /> : <DemoUsers {...props} />;
}

function DemoUsers({ title, admins }: { title: string; admins?: boolean }) {
  const { db } = useScope();
  const { setFlag, toast } = useStore();
  const rows = admins
    ? ["Platform Owner", "SaaS Admin", "Support Agent A", "Support Agent B", "Finance Admin"].map((name, i) => ({ id: `ADM-${i + 1}`, name, org: "Platform", email: `admin${i + 1}@example.com` }))
    : db.orgs.map((o) => ({ id: `USR-${o.id}`, name: o.owner, org: o.name, email: o.email }));
  const off = (id: string) => !!db.flags[`disabled:${id}`];
  return (
    <>
      <PageHeader title={title} />
      <DataTable rows={rows} exportName="users" columns={[
        { key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "org", label: "Organisation" },
        { key: "status", label: "Status", filter: true, value: (u) => (off(u.id) ? "Disabled" : "Active"), render: (u) => <Badge>{off(u.id) ? "Disabled" : "Active"}</Badge> },
      ]} actions={(u) => u.name === "Platform Owner" ? null : <Button size="sm" variant="outline" onClick={() => { setFlag(`disabled:${u.id}`, !off(u.id)); toast("Access updated"); }}>{off(u.id) ? "Enable" : "Disable"}</Button>} />
    </>
  );
}

export function Storage() {
  const { db } = useScope();
  return <><PageHeader title="Storage monitoring" /><Stats><Stat label="Storage used" value={`${Math.round(sum(db.orgs, (o) => o.storageGb) * 1000) / 1000} GB`} hint={LIVE ? "Files in the private bucket" : "Demo figure"} /></Stats><Card title="By organisation (GB)"><Bars data={db.orgs.map((o) => ({ label: o.name, value: o.storageGb })).sort((a, b) => b.value - a.value)} /></Card></>;
}

export function Features() {
  const { db } = useScope();
  const [org, setOrg] = useState(db.orgs[0]?.id ?? "");
  return (
    <>
      <PageHeader title="Feature access" description="The plan sets these. Change one here for a single organisation; changing its plan applies the plan again." actions={<select aria-label="Organisation" className={`${inputClass} !w-64`} value={org} onChange={(e) => setOrg(e.target.value)}>{db.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>} />
      <div className="max-w-2xl"><FlagList title="Features" items={FEATURES.map((f) => ({ key: `feature:${org}:${f.name}`, label: f.name, hint: f.hint, on: true }))} /></div>
    </>
  );
}

export function AuditLog() {
  const { db } = useScope();
  return <><PageHeader title="Audit logs" /><DataTable rows={db.audit} exportName="audit" pageSize={15} columns={[{ key: "date", label: "Date", render: (a) => date(a.date) }, { key: "actor", label: "Actor", filter: true }, { key: "action", label: "Action" }, { key: "entity", label: "Record" }, { key: "ip", label: "IP" }]} /></>;
}

function TicketView({ id }: { id: string }) {
  const { db, me } = useScope();
  const { update, toast } = useStore();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) return <Empty title="Ticket not found" />;
  const pick = (label: string, value: string, options: readonly string[], key: "status" | "priority" | "assignee" | "category") => (
    <label className="text-xs font-medium text-slate-600">{label}<select className={`${inputClass} mt-1`} value={value} onChange={(e) => { update("tickets", id, { [key]: e.target.value } as Partial<Ticket>); toast(`${label} updated`); }}>{options.map((o) => <option key={o}>{o}</option>)}</select></label>
  );
  return (
    <div className="space-y-4">
      <Card title={t.subject} action={<Badge>{t.status}</Badge>}>
        <Details items={[["Ticket", t.id], ["Organisation", t.org], ["Created", date(t.created)], ["Resolution", t.resolution]]} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{pick("Status", t.status, TICKET_STATUS, "status")}{pick("Priority", t.priority, PRIORITIES, "priority")}{pick("Assignee", t.assignee, AGENTS, "assignee")}{pick("Category", t.category, CATEGORIES, "category")}</div>
      </Card>
      <Card title="Conversation">
        <Rows items={t.messages.map((m, i) => ({ key: String(i), title: m.text, sub: `${m.from} · ${date(m.date)}` }))} />
        <div className="mt-3"><Form key={t.messages.length} resetOnSubmit submit="Send reply" fields={[{ name: "text", label: "Reply", type: "textarea" }]} onSubmit={(v) => { update("tickets", id, { messages: [...t.messages, { from: me, text: v.text, date: TODAY }] }); toast("Reply added"); }} /></div>
        {t.status !== "Resolved" && <div className="mt-4 border-t border-line pt-4"><Form submit="Resolve ticket" fields={[{ name: "resolution", label: "Resolution note", type: "textarea" }]} onSubmit={(v) => { update("tickets", id, { status: "Resolved", resolution: v.resolution }); toast("Ticket resolved"); }} /></div>}
      </Card>
    </div>
  );
}

export function Tickets({ title, resolved }: { title: string; resolved?: boolean }) {
  const { db, href, has } = useScope();
  const { add, toast } = useStore();
  const router = useRouter();
  const [view, setView] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const detail = has("ticketDetail")?.[0];
  return (
    <>
      <PageHeader title={title} actions={!resolved && <Button onClick={() => setAdding(true)}><LuPlus />New ticket</Button>} />
      <DataTable rows={db.tickets.filter((t) => !resolved || t.status === "Resolved")} exportName="tickets" onRow={(t) => (detail ? router.push(href(detail, t.id)) : setView(t.id))} columns={[
        { key: "id", label: "Ticket" }, { key: "subject", label: "Subject" }, { key: "org", label: "Organisation", filter: true }, { key: "category", label: "Category", filter: true },
        { key: "priority", label: "Priority", filter: true, render: (t) => <Badge>{t.priority}</Badge> }, { key: "status", label: "Status", filter: true, render: (t) => <Badge>{t.status}</Badge> },
        resolved ? { key: "resolution", label: "Resolution" } : { key: "assignee", label: "Assignee", filter: true }, { key: "created", label: "Created", render: (t) => date(t.created) },
      ]} />
      <Modal drawer open={!!view} title="Ticket" onClose={() => setView(null)}>{view && <TicketView id={view} />}</Modal>
      <Modal open={adding} title="New ticket" onClose={() => setAdding(false)}>
        <Form onCancel={() => setAdding(false)} fields={[{ name: "subject", label: "Subject", full: true }, { name: "org", label: "Organisation", type: "select", options: db.orgs.map((o) => o.name) }, { name: "category", label: "Category", type: "select", options: CATEGORIES }, { name: "priority", label: "Priority", type: "select", options: PRIORITIES }, { name: "assignee", label: "Assignee", type: "select", options: AGENTS }]}
          onSubmit={(v) => { add("tickets", { ...v, id: newId("SUP"), status: "Open", created: TODAY, resolution: "", messages: [] }); toast("Ticket created"); setAdding(false); }} />
      </Modal>
    </>
  );
}

export function TicketDetail({ id }: { id?: string }) {
  const { db, href, has } = useScope();
  const router = useRouter();
  const current = id ?? db.tickets[0]?.id;
  return (
    <>
      <PageHeader title="Ticket details" actions={<select aria-label="Choose ticket" className={`${inputClass} !w-72`} value={current} onChange={(e) => router.push(href((has("ticketDetail") ?? has("tickets"))![0], e.target.value))}>{db.tickets.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.subject}</option>)}</select>} />
      {current ? <TicketView id={current} /> : <Empty title="No tickets" />}
    </>
  );
}

export function TicketGroups({ by, title }: { by: "category" | "priority" | "status"; title: string }) {
  const { db, href, has } = useScope();
  const router = useRouter();
  const keys: readonly string[] = by === "category" ? CATEGORIES : by === "priority" ? PRIORITIES : TICKET_STATUS;
  return (
    <>
      <PageHeader title={title} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {keys.map((k) => { const list = db.tickets.filter((t) => t[by] === k); return <Card key={k} title={`${k} (${list.length})`}><Rows items={list.map((t) => ({ key: t.id, title: <button type="button" className="text-left hover:text-brand-700" onClick={() => router.push(href(has("ticketDetail")![0], t.id))}>{t.subject}</button>, sub: `${t.id} · ${t.org}` }))} /></Card>; })}
      </div>
    </>
  );
}

export function SupportOverview({ title }: { title: string }) {
  const { db } = useScope();
  const open = db.tickets.filter((t) => t.status !== "Resolved");
  return (
    <>
      <PageHeader title={title} />
      <Stats><Stat label="Open" value={open.length} /><Stat label="High priority" value={open.filter((t) => t.priority === "High").length} /><Stat label="Waiting" value={open.filter((t) => t.status === "Waiting").length} /><Stat label="Resolved" value={db.tickets.length - open.length} /></Stats>
      <Shortcuts views={["tickets", "ticketBoard"]} />
      <Grid><Card title="By category"><Bars data={countBy(db.tickets, (t) => t.category)} /></Card><Card title="By status"><Donut data={countBy(db.tickets, (t) => t.status)} /></Card></Grid>
    </>
  );
}

export function FinanceOverview() {
  return <><PlatformRevenue title="Finance dashboard" /><Shortcuts views={["subOutstanding", "subscriptionPayments", "refunds", "subInvoices"]} /></>;
}

/** Money position per organisation across all subscription charges. */
export function PaymentRecords({ title }: { title: string }) {
  const { db } = useScope();
  const { range, picker } = useDateRange("All time", false);
  const list = db.subPayments.filter((p) => inRange(p.date, range));
  const total = (rows: SubPayment[], ...status: SubPayment["status"][]) => sum(rows.filter((p) => status.includes(p.status)), (p) => p.amount);
  const rows = [...new Set(list.map((p) => p.org))].map((org) => {
    const own = list.filter((p) => p.org === org);
    return { id: org, org, charges: own.length, paid: total(own, "Paid"), due: total(own, "Due"), overdue: total(own, "Overdue"), refunded: total(own, "Refunded"), last: own.map((p) => p.date).sort().at(-1) ?? "" };
  });
  const money = (key: "paid" | "due" | "overdue" | "refunded", label: string) => ({ key, label, right: true, render: (r: (typeof rows)[number]) => inr(r[key]) });
  return (
    <>
      <PageHeader title={title} description="Totals per organisation for the chosen period." actions={picker} />
      <Stats><Stat label="Received" value={short(total(list, "Paid"))} /><Stat label="Due" value={short(total(list, "Due"))} /><Stat label="Overdue" value={short(total(list, "Overdue"))} /><Stat label="Refunded" value={short(total(list, "Refunded"))} /></Stats>
      <Card className="mb-4" title="Received by method"><Bars format={inr} data={countBy(list.filter((p) => p.status === "Paid"), (p) => p.method || "Not recorded", (p) => p.amount)} /></Card>
      <DataTable rows={rows} exportName="payment-records" columns={[{ key: "org", label: "Organisation" }, { key: "charges", label: "Charges", right: true }, money("paid", "Received"), money("due", "Due"), money("overdue", "Overdue"), money("refunded", "Refunded"), { key: "last", label: "Last charge", render: (r) => date(r.last) }]} />
    </>
  );
}

/** Growth and mix over time, distinct from the day-to-day overview. */
export function PlatformAnalytics({ title }: { title: string }) {
  const { db } = useScope();
  const keys = months(12);
  const joined = keys.map((m) => db.orgs.filter((o) => o.joined.startsWith(m)).length);
  const total = keys.map((m) => db.orgs.filter((o) => o.joined.slice(0, 7) <= m).length);
  const paying = db.orgs.filter((o) => o.mrr > 0);
  const mrr = sum(paying, (o) => o.mrr);
  return (
    <>
      <PageHeader title={title} description="Growth and revenue mix." />
      <Stats>
        <Stat label="Paying organisations" value={paying.length} hint={`${db.orgs.length ? Math.round((paying.length / db.orgs.length) * 100) : 0}% of all`} />
        <Stat label="Average revenue per organisation" value={short(paying.length ? Math.round(mrr / paying.length) : 0)} />
        <Stat label="Annual run rate" value={short(mrr * 12)} />
        <Stat label="Expired or suspended" value={db.orgs.filter((o) => o.status === "Expired" || o.status === "Suspended").length} />
      </Stats>
      <Grid>
        <Card title="New registrations (12 months)"><TrendChart labels={keys.map(monthName)} series={[{ name: "Joined", values: joined }]} /></Card>
        <Card title="Organisation growth"><TrendChart kind="line" labels={keys.map(monthName)} series={[{ name: "Total", values: total }]} /></Card>
        <Card title="Monthly revenue by plan"><Donut format={short} data={countBy(paying, (o) => o.plan, (o) => o.mrr)} /></Card>
        <Card title="Monthly revenue by organisation type"><Bars format={short} data={countBy(paying, (o) => o.type, (o) => o.mrr)} /></Card>
      </Grid>
    </>
  );
}

/** SaaS admin: onboarding queue and organisations close to a plan limit. */
export function SaasOverview({ title }: { title: string }) {
  const { db } = useScope();
  const queue = db.orgs.filter((o) => o.status === "Trial" || o.status === "Pending");
  const near = db.orgs.flatMap((o) => {
    const plan = limitsOf(o, db.plans);
    const over = ([["users", o.users, plan.users], ["branches", o.branches, plan.branches], ["storage", o.storageGb, plan.storageGb]] as const).filter(([, used, max]) => max > 0 && used / max >= 0.8);
    return over.length ? [{ id: o.id, name: o.name, plan: o.plan, text: over.map(([k, used, max]) => `${k} ${used}/${max}`).join(", ") }] : [];
  });
  const open = db.tickets.filter((t) => t.status !== "Resolved");
  return (
    <>
      <PageHeader title={title} />
      <Stats><Stat label="In onboarding" value={queue.length} /><Stat label="Near a plan limit" value={near.length} /><Stat label="Active users" value={sum(db.orgs, (o) => o.users)} /><Stat label="Open tickets" value={open.length} /></Stats>
      <Shortcuts views={["onboarding", "orgs", "subscriptions", "features", "tickets"]} />
      <Grid>
        <Card title="Onboarding queue"><Rows empty="Nobody waiting" items={queue.map((o) => ({ key: o.id, title: o.name, sub: `${o.plan} · joined ${date(o.joined)}`, end: <Badge>{o.status}</Badge> }))} /></Card>
        <Card title="Upgrade candidates"><Rows empty="No organisation is near its limit" items={near.map((n) => ({ key: n.id, title: n.name, sub: n.text, end: <Badge tone="amber">{n.plan}</Badge> }))} /></Card>
        <Card title="Oldest open tickets"><Rows empty="No open tickets" items={[...open].sort((a, b) => a.created.localeCompare(b.created)).slice(0, 6).map((t) => ({ key: t.id, title: t.subject, sub: `${t.org} · ${date(t.created)}`, end: <Badge>{t.priority}</Badge> }))} /></Card>
        <Card title="Organisations by plan"><Donut data={countBy(db.orgs, (o) => o.plan)} /></Card>
      </Grid>
    </>
  );
}

export function Enquiries({ title }: { title: string }) {
  const { db } = useScope();
  const { update, toast } = useStore();
  return (
    <>
      <PageHeader title={title} description="People who asked for a walkthrough on the public website." />
      <DataTable rows={db.enquiries} exportName="website-enquiries" columns={[
        { key: "created", label: "Date", render: (e) => date(e.created.slice(0, 10)) }, { key: "name", label: "Name" }, { key: "clinic", label: "Clinic" }, { key: "phone", label: "Phone" }, { key: "city", label: "City" }, { key: "email", label: "Email" }, { key: "message", label: "Message" },
        { key: "status", label: "Status", filter: true, render: (e) => <select aria-label={`Status of ${e.name}`} className={`${inputClass} !w-32`} value={e.status} onChange={(x) => { update("enquiries", e.id, { status: x.target.value as "New" }); toast("Updated"); }}><option>New</option><option>Contacted</option><option>Closed</option></select> },
      ]} />
    </>
  );
}
