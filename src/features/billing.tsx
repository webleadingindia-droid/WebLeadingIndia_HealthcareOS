"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { LuDownload, LuPlus, LuPrinter } from "react-icons/lu";
import { downloadPdf } from "@/lib/pdf";
import { ContactButtons, paymentMessage } from "./reminders";
import { Rows } from "./shared";
import type { Invoice, Payment } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { useLookups } from "@/lib/lookups";
import { LIVE } from "@/lib/config";
import { get } from "@/lib/http";
import { useEnsure, useNameSearch, usePagedList } from "@/lib/paged";
import { Badge, Button, Card, Confirm, Details, Empty, Modal, PageHeader, Stat, Stats } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Form } from "@/components/form";
import { Bars } from "@/components/charts";
import { balance, invoiceStatus, invoiceTotal, paidOn, signed } from "@/lib/revenue";
import { addDays, date, inr, short, sum, TODAY } from "@/utils/format";

export function InvoiceForm({ onDone }: { onDone?: (id: string) => void }) {
  const { branches, services } = useLookups();
  const { db, branch, tenant, orgId } = useScope();
  const { db: all, add, toast } = useStore();
  const find = useNameSearch();
  return (
    <Form submit="Create invoice" resetOnSubmit initial={{ date: TODAY, due: addDays(TODAY, 15), discount: 0, taxRate: 0, branch }} fields={[
      LIVE ? { name: "patient", label: "Patient", type: "suggest", search: find } : { name: "patient", label: "Patient", type: "select", options: [...new Set(db.patients.map((p) => p.name))].sort() },
      { name: "service", label: "Service", type: "select", options: services },
      { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches },
      { name: "amount", label: "Amount (₹)", type: "number" }, { name: "discount", label: "Discount (₹)", type: "number" }, { name: "taxRate", label: "Tax rate (%)", type: "number" },
      { name: "date", label: "Invoice date", type: "date" }, { name: "due", label: "Due date", type: "date" },
    ]} check={(v): Record<string, string> => v.amount <= 0 ? { amount: "Amount must be above zero" } : v.discount > v.amount ? { discount: "Discount cannot exceed the amount" } : v.taxRate > 28 ? { taxRate: "Tax rate cannot exceed 28%" } : v.due < v.date ? { due: "Due date cannot precede the invoice date" } : {}}
      onSubmit={async (v) => {
        if (tenant.includes("(new)")) return toast("This demo organisation is read-only", "error");
        const next = Math.max(100, ...all.invoices.map((i) => Number(i.id.split("-").pop()) || 0)) + 1;
        const id = `INV-2026-${next}`;
        const saved = await add("invoices", { ...v, id, leadId: db.patients.find((p) => p.name === v.patient)?.leadId ?? (LIVE ? (await get(`/api/list?${new URLSearchParams({ c: "patients", org: orgId, "w.name": v.patient, size: "1" })}`)).rows[0]?.leadId || undefined : undefined) });
        if (!saved) return;
        toast(`${saved} created`); onDone?.(saved);
      }} />
  );
}

export function PaymentForm({ invoiceId, onDone }: { invoiceId?: string; onDone?: () => void }) {
  const { db } = useScope();
  const { add, toast } = useStore();
  const open = db.invoices.filter((i) => balance(i, db.payments) > 0);
  const label = (i: Invoice) => `${i.id} · ${i.patient} · due ${inr(balance(i, db.payments))}`;
  const preset = open.find((i) => i.id === invoiceId);
  if (!open.length) return <Empty title="Nothing to collect" hint="Every invoice is settled." />;
  return (
    <Form resetOnSubmit submit="Record payment" onCancel={onDone} initial={{ invoice: preset ? label(preset) : "", date: TODAY }} fields={[
      { name: "invoice", label: "Invoice", type: "select", options: open.map(label), full: true },
      { name: "amount", label: "Amount received (₹)", type: "number" }, { name: "method", label: "Method", type: "select", options: ["UPI", "Card", "Cash", "Bank Transfer", "Cheque"] },
      { name: "date", label: "Payment date", type: "date" }, { name: "reference", label: "Reference", optional: true },
    ]} check={(v): Record<string, string> => {
      const inv = open.find((i) => label(i) === v.invoice)!;
      return v.amount <= 0 ? { amount: "Amount must be above zero" } : v.amount > balance(inv, db.payments) ? { amount: `Only ${inr(balance(inv, db.payments))} is outstanding` } : v.date > TODAY ? { date: "Payment date cannot be in the future" } : v.date < inv.date ? { date: "Payment cannot precede the invoice" } : {};
    }} onSubmit={(v) => {
      const inv = open.find((i) => label(i) === v.invoice)!;
      add("payments", { id: newId("PAY"), invoiceId: inv.id, date: v.date, amount: v.amount, method: v.method, reference: v.reference, kind: "Payment" });
      toast(`Payment recorded against ${inv.id}`); onDone?.();
    }} />
  );
}

/** Money returned against an invoice. A new ledger entry; the original payment stays. */
export function RefundForm({ invoiceId, onDone }: { invoiceId: string; onDone: () => void }) {
  const { db } = useScope();
  const { add, toast } = useStore();
  const inv = db.invoices.find((i) => i.id === invoiceId)!;
  const paid = paidOn(inv, db.payments);
  return (
    <Form submit="Record refund" onCancel={onDone} initial={{ date: TODAY }} fields={[
      { name: "amount", label: "Refund amount (₹)", type: "number" }, { name: "method", label: "Method", type: "select", options: ["UPI", "Card", "Cash", "Bank Transfer", "Cheque"] },
      { name: "date", label: "Refund date", type: "date" }, { name: "reference", label: "Reason / reference" },
    ]} check={(v): Record<string, string> => v.amount <= 0 ? { amount: "Amount must be above zero" } : v.amount > paid ? { amount: `Only ${inr(paid)} has been received` } : v.date > TODAY ? { date: "Refund date cannot be in the future" } : v.date < inv.date ? { date: "Refund cannot precede the invoice" } : {}}
      onSubmit={(v) => { add("payments", { id: newId("PAY"), invoiceId, ...v, kind: "Refund" }); toast(`Refund recorded against ${invoiceId}`); onDone(); }} />
  );
}

/** Printable invoice with a PDF download. */
export function InvoiceDocument({ id }: { id: string }) {
  const { full: db, tenant } = useScope();
  const loaded = useEnsure("invoices", { id });
  const me = db.orgs.find((o) => o.name === tenant);
  const { update, toast } = useStore();
  const [pay, setPay] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const inv = db.invoices.find((i) => i.id === id);
  if (!loaded && !inv) return <p role="status" className="py-8 text-center text-sm text-slate-500">Loading…</p>;
  if (!inv) return <Empty title="Invoice not found" />;
  const history = db.payments.filter((p) => p.invoiceId === id);
  const tax = invoiceTotal(inv) - (inv.amount - inv.discount);
  const pdf = () => downloadPdf(inv.id, [
    { text: tenant, bold: true, size: 16 }, ...(me?.address ? [{ text: me.address }] : []), ...(me?.phone ? [{ text: `Phone: ${me.phone}` }] : []), { text: `${inv.branch} branch` },
    { text: `Invoice ${inv.id}`, bold: true, size: 13, gap: 20, right: invoiceStatus(inv, db.payments) },
    { text: `Billed to: ${inv.patient}` }, { text: `Service: ${inv.service}` }, { text: `Invoice date: ${date(inv.date)}` }, { text: `Due date: ${date(inv.due)}` },
    { text: "Amount", right: inr(inv.amount), rule: true, gap: 20 }, { text: "Discount", right: inr(inv.discount) }, { text: `Tax (${inv.taxRate}%)`, right: inr(tax) },
    { text: "Total", right: inr(invoiceTotal(inv)), bold: true, rule: true }, { text: "Paid, net of refunds", right: inr(paidOn(inv, db.payments)) }, { text: "Outstanding", right: inr(balance(inv, db.payments)), bold: true },
    { text: "Payment history", bold: true, gap: 22 },
    ...(history.length ? history.map((p) => ({ text: `${date(p.date)}  ${p.kind}  ${p.method}  ${p.id}`, right: inr(signed(p)), rule: true })) : [{ text: "No payments recorded." }]),
  ]);
  return (
    <>
      <div className="no-print mb-3 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={pdf}><LuDownload />Download PDF</Button>
        <Button variant="outline" onClick={() => window.print()}><LuPrinter />Print</Button>
        {paidOn(inv, db.payments) > 0 && <Button variant="ghost" onClick={() => setRefunding(true)}>Record refund</Button>}
        {!inv.cancelled && !history.length && <Button variant="ghost" onClick={() => setVoiding(true)}>Cancel invoice</Button>}
        {balance(inv, db.payments) > 0 && <Button onClick={() => setPay(true)}>Record payment</Button>}
      </div>
      <Card className="mx-auto max-w-3xl">
        <div className="mb-5 flex flex-wrap justify-between gap-3 border-b border-line pb-4">
          <div>{me?.logo && <img src={me.logo} alt="" className="mb-2 max-h-14 max-w-48 object-contain" />}<p className="text-lg font-semibold text-brand-800">{tenant}</p>{(me?.address || me?.phone) && <p className="text-xs text-slate-500">{[me.address, me.phone].filter(Boolean).join(" · ")}</p>}<p className="text-xs text-slate-500">{inv.branch} branch</p></div>
          <div className="text-right"><p className="font-semibold">{inv.id}</p><Badge>{invoiceStatus(inv, db.payments)}</Badge></div>
        </div>
        <Details items={[["Billed to", inv.patient], ["Invoice date", date(inv.date)], ["Service", inv.service], ["Due date", date(inv.due)]]} />
        <dl className="ml-auto mt-6 max-w-xs space-y-1.5 text-sm">
          {([["Amount", inv.amount], ["Discount", -inv.discount], [`Tax (${inv.taxRate}%)`, tax], ["Total", invoiceTotal(inv)], ["Paid", paidOn(inv, db.payments)], ["Outstanding", balance(inv, db.payments)]] as const).map(([k, v]) => (
            <div key={k} className={`flex justify-between ${k === "Total" || k === "Outstanding" ? "border-t border-line pt-1.5 font-semibold" : ""}`}><dt>{k}</dt><dd className="tabular-nums">{inr(v)}</dd></div>
          ))}
        </dl>
        <h3 className="mb-2 mt-6 text-sm font-semibold">Payment history</h3>
        {history.length ? history.map((p) => <p key={p.id} className="flex justify-between border-t border-line py-2 text-sm"><span>{date(p.date)} · {p.method} · {p.id}</span><span className="tabular-nums">{p.kind === "Refund" ? "−" : ""}{inr(p.amount)}</span></p>) : <p className="text-sm text-slate-500">No payments recorded.</p>}
      </Card>
      <Modal open={refunding} title="Record refund" onClose={() => setRefunding(false)}>{refunding && <RefundForm invoiceId={id} onDone={() => setRefunding(false)} />}</Modal>
      <Modal open={pay} title="Record payment" onClose={() => setPay(false)}><PaymentForm invoiceId={id} onDone={() => setPay(false)} /></Modal>
      <Confirm open={voiding} title="Cancel this invoice?" message="It will no longer count towards invoiced or outstanding revenue." onClose={() => setVoiding(false)} onConfirm={() => { update("invoices", id, { cancelled: true }); toast("Invoice cancelled"); }} />
    </>
  );
}

type Calc = { total: number; paid: number; balance: number; status: string };
const calcOf = (i: Invoice, pays: Payment[]): Calc => (i as Invoice & { calc?: Calc }).calc ?? { total: invoiceTotal(i), paid: paidOn(i, pays), balance: balance(i, pays), status: invoiceStatus(i, pays) };
const INVOICE_STATUSES = ["Unpaid", "Partial", "Paid", "Overdue", "Cancelled"];

/** In a live organisation the table asks the server for one page at a time; `fixed` narrows it (for example { open: "1" }). */
export function InvoiceTable({ rows, fixed }: { rows: Invoice[]; fixed?: Record<string, string> }) {
  const { db, href, has } = useScope();
  const router = useRouter();
  const slug = has("invoices")?.[0];
  const [view, setView] = useState<string | null>(null);
  const c = (i: Invoice) => calcOf(i, db.payments);
  const columns = [
    { key: "id", label: "Invoice" }, { key: "patient", label: "Patient" },
    { key: "service", label: "Service", filter: true }, { key: "branch", label: "Branch", filter: true },
    { key: "date", label: "Date", render: (i: Invoice) => date(i.date) }, { key: "due", label: "Due", render: (i: Invoice) => date(i.due) },
    { key: "total", label: "Total", right: true, value: (i: Invoice) => c(i).total, render: (i: Invoice) => inr(c(i).total) },
    { key: "bal", label: "Outstanding", right: true, value: (i: Invoice) => c(i).balance, render: (i: Invoice) => inr(c(i).balance) },
    { key: "status", label: "Status", filter: true, options: INVOICE_STATUSES, value: (i: Invoice) => c(i).status, render: (i: Invoice) => <Badge>{c(i).status}</Badge> },
  ];
  const paged = usePagedList<Invoice>("invoices", { fixed, columns, exportName: "invoices", skip: !LIVE });
  return (
    <>
      <DataTable rows={LIVE ? paged.rows : rows} server={LIVE ? paged.server : undefined} exportName="invoices" onRow={(i) => (slug ? router.push(href(slug, i.id)) : setView(i.id))} columns={columns} />
      <Modal drawer open={!!view} title="Invoice" onClose={() => setView(null)}>{view && <InvoiceDocument id={view} />}</Modal>
    </>
  );
}

export function Invoices({ id }: { id?: string }) {
  const { db, href, has } = useScope();
  const [creating, setCreating] = useState(false);
  const slug = has("invoices")?.[0] ?? "invoices";
  if (id) return <><PageHeader title={`Invoice ${id}`} actions={<Link href={href(slug)} className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3 text-sm">All invoices</Link>} /><InvoiceDocument id={id} /></>;
  return (
    <>
      <PageHeader title="Invoices" actions={<Button onClick={() => setCreating(true)}><LuPlus />Create invoice</Button>} />
      <InvoiceTable rows={db.invoices} />
      <Modal drawer open={creating} title="Create invoice" onClose={() => setCreating(false)}><InvoiceForm onDone={() => setCreating(false)} /></Modal>
    </>
  );
}
export function CreateInvoice() {
  const { href } = useScope();
  const router = useRouter();
  return <><PageHeader title="Create invoice" description="Invoice numbers are assigned automatically." /><Card className="max-w-3xl"><InvoiceForm onDone={(id) => router.push(href("invoices", id))} /></Card></>;
}
export const RecordPayment = () => <><PageHeader title="Record payment" description="Partial payments are supported." /><Card className="max-w-3xl"><PaymentForm /></Card></>;

export function PaymentTable({ rows }: { rows: Payment[] }) {
  const { db } = useScope();
  const patientOf = (p: Payment) => (p as Payment & { patient?: string }).patient ?? db.invoices.find((i) => i.id === p.invoiceId)?.patient ?? "";
  const columns = [
    { key: "id", label: "Payment" }, { key: "date", label: "Date", render: (p: Payment) => date(p.date) }, { key: "invoiceId", label: "Invoice" },
    { key: "patient", label: "Patient", value: patientOf },
    { key: "method", label: "Method", filter: true, options: ["UPI", "Card", "Cash", "Bank Transfer", "Cheque"] }, { key: "reference", label: "Reference" },
    { key: "kind", label: "Type", filter: true, options: ["Payment", "Refund"] },
    { key: "amount", label: "Amount", right: true, value: signed, render: (p: Payment) => inr(signed(p)) },
  ];
  const paged = usePagedList<Payment>("payments", { columns, exportName: "payments", skip: !LIVE });
  return <DataTable rows={LIVE ? paged.rows : rows} server={LIVE ? paged.server : undefined} exportName="payments" columns={columns} />;
}
export function Payments({ history }: { history?: boolean }) {
  const { db } = useScope();
  const [open, setOpen] = useState(false);
  const rows = [...db.payments].sort((a, b) => b.date.localeCompare(a.date));
  const today = rows.filter((p) => p.date === TODAY);
  const received = rows.filter((p) => p.kind === "Payment");
  return (
    <>
      <PageHeader title={history ? "Payment history" : "Payments"} actions={!history && <Button onClick={() => setOpen(true)}><LuPlus />Record payment</Button>} />
      {!history && <Stats><Stat label="Collected today" value={short(sum(today, signed))} /><Stat label="This month" value={short(sum(rows.filter((p) => p.date.startsWith(TODAY.slice(0, 7))), signed))} /><Stat label={LIVE ? "Payments (last 6 months)" : "Payments"} value={received.length} /><Stat label="Average payment" value={short(received.length ? Math.round(sum(received, (p) => p.amount) / received.length) : 0)} /></Stats>}
      <PaymentTable rows={rows} />
      <Modal open={open} title="Record payment" onClose={() => setOpen(false)}><PaymentForm onDone={() => setOpen(false)} /></Modal>
    </>
  );
}

export function Outstanding() {
  const { db, tenant } = useScope();
  const due = db.invoices.filter((i) => balance(i, db.payments) > 0);
  const age = (i: Invoice) => Math.floor((Date.parse(TODAY) - Date.parse(i.due)) / 86400000);
  const bucket = (lo: number, hi: number) => sum(due.filter((i) => age(i) >= lo && age(i) <= hi), (i) => balance(i, db.payments));
  return (
    <>
      <PageHeader title="Outstanding payments" description="Ageing is measured from each invoice's due date." />
      <Card title="Ageing" className="mb-4"><Bars format={inr} data={[{ label: "Not yet due", value: bucket(-9999, 0) }, { label: "1–30 days", value: bucket(1, 30) }, { label: "31–60 days", value: bucket(31, 60) }, { label: "61–90 days", value: bucket(61, 90) }, { label: "Over 90 days", value: bucket(91, 9999) }]} /></Card>
      <InvoiceTable rows={due} fixed={{ open: "1" }} />
      <Card className="mt-4" title="Remind overdue patients" action={<span className="text-xs text-slate-500">Opens your own app; nothing is sent automatically</span>}>
        <Rows empty="No overdue invoices" items={due.filter((i) => i.due < TODAY).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 20).map((i) => ({ key: i.id, title: i.patient, sub: `${i.id} · ${inr(balance(i, db.payments))} · due ${date(i.due)}`, end: <ContactButtons name={i.patient} message={paymentMessage(tenant, i.id, balance(i, db.payments), i.due)} /> }))} />
      </Card>
    </>
  );
}

export function Receipts() {
  const { db, tenant } = useScope();
  const me = db.orgs.find((o) => o.name === tenant);
  const [id, setId] = useState<string | null>(null);
  const p = db.payments.find((x) => x.id === id);
  const inv = db.invoices.find((i) => i.id === p?.invoiceId);
  return (
    <>
      <PageHeader title="Receipts" description="Select a payment to view and print its receipt." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {db.payments.slice(0, 40).map((x) => <button type="button" key={x.id} onClick={() => setId(x.id)} className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-left hover:border-brand-600"><span className="text-xs text-slate-500">{x.id.replace("PAY", "RCPT")}{x.kind === "Refund" && " · Refund"}</span><b className="block text-lg tabular-nums">{inr(x.amount)}</b><span className="text-xs">{date(x.date)} · {x.method}</span></button>)}
      </div>
      {!db.payments.length && <Empty title="No receipts yet" />}
      <Modal open={!!p} title={p?.kind === "Refund" ? "Refund voucher" : "Receipt"} onClose={() => setId(null)}>
        {p && inv && <><div className="space-y-4"><p className="text-center">{me?.logo && <img src={me.logo} alt="" className="mx-auto mb-2 max-h-12 object-contain" />}<b className="block text-brand-800">{tenant}</b><span className="text-3xl font-semibold tabular-nums">{inr(p.amount)}</span></p>
          <Details items={[["Receipt", p.id.replace("PAY", "RCPT")], ["Date", date(p.date)], [p.kind === "Refund" ? "Refunded to" : "Received from", inv.patient], ["Method", p.method], ["Against invoice", inv.id], ["Reference", p.reference]]} /></div>
          <div className="no-print mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => window.print()}><LuPrinter />Print</Button><Button onClick={() => downloadPdf(p.id.replace("PAY", "RCPT"), [
            { text: tenant, bold: true, size: 16 }, ...(me?.address ? [{ text: me.address }] : []), { text: p.kind === "Refund" ? "Refund voucher" : "Payment receipt", bold: true, size: 13, gap: 18 },
            { text: "Number", right: p.id.replace("PAY", "RCPT"), rule: true, gap: 18 }, { text: "Date", right: date(p.date) }, { text: p.kind === "Refund" ? "Refunded to" : "Received from", right: inv.patient },
            { text: "Method", right: p.method }, { text: "Against invoice", right: inv.id }, { text: "Reference", right: p.reference || "-" }, { text: "Amount", right: inr(p.amount), bold: true, size: 13, rule: true, gap: 16 },
          ])}><LuDownload />Download PDF</Button></div></>}
      </Modal>
    </>
  );
}
