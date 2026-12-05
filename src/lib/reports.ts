// Report and revenue-analysis definitions. Pure functions over the records the viewer is allowed to see.
import type { DB, Invoice, Lead } from "@/types";
import type { ModuleKey } from "./access";
import { balance, invoiceStatus, invoiceTotal, paidOn, recoveries, signed } from "./revenue";
import { addDays, sum, TODAY } from "@/utils/format";

export interface ReportColumn { key: string; label: string; money?: boolean; date?: boolean; number?: boolean; filter?: boolean }
export type ReportRow = { id: string } & Record<string, string | number>;
export interface Report { id: string; name: string; basis: string; modules: ModuleKey[]; columns: ReportColumn[]; rows: ReportRow[]; total?: string }
type Within = (iso: string) => boolean;

const col = (key: string, label: string, extra: Partial<ReportColumn> = {}): ReportColumn => ({ key, label, ...extra });
const money = (key: string, label: string) => col(key, label, { money: true, number: true });
const count = (key: string, label: string) => col(key, label, { number: true });
const day = (key: string, label: string) => col(key, label, { date: true });
const pick = (key: string, label: string) => col(key, label, { filter: true });
const percent = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export const ageDays = (iso: string) => Math.floor((Date.parse(TODAY) - Date.parse(iso)) / 86400000);
const patientOf = (db: DB, invoiceId: string) => db.invoices.find((i) => i.id === invoiceId);

export const pendingRows = (db: DB, within: Within = () => true): ReportRow[] =>
  db.invoices.filter((i) => within(i.date) && balance(i, db.payments) > 0).map((i) => ({
    id: i.id, patient: i.patient, branch: i.branch, service: i.service, date: i.date, due: i.due, total: invoiceTotal(i), paid: paidOn(i, db.payments),
    balance: balance(i, db.payments), overdue: Math.max(0, ageDays(i.due)), status: invoiceStatus(i, db.payments),
  })).sort((a, b) => b.overdue - a.overdue);

export const collectionRows = (db: DB, within: Within = () => true): ReportRow[] =>
  db.payments.filter((p) => within(p.date)).map((p) => ({
    id: p.id, date: p.date, invoice: p.invoiceId, patient: patientOf(db, p.invoiceId)?.patient ?? "", branch: patientOf(db, p.invoiceId)?.branch ?? "",
    method: p.method, kind: p.kind, reference: p.reference, amount: signed(p),
  })).sort((a, b) => b.date.localeCompare(a.date));

export const recoveredRows = (db: DB, within: Within = () => true): ReportRow[] =>
  recoveries(db).filter((p) => within(p.date)).map((p) => ({
    id: p.id, date: p.date, due: p.invoice.due, late: Math.round((Date.parse(p.date) - Date.parse(p.invoice.due)) / 86400000), invoice: p.invoiceId,
    patient: p.invoice.patient, branch: p.invoice.branch, method: p.method, reference: p.reference, amount: p.amount,
  })).sort((a, b) => b.date.localeCompare(a.date));

const lostOn = (db: DB, l: Lead) => db.cases.find((c) => c.leadId === l.id)?.updated || l.created;
export const lostRows = (db: DB, within: Within = () => true): ReportRow[] =>
  db.leads.filter((l) => l.status === "Lost" && within(lostOn(db, l))).map((l) => ({
    id: l.id, date: lostOn(db, l), patient: l.name, service: l.service, branch: l.branch, counsellor: l.counsellor, source: l.source,
    reason: l.lostReason || "Not recorded", value: l.value,
  })).sort((a, b) => b.date.localeCompare(a.date));

export function staffRows(db: DB, within: Within = () => true): ReportRow[] {
  const names = [...new Set([...db.leads.map((l) => l.counsellor), ...db.followups.map((f) => f.staff)])].filter(Boolean);
  return names.map((name) => {
    const leads = db.leads.filter((l) => l.counsellor === name && within(l.created));
    const won = leads.filter((l) => l.status === "Converted");
    const follow = db.followups.filter((f) => f.staff === name && within(f.date));
    const ids = new Set(db.leads.filter((l) => l.counsellor === name).map((l) => l.id));
    const invoices = new Set(db.invoices.filter((i) => i.leadId && ids.has(i.leadId)).map((i) => i.id));
    return {
      id: name, name, leads: leads.length, won: won.length, rate: percent(won.length, leads.length), done: follow.filter((f) => f.status === "Done").length,
      overdue: follow.filter((f) => f.status === "Open" && f.date < TODAY).length, value: sum(won, (l) => l.value),
      collected: sum(db.payments.filter((p) => invoices.has(p.invoiceId) && within(p.date)), signed),
    };
  }).sort((a, b) => b.collected - a.collected);
}

export function branchRows(db: DB, within: Within = () => true): ReportRow[] {
  const names = [...new Set([...db.branches.map((b) => b.name), ...db.leads.map((l) => l.branch), ...db.invoices.map((i) => i.branch)])];
  return names.map((name) => {
    const leads = db.leads.filter((l) => l.branch === name && within(l.created));
    const all = db.invoices.filter((i) => i.branch === name && !i.cancelled);
    const invoices = all.filter((i) => within(i.date));
    const ids = new Set(all.map((i) => i.id));
    const won = leads.filter((l) => l.status === "Converted").length;
    return {
      id: name, name, leads: leads.length, won, rate: percent(won, leads.length), appointments: db.appointments.filter((a) => a.branch === name && within(a.date)).length,
      invoiced: sum(invoices, invoiceTotal), collected: sum(db.payments.filter((p) => ids.has(p.invoiceId) && within(p.date)), signed),
      outstanding: sum(invoices, (i) => Math.max(0, balance(i, db.payments))),
    };
  }).filter((r) => r.leads || r.invoiced || r.collected || r.appointments);
}

/** Places where money may be slipping. These are signals to act on, not recorded revenue. */
export function leakage(db: DB) {
  const open = (l?: Lead) => !!l && l.status !== "Lost" && l.status !== "Converted";
  const stale = addDays(TODAY, -14);
  const late = pendingRows(db).filter((r) => (r.due as string) < TODAY);
  const missedLeads = [...new Set(db.followups.filter((f) => f.status === "Open" && f.date < TODAY).map((f) => f.leadId))].map((id) => db.leads.find((l) => l.id === id)).filter(open) as Lead[];
  const stuck = db.cases.filter((c) => ["Proposed", "Pending Decision"].includes(c.stage) && c.updated < stale);
  const billed = new Set(db.invoices.filter((i) => !i.cancelled && i.leadId).map((i) => i.leadId));
  const unbilled = db.cases.filter((c) => ["Started", "Completed"].includes(c.stage) && !billed.has(c.leadId));
  const noShow = db.appointments.filter((a) => a.status === "No-show" && a.date >= addDays(TODAY, -30)
    && !db.appointments.some((b) => b.patient === a.patient && b.date > a.date && b.status !== "Cancelled"));
  return [
    { key: "overdue", label: "Overdue invoice balances", hint: "Billed and past the due date", amount: sum(late, (r) => r.balance as number),
      items: late.map((r) => ({ id: r.id as string, title: `${r.patient} · ${r.id}`, sub: `${r.overdue} days overdue · ${r.branch}`, amount: r.balance as number })) },
    { key: "unbilled", label: "Services started but not invoiced", hint: "Started or completed with no invoice", amount: sum(unbilled, (c) => c.quoted || c.estimated),
      items: unbilled.map((c) => ({ id: c.id, title: c.patient, sub: `${c.service} · ${c.stage} · ${c.branch}`, amount: c.quoted || c.estimated })) },
    { key: "followup", label: "Open enquiries with a missed follow-up", hint: "Estimated package value, not billed money", amount: sum(missedLeads, (l) => l.value),
      items: missedLeads.map((l) => ({ id: l.id, title: l.name, sub: `${l.service} · ${l.counsellor || "Unassigned"}`, amount: l.value })) },
    { key: "stuck", label: "Quotes waiting more than 14 days", hint: "Quoted value, not billed money", amount: sum(stuck, (c) => c.quoted || c.estimated),
      items: stuck.map((c) => ({ id: c.id, title: c.patient, sub: `${c.service} · ${c.stage} since ${c.updated}`, amount: c.quoted || c.estimated })) },
    { key: "noshow", label: "No-shows not rebooked (30 days)", hint: "No amount is attached to a visit", amount: 0,
      items: noShow.map((a) => ({ id: a.id, title: a.patient, sub: `${a.date} ${a.time} · ${a.doctor}`, amount: 0 })) },
  ];
}

export function orgReports(db: DB, within: Within): Report[] {
  const leads = db.leads.filter((l) => within(l.created));
  const appts = db.appointments.filter((a) => within(a.date));
  const follow = db.followups.filter((f) => within(f.date));
  const invoices = db.invoices.filter((i) => within(i.date));
  const months = [...new Set([...db.invoices.map((i) => i.date), ...db.payments.map((p) => p.date)].filter(within).map((d) => d.slice(0, 7)))].sort().reverse();
  return [
    { id: "leads", name: "Enquiries", basis: "Enquiry date", modules: ["leads"],
      columns: [day("created", "Date"), col("id", "Enquiry"), col("name", "Name"), col("phone", "Phone"), pick("source", "Source"), pick("service", "Service"), pick("branch", "Branch"), pick("counsellor", "Counsellor"), pick("status", "Status"), money("value", "Package value")],
      rows: leads.map((l) => ({ id: l.id, created: l.created, name: l.name, phone: l.phone, source: l.source, service: l.service, branch: l.branch, counsellor: l.counsellor, status: l.status, value: l.value })) },
    { id: "appointments", name: "Appointments", basis: "Visit date", modules: ["appointments"],
      columns: [day("date", "Date"), col("time", "Time"), col("patient", "Patient"), pick("doctor", "Doctor"), pick("department", "Department"), pick("branch", "Branch"), pick("type", "Type"), pick("status", "Status")],
      rows: appts.map((a) => ({ id: a.id, date: a.date, time: a.time, patient: a.patient, doctor: a.doctor, department: a.department, branch: a.branch, type: a.type, status: a.status })) },
    { id: "followups", name: "Follow-ups", basis: "Due date", modules: ["followups"],
      columns: [day("date", "Due"), col("patient", "Patient"), pick("staff", "Staff"), pick("branch", "Branch"), pick("channel", "Channel"), pick("state", "State"), col("outcome", "Outcome")],
      rows: follow.map((f) => ({ id: f.id, date: f.date, patient: f.patient, staff: f.staff, branch: f.branch, channel: f.channel, state: f.status === "Done" ? "Done" : f.date < TODAY ? "Overdue" : "Open", outcome: f.outcome })) },
    { id: "conversion", name: "Conversion by source and service", basis: "Enquiry date", modules: ["leads"],
      columns: [pick("group", "Grouped by"), col("name", "Name"), count("leads", "Enquiries"), count("won", "Converted"), count("lost", "Lost"), count("rate", "Conversion %"), money("value", "Converted value")],
      rows: (["source", "service"] as const).flatMap((key) => [...new Set(leads.map((l) => l[key]))].map((name) => {
        const set = leads.filter((l) => l[key] === name), won = set.filter((l) => l.status === "Converted");
        return { id: `${key}:${name}`, group: key === "source" ? "Source" : "Service", name, leads: set.length, won: won.length, lost: set.filter((l) => l.status === "Lost").length, rate: percent(won.length, set.length), value: sum(won, (l) => l.value) };
      })) },
    { id: "lost", name: "Lost opportunities", basis: "Date marked lost", modules: ["leads"], total: "value",
      columns: [day("date", "Date"), col("patient", "Name"), pick("service", "Service"), pick("branch", "Branch"), pick("counsellor", "Counsellor"), pick("source", "Source"), pick("reason", "Reason"), money("value", "Package value")],
      rows: lostRows(db, within) },
    { id: "revenue", name: "Revenue by month", basis: "Invoice date and payment date", modules: ["invoices"],
      columns: [col("month", "Month"), money("invoiced", "Invoiced"), money("collected", "Collected, net of refunds"), money("refunded", "Refunded")],
      rows: months.map((m) => {
        const pay = db.payments.filter((p) => p.date.startsWith(m) && within(p.date));
        return { id: m, month: m, invoiced: sum(invoices.filter((i) => !i.cancelled && i.date.startsWith(m)), invoiceTotal), collected: sum(pay, signed), refunded: sum(pay.filter((p) => p.kind === "Refund"), (p) => p.amount) };
      }) },
    { id: "invoices", name: "Invoices", basis: "Invoice date", modules: ["invoices"],
      columns: [day("date", "Date"), col("id", "Invoice"), col("patient", "Patient"), pick("service", "Service"), pick("branch", "Branch"), day("due", "Due"), money("total", "Total"), money("balance", "Outstanding"), pick("status", "Status")],
      rows: invoices.map((i: Invoice) => ({ id: i.id, date: i.date, patient: i.patient, service: i.service, branch: i.branch, due: i.due, total: i.cancelled ? 0 : invoiceTotal(i), balance: balance(i, db.payments), status: invoiceStatus(i, db.payments) })) },
    { id: "payments", name: "Payments and refunds", basis: "Payment date", modules: ["invoices"], total: "amount",
      columns: [day("date", "Date"), col("id", "Payment"), col("invoice", "Invoice"), col("patient", "Patient"), pick("branch", "Branch"), pick("method", "Method"), pick("kind", "Type"), col("reference", "Reference"), money("amount", "Amount")],
      rows: collectionRows(db, within) },
    { id: "outstanding", name: "Outstanding", basis: "Invoice date, balance as of today", modules: ["invoices"], total: "balance",
      columns: [col("id", "Invoice"), col("patient", "Patient"), pick("branch", "Branch"), day("date", "Invoice date"), day("due", "Due"), count("overdue", "Days overdue"), money("total", "Total"), money("paid", "Paid"), money("balance", "Outstanding")],
      rows: pendingRows(db, within) },
    { id: "recovered", name: "Recovered revenue", basis: "Receipts after the due date, net of refunds", modules: ["invoices"], total: "amount",
      columns: [day("date", "Received"), col("id", "Payment"), col("invoice", "Invoice"), col("patient", "Patient"), pick("branch", "Branch"), day("due", "Was due"), count("late", "Days late"), pick("method", "Method"), money("amount", "Amount")],
      rows: recoveredRows(db, within) },
    { id: "staff", name: "Staff performance", basis: "Enquiry, follow-up and payment dates", modules: ["leads"],
      columns: [col("name", "Staff"), count("leads", "Enquiries"), count("won", "Converted"), count("rate", "Conversion %"), count("done", "Follow-ups done"), count("overdue", "Overdue"), money("value", "Converted value"), money("collected", "Collected from their enquiries")],
      rows: staffRows(db, within) },
    { id: "branch", name: "Branch performance", basis: "Enquiry, visit, invoice and payment dates", modules: ["leads"],
      columns: [col("name", "Branch"), count("leads", "Enquiries"), count("won", "Converted"), count("rate", "Conversion %"), count("appointments", "Appointments"), money("invoiced", "Invoiced"), money("collected", "Collected"), money("outstanding", "Outstanding")],
      rows: branchRows(db, within) },
  ];
}

export function platformReports(db: DB, within: Within): Report[] {
  return [
    { id: "orgs", name: "Organisations", basis: "Joining date", modules: [],
      columns: [col("name", "Organisation"), pick("type", "Type"), col("city", "City"), pick("plan", "Plan"), pick("status", "Status"), day("joined", "Joined"), count("users", "Users"), money("mrr", "Monthly")],
      rows: db.orgs.filter((o) => within(o.joined)).map((o) => ({ id: o.id, name: o.name, type: o.type, city: o.city, plan: o.plan, status: o.status, joined: o.joined, users: o.users, mrr: o.mrr })) },
    { id: "subscriptions", name: "Subscription payments", basis: "Charge date", modules: [], total: "amount",
      columns: [day("date", "Date"), col("org", "Organisation"), pick("plan", "Plan"), day("due", "Due"), pick("status", "Status"), pick("method", "Method"), money("amount", "Amount")],
      rows: db.subPayments.filter((p) => within(p.date)).map((p) => ({ id: p.id, date: p.date, org: p.org, plan: p.plan, due: p.due, status: p.status, method: p.method, amount: p.amount })) },
    { id: "tickets", name: "Support tickets", basis: "Created date", modules: [],
      columns: [day("created", "Created"), col("subject", "Subject"), pick("org", "Organisation"), pick("category", "Category"), pick("priority", "Priority"), pick("status", "Status"), pick("assignee", "Assignee"), col("resolution", "Resolution")],
      rows: db.tickets.filter((t) => within(t.created)).map((t) => ({ id: t.id, created: t.created, subject: t.subject, org: t.org, category: t.category, priority: t.priority, status: t.status, assignee: t.assignee, resolution: t.resolution })) },
  ];
}
