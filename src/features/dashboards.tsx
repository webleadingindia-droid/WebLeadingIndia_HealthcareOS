"use client";
import { useState } from "react";
import { useScope } from "@/lib/scope";
import { Badge, Button, Card, PageHeader, Stat, Stats } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Bars, Donut, TrendChart } from "@/components/charts";
import { funnel, monthly, recoveries, revenue } from "@/lib/revenue";
import { date, download, inr, monthName, short, sum, toCsv, TODAY } from "@/utils/format";
import { countBy, Grid, Rows, Shortcuts } from "./shared";
import { FollowupList } from "./schedule";

function Money() {
  const { db } = useScope();
  const m = monthly(db);
  return <Card title="Invoiced and collected"><TrendChart labels={m.map((x) => monthName(x.month))} series={[{ name: "Invoiced", values: m.map((x) => x.invoiced) }, { name: "Collected", values: m.map((x) => x.collected) }]} format={short} /></Card>;
}

export function Revenue({ title }: { title: string }) {
  const { db } = useScope();
  const r = revenue(db);
  const live = db.invoices.filter((i) => !i.cancelled);
  return (
    <>
      <PageHeader title={title} description="Money figures come only from invoices and payment records." />
      <Stats><Stat label="Potential" value={short(r.potential)} hint="Open enquiries" /><Stat label="Quoted" value={short(r.quoted)} /><Stat label="Invoiced" value={short(r.invoiced)} /><Stat label="Collected" value={short(r.collected)} /></Stats>
      <Stats><Stat label="Outstanding" value={short(r.outstanding)} /><Stat label="Recovered" value={short(r.recovered)} hint={`${recoveries(db).length} payments after due date`} /><Stat label="Lost" value={short(r.lost)} /><Stat label="Collection rate" value={`${r.invoiced ? Math.round((r.collected / r.invoiced) * 100) : 0}%`} /></Stats>
      <Grid>
        <Money />
        <Card title="Enquiry funnel"><Bars funnel data={funnel(db)} /></Card>
        <Card title="Invoiced by service"><Bars format={short} data={countBy(live, (i) => i.service, (i) => i.amount - i.discount)} /></Card>
        <Card title="Invoiced by branch"><Donut format={short} data={countBy(live, (i) => i.branch, (i) => i.amount - i.discount)} /></Card>
      </Grid>
    </>
  );
}

export function OrgDashboard({ title }: { title: string }) {
  const { db } = useScope();
  const r = revenue(db);
  const due = db.followups.filter((f) => f.status === "Open" && f.date <= TODAY).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageHeader title={title} description={date(TODAY)} />
      <Stats><Stat label="Collected" value={short(r.collected)} /><Stat label="Outstanding" value={short(r.outstanding)} /><Stat label="Open enquiries" value={db.leads.filter((l) => l.status !== "Converted" && l.status !== "Lost").length} /><Stat label="Appointments today" value={db.appointments.filter((a) => a.date === TODAY).length} /></Stats>
      <Shortcuts views={["leads", "appointments", "followups", "invoices", "revenue", "revenueReports"]} />
      <Grid>
        <Money />
        <Card title="Enquiry funnel"><Bars funnel data={funnel(db)} /></Card>
        <Card title={`Follow-ups due (${due.length})`}><FollowupList rows={due.slice(0, 6)} /></Card>
        <Card title="Enquiries by source"><Bars data={countBy(db.leads, (l) => l.source)} /></Card>
      </Grid>
    </>
  );
}

export function ReceptionDashboard() {
  const { db } = useScope();
  const today = db.appointments.filter((a) => a.date === TODAY).sort((a, b) => a.time.localeCompare(b.time));
  return (
    <>
      <PageHeader title="Reception dashboard" description={date(TODAY)} />
      <Shortcuts views={["newEnquiry", "registerPatient", "booking", "checkin", "leadSearch"]} />
      <Stats><Stat label="Appointments today" value={today.length} /><Stat label="Waiting to check in" value={today.filter((a) => a.status === "Scheduled").length} /><Stat label="Checked in" value={today.filter((a) => a.status === "Checked-in").length} /><Stat label="New enquiries" value={db.leads.filter((l) => l.status === "New").length} /></Stats>
      <Card title="Today's queue"><Rows empty="No appointments today" items={today.map((a) => ({ key: a.id, title: `${a.time} · ${a.patient}`, sub: `${a.doctor} · ${a.type}`, end: <Badge>{a.status}</Badge> }))} /></Card>
    </>
  );
}

export function CounsellorDashboard() {
  const { db } = useScope();
  const open = db.followups.filter((f) => f.status === "Open" && f.date <= TODAY).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageHeader title="Counsellor dashboard" description="Overdue follow-ups appear first." />
      <Stats><Stat label="Assigned enquiries" value={db.leads.length} /><Stat label="Due or overdue" value={open.length} /><Stat label="Pending decisions" value={db.cases.filter((c) => c.stage === "Pending Decision").length} /><Stat label="Converted" value={db.leads.filter((l) => l.status === "Converted").length} /></Stats>
      <Shortcuts views={["leads", "followupCalendar", "pendingDecisions", "tasks"]} />
      <Grid><Card title="Follow-ups to do"><FollowupList rows={open.slice(0, 8)} /></Card><Card title="My funnel"><Bars funnel data={funnel(db)} /></Card></Grid>
    </>
  );
}

export function DoctorDashboard() {
  const { db } = useScope();
  const upcoming = db.appointments.filter((a) => a.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return (
    <>
      <PageHeader title="Doctor dashboard" description={date(TODAY)} />
      <Stats><Stat label="Today" value={upcoming.filter((a) => a.date === TODAY).length} /><Stat label="Upcoming" value={upcoming.filter((a) => a.date > TODAY).length} /><Stat label="Assigned patients" value={db.patients.length} /><Stat label="Active services" value={db.cases.filter((c) => c.stage === "Started").length} /></Stats>
      <Shortcuts views={["appointments", "doctorPatients", "doctorWorkflow"]} />
      <Card title="Next appointments"><Rows empty="No upcoming appointments" items={upcoming.slice(0, 8).map((a) => ({ key: a.id, title: a.patient, sub: `${date(a.date)} ${a.time} · ${a.type}`, end: <Badge>{a.status}</Badge> }))} /></Card>
    </>
  );
}

export function BillingDashboard() {
  const { db } = useScope();
  const r = revenue(db);
  return (
    <>
      <PageHeader title="Finance dashboard" />
      <Stats><Stat label="Invoiced" value={short(r.invoiced)} /><Stat label="Collected" value={short(r.collected)} /><Stat label="Outstanding" value={short(r.outstanding)} /><Stat label="Collected today" value={short(sum(db.payments.filter((p) => p.date === TODAY && p.kind === "Payment"), (p) => p.amount))} /></Stats>
      <Shortcuts views={["createInvoice", "recordPayment", "outstanding", "receipts"]} />
      <Grid><Money /><Card title="Collected by method"><Donut format={short} data={countBy(db.payments.filter((p) => p.kind === "Payment"), (p) => p.method, (p) => p.amount)} /></Card></Grid>
    </>
  );
}

export function StaffPerformance({ title, mine }: { title: string; mine?: boolean }) {
  const { db, me } = useScope();
  const names = mine ? [me] : [...new Set(db.leads.map((l) => l.counsellor))];
  const rows = names.map((name) => {
    const leads = db.leads.filter((l) => l.counsellor === name);
    const won = leads.filter((l) => l.status === "Converted");
    return { id: name, name, leads: leads.length, won: won.length, rate: leads.length ? Math.round((won.length / leads.length) * 100) : 0, value: sum(won, (l) => l.value), done: db.followups.filter((f) => f.staff === name && f.status === "Done").length, overdue: db.followups.filter((f) => f.staff === name && f.status === "Open" && f.date < TODAY).length };
  });
  return (
    <>
      <PageHeader title={title} description="Package value is the estimate on converted enquiries, not money received." />
      {mine && <Stats><Stat label="Enquiries" value={rows[0].leads} /><Stat label="Converted" value={rows[0].won} /><Stat label="Conversion rate" value={`${rows[0].rate}%`} /><Stat label="Overdue follow-ups" value={rows[0].overdue} /></Stats>}
      <DataTable rows={rows} exportName="performance" columns={[{ key: "name", label: "Counsellor" }, { key: "leads", label: "Enquiries", right: true }, { key: "won", label: "Converted", right: true }, { key: "rate", label: "Rate", right: true, render: (r) => `${r.rate}%` }, { key: "value", label: "Package value", right: true, render: (r) => inr(r.value) }, { key: "done", label: "Follow-ups done", right: true }, { key: "overdue", label: "Overdue", right: true }]} />
    </>
  );
}

export function Activities() {
  const { db } = useScope();
  const rows = db.followups.filter((f) => f.status === "Done").sort((a, b) => b.date.localeCompare(a.date));
  return <><PageHeader title="Counselling activities" /><DataTable rows={rows} exportName="activities" columns={[{ key: "date", label: "Date", render: (f) => date(f.date) }, { key: "patient", label: "Patient" }, { key: "channel", label: "Channel", filter: true }, { key: "outcome", label: "Outcome", filter: true }, { key: "notes", label: "Notes" }]} /></>;
}

export function Reports({ title }: { title: string }) {
  const { db, def } = useScope();
  const [last, setLast] = useState("");
  const platform = def.area === "platform";
  const reports: { name: string; rows: object[] }[] = platform
    ? [{ name: "Organisations", rows: db.orgs }, { name: "Subscription payments", rows: db.subPayments }, { name: "Support tickets", rows: db.tickets.map(({ messages, ...t }) => t) }]
    : [{ name: "Enquiries", rows: db.leads }, { name: "Appointments", rows: db.appointments }, { name: "Invoices", rows: db.invoices }, { name: "Payments", rows: db.payments }];
  return (
    <>
      <PageHeader title={title} description="Download the records your role can see as CSV." />
      <Card className="max-w-2xl"><Rows items={reports.map((r) => ({ key: r.name, title: r.name, sub: `${r.rows.length} records`, end: <Button size="sm" variant="outline" disabled={!r.rows.length} onClick={() => { download(`${r.name.toLowerCase().replace(/ /g, "-")}.csv`, toCsv(r.rows as Record<string, unknown>[])); setLast(r.name); }}>Download CSV</Button> }))} />{last && <p className="mt-3 text-xs text-slate-500">{last} downloaded.</p>}</Card>
    </>
  );
}
