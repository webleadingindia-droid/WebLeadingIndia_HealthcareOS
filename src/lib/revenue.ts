// Revenue definitions. Money figures come only from invoices and payment records, never from a status change.
import type { DB, Invoice, Payment } from "@/types";
import { months, sum, TODAY } from "@/utils/format";

export const invoiceTotal = (i: Invoice) => Math.round((i.amount - i.discount) * (1 + i.taxRate / 100));
export const paidOn = (i: Invoice, payments: Payment[]) => sum(payments.filter((p) => p.invoiceId === i.id), (p) => (p.kind === "Refund" ? -p.amount : p.amount));
export const balance = (i: Invoice, payments: Payment[]) => (i.cancelled ? 0 : invoiceTotal(i) - paidOn(i, payments));
export function invoiceStatus(i: Invoice, payments: Payment[]) {
  if (i.cancelled) return "Cancelled";
  const due = balance(i, payments);
  if (due <= 0) return "Paid";
  if (i.due < TODAY) return "Overdue";
  return paidOn(i, payments) > 0 ? "Partial" : "Unpaid";
}
export const signed = (p: Payment) => (p.kind === "Refund" ? -p.amount : p.amount);
/** Recovered revenue = money received after an invoice's due date and not refunded. Each item is an auditable payment record. */
export function recoveries(db: Pick<DB, "invoices" | "payments">) {
  return db.invoices.flatMap((invoice) => {
    const own = db.payments.filter((p) => p.invoiceId === invoice.id);
    let refunded = sum(own.filter((p) => p.kind === "Refund"), (p) => p.amount);
    // A refund is taken from the latest late receipts first.
    return own.filter((p) => p.kind === "Payment" && p.date > invoice.due).sort((a, b) => b.date.localeCompare(a.date)).flatMap((p) => {
      const cut = Math.min(refunded, p.amount);
      refunded -= cut;
      return p.amount > cut ? [{ ...p, amount: p.amount - cut, invoice }] : [];
    });
  });
}
export function revenue(db: DB) {
  const live = db.invoices.filter((i) => !i.cancelled);
  const ids = new Set(live.map((i) => i.id));
  const collected = sum(db.payments.filter((p) => ids.has(p.invoiceId)), (p) => (p.kind === "Refund" ? -p.amount : p.amount));
  const invoiced = sum(live, invoiceTotal);
  return {
    potential: sum(db.leads.filter((l) => l.status !== "Lost" && l.status !== "Converted"), (l) => l.value),
    quoted: sum(db.cases.filter((c) => c.stage !== "Lost"), (c) => c.quoted),
    invoiced, collected,
    outstanding: sum(live, (i) => Math.max(0, balance(i, db.payments))),
    lost: sum(db.leads.filter((l) => l.status === "Lost"), (l) => l.value),
    recovered: sum(recoveries(db), (p) => p.amount),
  };
}
export const monthly = (db: Pick<DB, "invoices" | "payments">) =>
  months(6).map((m) => ({
    month: m,
    invoiced: sum(db.invoices.filter((i) => !i.cancelled && i.date.startsWith(m)), invoiceTotal),
    collected: sum(db.payments.filter((p) => p.date.startsWith(m)), (p) => (p.kind === "Refund" ? -p.amount : p.amount)),
  }));
export function funnel(db: DB) {
  const order = ["New", "Contacted", "Consultation", "Quoted", "Pending Decision", "Converted"];
  const reached = (n: number) => db.leads.filter((l) => order.indexOf(l.status) >= n).length;
  return [{ label: "All enquiries", value: db.leads.length }, { label: "Contacted", value: reached(1) }, { label: "Consultation", value: reached(2) }, { label: "Quoted", value: reached(3) }, { label: "Converted", value: reached(5) }];
}
