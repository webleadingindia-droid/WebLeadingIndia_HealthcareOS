"use client";
// Ready-written reminders that staff send from their own WhatsApp, SMS or email app. Nothing is sent automatically.
import { useState } from "react";
import { useScope } from "@/lib/scope";
import { Button, Card, Tabs } from "@/components/ui";
import { addDays, date, inr, TODAY } from "@/utils/format";
import { pendingRows } from "@/lib/reports";
import { Rows } from "./shared";

export function ContactButtons({ name, message }: { name: string; message: string }) {
  const { db } = useScope();
  const person = db.patients.find((p) => p.name === name) ?? db.leads.find((l) => l.name === name);
  const phone = person?.phone.replace(/\D/g, "").slice(-10);
  if (!phone) return <span className="text-xs text-slate-500">No contact on file</span>;
  const text = encodeURIComponent(message);
  const link = "inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-xs font-medium hover:border-brand-500";
  return (
    <span className="no-print inline-flex flex-wrap gap-1">
      <a className={link} href={`https://wa.me/91${phone}?text=${text}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a className={link} href={`sms:+91${phone}?body=${text}`}>SMS</a>
      {person!.email && <a className={link} href={`mailto:${person!.email}?subject=${encodeURIComponent("Reminder")}&body=${text}`}>Email</a>}
    </span>
  );
}

export const paymentMessage = (org: string, invoice: string, amount: number, due: string) => `Hello, this is ${org}. ${inr(amount)} is pending on invoice ${invoice}, due ${date(due)}. Please contact us to complete the payment.`;

const KINDS = ["Follow-ups", "Appointments", "Payments"] as const;

export function Reminders() {
  const { db, tenant } = useScope();
  const [tab, setTab] = useState<(typeof KINDS)[number]>("Follow-ups");
  const [limit, setLimit] = useState(20);
  const items = tab === "Follow-ups"
    ? db.followups.filter((f) => f.status === "Open" && f.date <= TODAY).sort((a, b) => a.date.localeCompare(b.date))
      .map((f) => ({ id: f.id, name: f.patient, sub: `${f.date < TODAY ? "Overdue since" : "Due"} ${date(f.date)} · ${f.staff}`, message: `Hello ${f.patient}, this is ${tenant}. We are following up on your enquiry. When is a good time to talk?` }))
    : tab === "Appointments"
      ? db.appointments.filter((a) => a.status === "Scheduled" && a.date >= TODAY && a.date <= addDays(TODAY, 1)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
        .map((a) => ({ id: a.id, name: a.patient, sub: `${date(a.date)} ${a.time} · ${a.doctor}`, message: `Hello ${a.patient}, a reminder of your appointment at ${tenant} on ${date(a.date)} at ${a.time} with ${a.doctor}.` }))
      : pendingRows(db).filter((r) => (r.due as string) < TODAY)
        .map((r) => ({ id: r.id, name: r.patient as string, sub: `${r.id} · ${inr(r.balance as number)} · ${r.overdue} days overdue`, message: paymentMessage(tenant, r.id, r.balance as number, r.due as string) }));
  return (
    <Card title="Reminders to send" action={<span className="text-xs text-slate-500">Opens your own app; nothing is sent automatically</span>}>
      <Tabs tabs={KINDS} value={tab} onChange={(t) => { setTab(t); setLimit(20); }} />
      <Rows empty="Nothing to remind" items={items.slice(0, limit).map((i) => ({ key: i.id, title: i.name, sub: i.sub, end: <ContactButtons name={i.name} message={i.message} /> }))} />
      {items.length > limit && <div className="mt-2 text-center"><Button variant="outline" size="sm" onClick={() => setLimit(limit + 20)}>Show more ({items.length - limit})</Button></div>}
    </Card>
  );
}
