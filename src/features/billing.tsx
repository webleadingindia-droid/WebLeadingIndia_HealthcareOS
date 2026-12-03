"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { LuPlus, LuPrinter } from "react-icons/lu";
import type { Invoice, Payment } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { BRANCHES, SERVICES } from "@/data/demo";
import { Badge, Button, Card, Confirm, Details, Empty, Modal, PageHeader, Stat, Stats } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Form } from "@/components/form";
import { Bars } from "@/components/charts";
import { balance, invoiceStatus, invoiceTotal, paidOn } from "@/lib/revenue";
import { addDays, date, inr, short, sum, TODAY } from "@/utils/format";

export function InvoiceForm({ onDone }: { onDone?: (id: string) => void }) {
  const { db, branch, tenant } = useScope();
  const { db: all, add, toast } = useStore();
  return (
    <Form submit="Create invoice" resetOnSubmit initial={{ date: TODAY, due: addDays(TODAY, 15), discount: 0, taxRate: 0, branch }} fields={[
      { name: "patient", label: "Patient", type: "select", options: [...new Set(db.patients.map((p) => p.name))].sort() },
      { name: "service", label: "Service", type: "select", options: SERVICES.map((s) => s[0]) },
      { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : BRANCHES },
      { name: "amount", label: "Amount (₹)", type: "number" }, { name: "discount", label: "Discount (₹)", type: "number" }, { name: "taxRate", label: "Tax rate (%)", type: "number" },
      { name: "date", label: "Invoice date", type: "date" }, { name: "due", label: "Due date", type: "date" },
    ]} check={(v): Record<string, string> => v.amount <= 0 ? { amount: "Amount must be above zero" } : v.discount > v.amount ? { discount: "Discount cannot exceed the amount" } : v.taxRate > 28 ? { taxRate: "Tax rate cannot exceed 28%" } : v.due < v.date ? { due: "Due date cannot precede the invoice date" } : {}}
      onSubmit={(v) => {
        if (tenant.includes("(new)")) return toast("This demo organisation is read-only", "error");
        const next = Math.max(100, ...all.invoices.map((i) => Number(i.id.split("-").pop()) || 0)) + 1;
        const id = `INV-2026-${next}`;
        add("invoices", { ...v, id, leadId: db.patients.find((p) => p.name === v.patient)?.leadId });
        toast(`${id} created`); onDone?.(id);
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

/** Printable invoice. "Print / Save as PDF" uses the browser's print dialog. */
export function InvoiceDocument({ id }: { id: string }) {
  const { db, tenant } = useScope();
  const { update, toast } = useStore();
  const [pay, setPay] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const inv = db.invoices.find((i) => i.id === id);
  if (!inv) return <Empty title="Invoice not found" />;
  const history = db.payments.filter((p) => p.invoiceId === id);
  const tax = invoiceTotal(inv) - (inv.amount - inv.discount);
  return (
    <>
      <div className="no-print mb-3 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => window.print()}><LuPrinter />Print / Save as PDF</Button>
        {!inv.cancelled && !history.length && <Button variant="ghost" onClick={() => setVoiding(true)}>Cancel invoice</Button>}
        {balance(inv, db.payments) > 0 && <Button onClick={() => setPay(true)}>Record payment</Button>}
      </div>
      <Card className="mx-auto max-w-3xl">
        <div className="mb-5 flex flex-wrap justify-between gap-3 border-b border-line pb-4">
          <div><p className="text-lg font-semibold text-brand-800">{tenant}</p><p className="text-xs text-slate-500">{inv.branch} branch</p></div>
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
      <Modal open={pay} title="Record payment" onClose={() => setPay(false)}><PaymentForm invoiceId={id} onDone={() => setPay(false)} /></Modal>
      <Confirm open={voiding} title="Cancel this invoice?" message="It will no longer count towards invoiced or outstanding revenue." onClose={() => setVoiding(false)} onConfirm={() => { update("invoices", id, { cancelled: true }); toast("Invoice cancelled"); }} />
    </>
  );
}

export function InvoiceTable({ rows }: { rows: Invoice[] }) {
  const { db, href, has } = useScope();
  const router = useRouter();
  const slug = has("invoices")?.[0];
  const [view, setView] = useState<string | null>(null);
  return (
    <>
      <DataTable rows={rows} exportName="invoices" onRow={(i) => (slug ? router.push(href(slug, i.id)) : setView(i.id))} columns={[
        { key: "id", label: "Invoice" }, { key: "patient", label: "Patient" }, { key: "service", label: "Service", filter: true }, { key: "branch", label: "Branch", filter: true },
        { key: "date", label: "Date", render: (i) => date(i.date) }, { key: "due", label: "Due", render: (i) => date(i.due) },
        { key: "total", label: "Total", right: true, value: invoiceTotal, render: (i) => inr(invoiceTotal(i)) },
        { key: "bal", label: "Outstanding", right: true, value: (i) => balance(i, db.payments), render: (i) => inr(balance(i, db.payments)) },
        { key: "status", label: "Status", filter: true, value: (i) => invoiceStatus(i, db.payments), render: (i) => <Badge>{invoiceStatus(i, db.payments)}</Badge> },
      ]} />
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
  return <DataTable rows={rows} exportName="payments" columns={[
    { key: "id", label: "Payment" }, { key: "date", label: "Date", render: (p) => date(p.date) }, { key: "invoiceId", label: "Invoice" },
    { key: "patient", label: "Patient", value: (p) => db.invoices.find((i) => i.id === p.invoiceId)?.patient ?? "" },
    { key: "method", label: "Method", filter: true }, { key: "reference", label: "Reference" }, { key: "kind", label: "Type", filter: true },
    { key: "amount", label: "Amount", right: true, render: (p) => inr(p.amount) },
  ]} />;
}
export function Payments({ history }: { history?: boolean }) {
  const { db } = useScope();
  const [open, setOpen] = useState(false);
  const rows = [...db.payments].sort((a, b) => b.date.localeCompare(a.date));
  const today = rows.filter((p) => p.date === TODAY && p.kind === "Payment");
  return (
    <>
      <PageHeader title={history ? "Payment history" : "Payments"} actions={!history && <Button onClick={() => setOpen(true)}><LuPlus />Record payment</Button>} />
      {!history && <Stats><Stat label="Collected today" value={short(sum(today, (p) => p.amount))} /><Stat label="This month" value={short(sum(rows.filter((p) => p.date.startsWith(TODAY.slice(0, 7))), (p) => p.amount))} /><Stat label="Payments" value={rows.length} /><Stat label="Average payment" value={short(rows.length ? Math.round(sum(rows, (p) => p.amount) / rows.length) : 0)} /></Stats>}
      <PaymentTable rows={rows} />
      <Modal open={open} title="Record payment" onClose={() => setOpen(false)}><PaymentForm onDone={() => setOpen(false)} /></Modal>
    </>
  );
}

export function Outstanding() {
  const { db } = useScope();
  const { toast } = useStore();
  const due = db.invoices.filter((i) => balance(i, db.payments) > 0);
  const age = (i: Invoice) => Math.floor((Date.parse(TODAY) - Date.parse(i.due)) / 86400000);
  const bucket = (lo: number, hi: number) => sum(due.filter((i) => age(i) >= lo && age(i) <= hi), (i) => balance(i, db.payments));
  return (
    <>
      <PageHeader title="Outstanding payments" description="Ageing is measured from each invoice's due date." actions={<Button variant="outline" onClick={() => toast("Reminder preview only: message delivery arrives with the backend")} disabled={!due.length}>Preview reminders</Button>} />
      <Card title="Ageing" className="mb-4"><Bars format={inr} data={[{ label: "Not yet due", value: bucket(-9999, 0) }, { label: "1–30 days", value: bucket(1, 30) }, { label: "31–60 days", value: bucket(31, 60) }, { label: "61–90 days", value: bucket(61, 90) }, { label: "Over 90 days", value: bucket(91, 9999) }]} /></Card>
      <InvoiceTable rows={due} />
    </>
  );
}

export function Receipts() {
  const { db, tenant } = useScope();
  const [id, setId] = useState<string | null>(null);
  const p = db.payments.find((x) => x.id === id);
  const inv = db.invoices.find((i) => i.id === p?.invoiceId);
  return (
    <>
      <PageHeader title="Receipts" description="Select a payment to view and print its receipt." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {db.payments.slice(0, 40).map((x) => <button type="button" key={x.id} onClick={() => setId(x.id)} className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-left hover:border-brand-600"><span className="text-xs text-slate-500">{x.id.replace("PAY", "RCPT")}</span><b className="block text-lg tabular-nums">{inr(x.amount)}</b><span className="text-xs">{date(x.date)} · {x.method}</span></button>)}
      </div>
      {!db.payments.length && <Empty title="No receipts yet" />}
      <Modal open={!!p} title="Receipt" onClose={() => setId(null)}>
        {p && inv && <><div className="space-y-4"><p className="text-center"><b className="block text-brand-800">{tenant}</b><span className="text-3xl font-semibold tabular-nums">{inr(p.amount)}</span></p>
          <Details items={[["Receipt", p.id.replace("PAY", "RCPT")], ["Date", date(p.date)], ["Received from", inv.patient], ["Method", p.method], ["Against invoice", inv.id], ["Reference", p.reference]]} /></div>
          <div className="no-print mt-4 flex justify-end"><Button onClick={() => window.print()}><LuPrinter />Print</Button></div></>}
      </Modal>
    </>
  );
}
