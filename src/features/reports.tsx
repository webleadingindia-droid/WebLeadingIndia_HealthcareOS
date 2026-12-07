"use client";
import { useState } from "react";
import { LuPrinter } from "react-icons/lu";
import { useScope } from "@/lib/scope";
import { moduleOn } from "@/lib/access";
import { useStore } from "@/lib/store";
import { branchRows, collectionRows, leakage, lostRows, orgReports, pendingRows, platformReports, recoveredRows, staffRows, type Report, type ReportColumn, type ReportRow } from "@/lib/reports";
import { funnel, recoveries, revenue } from "@/lib/revenue";
import { Badge, Button, Card, Empty, PageHeader, Stat, Stats, Tabs } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { useDateRange, inRange } from "@/components/date-range";
import { inputClass } from "@/components/form";
import { Bars, Donut } from "@/components/charts";
import { date, inr, short, sum } from "@/utils/format";
import { countBy, Grid, Rows } from "./shared";
import { Money } from "./money-chart";

const columnsFor = (columns: ReportColumn[]) => columns.map((c) => ({
  key: c.key, label: c.label, filter: c.filter, right: c.number,
  render: c.money ? (r: ReportRow) => inr(r[c.key] as number) : c.date ? (r: ReportRow) => date(r[c.key] as string) : undefined,
}));

function ReportView({ report }: { report: Report }) {
  return (
    <>
      <p className="mb-2 text-xs text-slate-500">
        {report.basis} · {report.rows.length} row{report.rows.length === 1 ? "" : "s"}
        {report.total && <> · Total <b className="text-ink">{inr(sum(report.rows, (r) => r[report.total!] as number))}</b></>}
      </p>
      <DataTable key={report.id} rows={report.rows} exportName={`${report.id}-report`} pageSize={15} columns={columnsFor(report.columns)}
        toolbar={<Button variant="outline" onClick={() => window.print()}><LuPrinter />Print</Button>} />
    </>
  );
}

/** Report builder. `only` limits the list, e.g. to money reports for finance. */
export function Reports({ title, only }: { title: string; only?: string[] }) {
  const { db, def, panel, orgId } = useScope();
  const { db: all } = useStore();
  const { range, picker, invalid, ready } = useDateRange(only ? "This financial year" : "All time");
  const [id, setId] = useState("");
  const within = (d: string) => inRange(d, range);
  const list = (def.area === "platform" ? platformReports(db, within) : orgReports(db, within))
    .filter((r) => (!only || only.includes(r.id)) && r.modules.every((m) => moduleOn(all.flags, panel, orgId, m)));
  const report = list.find((r) => r.id === id) ?? list[0];
  if (!report) return <><PageHeader title={title} /><Empty title="No reports are enabled for your role" /></>;
  return (
    <>
      <PageHeader title={title} description="Choose a report and a period, then export or print it." />
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <select aria-label="Report" className={`${inputClass} !w-72`} value={report.id} onChange={(e) => setId(e.target.value)}>{list.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        {picker}
      </div>
      {invalid ? <Empty title="The start date is after the end date" /> : !ready ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading earlier records…</p> : <><h2 className="mb-1 text-base font-semibold">{report.name}</h2><ReportView report={report} /></>}
    </>
  );
}

const VIEWS = ["Overview", "Leakage", "Pending collections", "Collections", "Lost opportunities", "Recovered", "Branches", "Staff"] as const;

export function RevenueIntelligence({ title }: { title: string }) {
  const { db } = useScope();
  const [tab, setTab] = useState<(typeof VIEWS)[number]>("Overview");
  const [open, setOpen] = useState("overdue");
  const { range, picker, invalid, ready } = useDateRange("All time");
  const within = (d: string) => inRange(d, range);
  const r = revenue(db);
  const live = db.invoices.filter((i) => !i.cancelled);
  const reports = orgReports(db, within);
  const report = (rid: string, rows: ReportRow[]) => <ReportView report={{ ...reports.find((x) => x.id === rid)!, rows }} />;
  const dated = tab === "Collections" || tab === "Lost opportunities" || tab === "Recovered" || tab === "Branches" || tab === "Staff";
  const signals = leakage(db);
  const selected = signals.find((s) => s.key === open)!;
  const collections = collectionRows(db, within), lost = lostRows(db, within), recovered = recoveredRows(db, within), branches = branchRows(db, within), staff = staffRows(db, within);
  return (
    <>
      <PageHeader title={title} description="Money figures come only from invoices and payment records." actions={dated && picker} />
      <Tabs tabs={VIEWS} value={tab} onChange={setTab} />
      {dated && invalid ? <Empty title="The start date is after the end date" /> : dated && !ready ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading earlier records…</p> : <>
        {tab === "Overview" && <>
          <Stats><Stat label="Potential" value={short(r.potential)} hint="Open enquiries" /><Stat label="Quoted" value={short(r.quoted)} /><Stat label="Invoiced" value={short(r.invoiced)} /><Stat label="Collected" value={short(r.collected)} /></Stats>
          <Stats><Stat label="Outstanding" value={short(r.outstanding)} /><Stat label="Recovered" value={short(r.recovered)} hint={`${recoveries(db).length} payments after due date`} /><Stat label="Lost opportunity" value={short(r.lost)} /><Stat label="Collection rate" value={`${r.invoiced ? Math.round((r.collected / r.invoiced) * 100) : 0}%`} /></Stats>
          <Grid>
            <Money />
            <Card title="Conversion funnel"><Bars funnel data={funnel(db)} /></Card>
            <Card title="Invoiced by service"><Bars format={short} data={countBy(live, (i) => i.service, (i) => i.amount - i.discount)} /></Card>
            <Card title="Invoiced by branch"><Donut format={short} data={countBy(live, (i) => i.branch, (i) => i.amount - i.discount)} /></Card>
          </Grid>
        </>}
        {tab === "Leakage" && <>
          <p className="mb-3 text-sm text-slate-500">Places to act today. Amounts overlap between signals and are not added together.</p>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {signals.map((s) => <button key={s.key} type="button" aria-pressed={s.key === open} onClick={() => setOpen(s.key)} className={`rounded-xl border bg-white p-4 text-left ${s.key === open ? "border-brand-600 ring-1 ring-brand-600" : "border-line"}`}><span className="block text-xs text-slate-500">{s.label}</span><b className="mt-1 block text-xl tabular-nums">{s.amount ? short(s.amount) : s.items.length}</b><span className="text-xs text-slate-500">{s.items.length} item{s.items.length === 1 ? "" : "s"}</span></button>)}
          </div>
          <Card title={selected.label} action={<span className="text-xs text-slate-500">{selected.hint}</span>}><Rows empty="Nothing here. Good." items={selected.items.slice(0, 50).map((i) => ({ key: i.id, title: i.title, sub: i.sub, end: i.amount ? <b className="tabular-nums">{inr(i.amount)}</b> : <Badge>No-show</Badge> }))} />{selected.items.length > 50 && <p className="mt-2 text-xs text-slate-500">Showing the first 50 of {selected.items.length}.</p>}</Card>
        </>}
        {tab === "Pending collections" && report("outstanding", pendingRows(db))}
        {tab === "Collections" && <><Grid><Card title="By method"><Bars format={inr} data={countBy(collections, (c) => c.method as string, (c) => c.amount as number)} /></Card><Card title="By branch"><Bars format={inr} data={countBy(collections, (c) => c.branch as string, (c) => c.amount as number)} /></Card></Grid>{report("payments", collections)}</>}
        {tab === "Lost opportunities" && <><Grid><Card title="Value lost by reason"><Bars format={inr} data={countBy(lost, (c) => c.reason as string, (c) => c.value as number)} /></Card><Card title="Value lost by service"><Bars format={inr} data={countBy(lost, (c) => c.service as string, (c) => c.value as number)} /></Card></Grid>{report("lost", lost)}</>}
        {tab === "Recovered" && <>{report("recovered", recovered)}</>}
        {tab === "Branches" && <><Card className="mb-4" title="Collected by branch"><Bars format={inr} data={branches.map((b) => ({ label: b.name as string, value: b.collected as number }))} /></Card>{report("branch", branches)}</>}
        {tab === "Staff" && <><Card className="mb-4" title="Collected from each person's enquiries"><Bars format={inr} data={staff.map((s) => ({ label: s.name as string, value: s.collected as number }))} /></Card>{report("staff", staff)}</>}
      </>}
    </>
  );
}

export const FinancialReports = ({ title }: { title: string }) => <Reports title={title} only={["revenue", "payments", "outstanding", "recovered", "invoices"]} />;
export const SupportReports = ({ title }: { title: string }) => {
  const { db } = useScope();
  const { range, picker } = useDateRange("All time", false);
  const rows = db.tickets.filter((t) => inRange(t.created, range));
  const resolved = rows.filter((t) => t.status === "Resolved").length;
  const report = platformReports(db, (d) => inRange(d, range)).find((r) => r.id === "tickets")!;
  return (
    <>
      <PageHeader title={title} description="Ticket volume and resolution for a period." actions={picker} />
      <Stats><Stat label="Raised" value={rows.length} /><Stat label="Resolved" value={resolved} /><Stat label="Resolution rate" value={`${rows.length ? Math.round((resolved / rows.length) * 100) : 0}%`} /><Stat label="High priority" value={rows.filter((t) => t.priority === "High").length} /></Stats>
      <Grid><Card title="By agent"><Bars data={countBy(rows, (t) => t.assignee || "Unassigned")} /></Card><Card title="By organisation"><Bars data={countBy(rows, (t) => t.org).slice(0, 8)} /></Card></Grid>
      <ReportView report={report} />
    </>
  );
};
