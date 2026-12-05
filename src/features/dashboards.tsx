"use client";
import Link from "next/link";
import { useScope } from "@/lib/scope";
import { Badge, Button, Card, PageHeader, Stat, Stats } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Bars, Donut } from "@/components/charts";
import { funnel, revenue, signed } from "@/lib/revenue";
import { branchRows, leakage, pendingRows, staffRows } from "@/lib/reports";
import { date, inr, short, sum, TODAY } from "@/utils/format";
import { Money } from "./money-chart";
import { countBy, Grid, Rows, Shortcuts } from "./shared";
import { FollowupList } from "./schedule";

/** Owner: how the whole organisation is doing and where money is slipping. */
export function OrgDashboard({ title }: { title: string }) {
  const { db, has, href } = useScope();
  const r = revenue(db);
  const signals = leakage(db).filter((s) => s.items.length);
  const link = has("revenue");
  return (
    <>
      <PageHeader title={title} description={date(TODAY)} />
      <Stats><Stat label="Collected" value={short(r.collected)} /><Stat label="Outstanding" value={short(r.outstanding)} /><Stat label="Recovered" value={short(r.recovered)} /><Stat label="Open enquiry value" value={short(r.potential)} /></Stats>
      <Shortcuts views={["revenue", "reports", "leads", "staff", "branches"]} />
      <Grid>
        <Money />
        <Card title="Where revenue is slipping" action={link && <Link className="text-xs font-medium text-brand-700" href={href(link[0])}>Open analysis</Link>}>
          <Rows empty="Nothing needs attention" items={signals.map((s) => ({ key: s.key, title: s.label, sub: `${s.items.length} item${s.items.length === 1 ? "" : "s"}`, end: s.amount ? <b className="tabular-nums">{short(s.amount)}</b> : undefined }))} />
        </Card>
        <Card title="Branch comparison (collected)"><Bars format={short} data={branchRows(db).map((b) => ({ label: b.name as string, value: b.collected as number }))} /></Card>
        <Card title="Enquiries by source"><Bars data={countBy(db.leads, (l) => l.source)} /></Card>
      </Grid>
    </>
  );
}

/** Clinic admin: what has to happen today. */
export function ClinicDashboard({ title }: { title: string }) {
  const { db } = useScope();
  const today = db.appointments.filter((a) => a.date === TODAY).sort((a, b) => a.time.localeCompare(b.time));
  const due = db.followups.filter((f) => f.status === "Open" && f.date <= TODAY).sort((a, b) => a.date.localeCompare(b.date));
  const tasks = db.tasks.filter((t) => t.status !== "Done").sort((a, b) => a.due.localeCompare(b.due));
  const unpaid = pendingRows(db).filter((r) => (r.due as string) < TODAY);
  return (
    <>
      <PageHeader title={title} description={`Today's work · ${date(TODAY)}`} />
      <Stats><Stat label="Appointments today" value={today.length} /><Stat label="Follow-ups due" value={due.length} /><Stat label="Open tasks" value={tasks.length} /><Stat label="Overdue invoices" value={unpaid.length} /></Stats>
      <Shortcuts views={["leads", "appointments", "followups", "invoices", "revenueReports"]} />
      <Grid>
        <Card title="Today's appointments"><Rows empty="No appointments today" items={today.slice(0, 7).map((a) => ({ key: a.id, title: `${a.time} · ${a.patient}`, sub: a.doctor, end: <Badge>{a.status}</Badge> }))} /></Card>
        <Card title={`Follow-ups due (${due.length})`}><FollowupList rows={due.slice(0, 6)} /></Card>
        <Card title="Tasks to finish"><Rows empty="All tasks done" items={tasks.slice(0, 6).map((t) => ({ key: t.id, title: t.title, sub: `${t.assignee} · due ${date(t.due)}`, end: <Badge>{t.status}</Badge> }))} /></Card>
        <Card title="Collect these first"><Rows empty="No overdue invoices" items={unpaid.slice(0, 6).map((r) => ({ key: r.id, title: r.patient as string, sub: `${r.overdue} days overdue`, end: <b className="tabular-nums">{inr(r.balance as number)}</b> }))} /></Card>
      </Grid>
    </>
  );
}

/** Branch manager: one branch's team and month. */
export function BranchDashboard({ title }: { title: string }) {
  const { db, branch } = useScope();
  const month = TODAY.slice(0, 7);
  const [row] = branchRows(db, (d) => d.startsWith(month)).filter((b) => b.name === branch);
  const team = staffRows(db, (d) => d.startsWith(month));
  const today = db.appointments.filter((a) => a.date === TODAY);
  return (
    <>
      <PageHeader title={title} description={`${branch} branch · this month`} />
      <Stats><Stat label="New enquiries" value={row?.leads ?? 0} /><Stat label="Conversion rate" value={`${row?.rate ?? 0}%`} /><Stat label="Collected" value={short((row?.collected as number) ?? 0)} /><Stat label="Visits today" value={today.length} /></Stats>
      <Shortcuts views={["leads", "appointments", "staffPerformance", "tasks", "reports"]} />
      <Grid>
        <Card title="Team this month"><Rows empty="No team activity yet" items={team.map((s) => ({ key: s.id, title: s.name as string, sub: `${s.leads} enquiries · ${s.won} converted · ${s.done} follow-ups done`, end: s.overdue ? <Badge tone="red">{`${s.overdue} overdue`}</Badge> : <Badge tone="green">On time</Badge> }))} /></Card>
        <Card title="Enquiry funnel"><Bars funnel data={funnel(db)} /></Card>
      </Grid>
      <Money />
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
      <Stats><Stat label="Invoiced" value={short(r.invoiced)} /><Stat label="Collected" value={short(r.collected)} /><Stat label="Outstanding" value={short(r.outstanding)} /><Stat label="Collected today" value={short(sum(db.payments.filter((p) => p.date === TODAY), signed))} /></Stats>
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
