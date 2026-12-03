"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import type { Org, Plan, SubPayment, Ticket } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { Badge, Button, Card, Details, Empty, Modal, PageHeader, Stat, Stats } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Form, inputClass, type Field } from "@/components/form";
import { Bars, Donut, Meter, TrendChart } from "@/components/charts";
import { date, inr, monthName, months, short, sum, TODAY } from "@/utils/format";
import { countBy, FlagList, Grid, Rows, Shortcuts } from "./shared";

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
      <Grid>
        <Card title="Subscription collections"><TrendChart {...collectedByMonth(db.subPayments)} format={short} /></Card>
        <Card title="Organisations by plan"><Donut data={countBy(db.orgs, (o) => o.plan)} /></Card>
        <Card title="Organisations by type"><Bars data={countBy(db.orgs, (o) => o.type)} /></Card>
        <Card title="Organisation status"><Bars data={countBy(db.orgs, (o) => o.status)} /></Card>
      </Grid>
    </>
  );
}

export function Usage() {
  const { db } = useScope();
  const limit = (o: Org) => db.plans.find((p) => p.name === o.plan);
  return (
    <>
      <PageHeader title="Usage" description="Seats and storage against each plan's limit." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {db.orgs.map((o) => <Card key={o.id} title={o.name}><div className="space-y-3"><Meter label="Users" value={o.users} max={limit(o)?.users ?? o.users} /><Meter label="Storage" value={o.storageGb} max={limit(o)?.storageGb ?? 1} unit="GB" /><Meter label="Branches" value={o.branches} max={limit(o)?.branches ?? o.branches} /></div></Card>)}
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
    add("orgs", { ...v, id, users: 1, branches: 1, storageGb: 0, joined: TODAY, mrr: v.status === "Active" ? all.plans.find((p) => p.name === v.plan)?.price ?? 0 : 0 });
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
  const { db } = useScope();
  const { update, toast } = useStore();
  const o = db.orgs.find((x) => x.id === id);
  if (!o) return <Empty title="Organisation not found" />;
  return (
    <Card title={o.name} action={<Badge>{o.status}</Badge>}>
      <Details items={[["ID", o.id], ["Type", o.type], ["City", o.city], ["Owner", o.owner], ["Email", o.email], ["Plan", o.plan], ["Users", o.users], ["Branches", o.branches], ["Storage", `${o.storageGb} GB`], ["Monthly revenue", inr(o.mrr)], ["Joined", date(o.joined)]]} />
      <label className="mt-5 block max-w-xs text-xs font-medium text-slate-600">Status
        <select className={`${inputClass} mt-1`} value={o.status} onChange={(e) => { const status = e.target.value as Org["status"]; update("orgs", id, { status, mrr: status === "Active" ? db.plans.find((p) => p.name === o.plan)?.price ?? 0 : 0 }); toast("Status updated"); }}>{ORG_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
    </Card>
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
  const { update, toast } = useStore();
  const [edit, setEdit] = useState<Plan | null>(null);
  return (
    <>
      <PageHeader title="Subscription plans" />
      <div className="grid gap-3 md:grid-cols-3">
        {db.plans.map((p) => <Card key={p.id} title={p.name} action={<Button size="sm" variant="outline" onClick={() => setEdit(p)}>Edit</Button>}><p className="text-2xl font-semibold tabular-nums">{inr(p.price)}<span className="text-sm font-normal text-slate-500"> / month</span></p><p className="my-3 text-sm text-slate-600">{p.features}</p><Details items={[["Users", p.users], ["Branches", p.branches], ["Storage", `${p.storageGb} GB`], ["Subscribers", db.orgs.filter((o) => o.plan === p.name).length]]} /></Card>)}
      </div>
      <Modal open={!!edit} title={`Edit ${edit?.name}`} onClose={() => setEdit(null)}>
        {edit && <Form initial={edit} onCancel={() => setEdit(null)} fields={[{ name: "price", label: "Monthly price (₹)", type: "number" }, { name: "users", label: "User limit", type: "number" }, { name: "branches", label: "Branch limit", type: "number" }, { name: "storageGb", label: "Storage (GB)", type: "number" }, { name: "features", label: "Features", type: "textarea" }]}
          check={(v): Record<string, string> => (v.users < 1 ? { users: "At least 1 user" } : v.branches < 1 ? { branches: "At least 1 branch" } : v.storageGb < 1 ? { storageGb: "At least 1 GB" } : {})}
          onSubmit={(v) => { update("plans", edit.id, v); toast("Plan updated"); setEdit(null); }} />}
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
  const { update, toast } = useStore();
  const rows = db.subPayments.filter((p) => !only || only.includes(p.status)).sort((a, b) => b.date.localeCompare(a.date));
  const set = (p: SubPayment, status: SubPayment["status"]) => { update("subPayments", p.id, { status }); toast(`${p.id} marked ${status.toLowerCase()}`); };
  const canAct = panel === "finance" && !invoices;
  return (
    <>
      <PageHeader title={title} />
      <DataTable rows={rows} exportName="subscription-payments" columns={[
        { key: "id", label: invoices ? "Invoice" : "Payment", value: (p) => (invoices ? p.id.replace("SP", "SINV") : p.id) }, { key: "org", label: "Organisation" }, { key: "plan", label: "Plan", filter: true },
        { key: "date", label: "Date", render: (p) => date(p.date) }, { key: "due", label: "Due", render: (p) => date(p.due) }, { key: "method", label: "Method", filter: true },
        { key: "status", label: "Status", filter: true, render: (p) => <Badge>{p.status}</Badge> }, { key: "amount", label: "Amount", right: true, render: (p) => inr(p.amount) },
      ]} actions={canAct ? (p) => p.status === "Due" || p.status === "Overdue" ? <Button size="sm" onClick={() => set(p, "Paid")}>Mark paid</Button> : p.status === "Paid" ? <Button size="sm" variant="ghost" onClick={() => set(p, "Refunded")}>Refund</Button> : null : undefined} />
    </>
  );
}

export function PlatformUsers({ title, admins }: { title: string; admins?: boolean }) {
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
  return <><PageHeader title="Storage monitoring" /><Stats><Stat label="Storage used" value={`${sum(db.orgs, (o) => o.storageGb)} GB`} /></Stats><Card title="By organisation (GB)"><Bars data={db.orgs.map((o) => ({ label: o.name, value: o.storageGb })).sort((a, b) => b.value - a.value)} /></Card></>;
}

export function Features() {
  const { db } = useScope();
  const [org, setOrg] = useState(db.orgs[0]?.id ?? "");
  return (
    <>
      <PageHeader title="Feature access" actions={<select aria-label="Organisation" className={`${inputClass} !w-64`} value={org} onChange={(e) => setOrg(e.target.value)}>{db.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>} />
      <div className="max-w-2xl"><FlagList title="Modules" items={["Leads", "Appointments", "Invoicing", "Revenue Intelligence", "Advanced Reports"].map((f, i) => ({ key: `feature:${org}:${f}`, label: f, on: i < 3 }))} /></div>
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
      <PageHeader title="Ticket details" actions={<select aria-label="Choose ticket" className={`${inputClass} !w-72`} value={current} onChange={(e) => router.push(href(has("ticketDetail")![0], e.target.value))}>{db.tickets.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.subject}</option>)}</select>} />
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
