"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LuPlus, LuUpload, LuPencil, LuPhone, LuTriangleAlert } from "react-icons/lu";
import type { Lead, LeadStatus, Patient } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { LOST_REASONS, SOURCES } from "@/data/demo";
import { useLookups } from "@/lib/lookups";
import { LIVE } from "@/lib/config";
import { Badge, Button, Card, Details, Empty, Modal, PageHeader, Avatar } from "@/components/ui";
import { DataTable, type Column } from "@/components/data-table";
import { usePagedList, useEnsure } from "@/lib/paged";
import { get } from "@/lib/http";
import { Form, inputClass, type Field } from "@/components/form";
import { date, inr, parseCsv, TODAY } from "@/utils/format";

export const STATUSES: LeadStatus[] = ["New", "Contacted", "Consultation", "Quoted", "Pending Decision", "Converted", "Lost"];
export const phoneKey = (p: string) => p.replace(/\D/g, "").slice(-10);

export function useLeadForm() {
  const { db: all, add } = useStore();
  const { branch, me, panel, tenant } = useScope();
  const { branches, counsellors, services } = useLookups();
  const fields: Field[] = [
    { name: "name", label: "Patient name" }, { name: "phone", label: "Phone", type: "tel" }, { name: "email", label: "Email", type: "email", optional: true },
    { name: "source", label: "Lead source", type: "select", options: SOURCES }, { name: "service", label: "Interested service", type: "select", options: services },
    { name: "counsellor", label: "Assigned counsellor", type: "select", options: panel === "counsellor" ? [me] : counsellors, optional: LIVE && panel !== "counsellor" },
    { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches },
    { name: "status", label: "Lead status", type: "select", options: STATUSES }, { name: "priority", label: "Priority", type: "select", options: ["High", "Medium", "Low"] },
    { name: "value", label: "Estimated package value (₹)", type: "number" }, { name: "nextFollowup", label: "Next follow-up", type: "date", optional: true },
    { name: "notes", label: "Notes", type: "textarea", optional: true },
  ];
  const defaults = { status: "New", priority: "Medium", branch: branch || "", counsellor: panel === "counsellor" ? me : "" };
  const duplicate = (phone: string, exceptId?: string) => all.leads.find((l) => l.id !== exceptId && phoneKey(l.phone) === phoneKey(phone));
  const check = (exceptId?: string) => (v: Lead): Record<string, string> => {
    const d = duplicate(v.phone, exceptId);
    return d ? { phone: `Duplicate: this number already belongs to ${d.id}` } : {};
  };
  const create = (v: Omit<Lead, "id" | "created">) => {
    if (tenant.includes("(new)")) return null; // empty demo tenant is read-only
    const lead: Lead = { ...v, id: newId("LD"), created: TODAY };
    add("leads", lead);
    if (lead.nextFollowup) add("followups", { id: newId("FU"), leadId: lead.id, patient: lead.name, staff: lead.counsellor, branch: lead.branch, date: lead.nextFollowup, time: "10:00", channel: "Call", status: "Open", outcome: "", notes: lead.notes });
    return lead;
  };
  return { fields, defaults, check, create, duplicate };
}

export function Leads() {
  const lists = useLookups();
  const { db, href, has, tenant } = useScope();
  const { toast } = useStore();
  const form = useLeadForm();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Lead | null>(null);
  const [view, setView] = useState<Lead | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { update } = useStore();
  const detail = has("leadDetail")?.[0] ?? has("leads")?.[0];
  const open = (l: Lead) => (detail ? router.push(href(detail, l.id)) : setView(l));

  const leadColumns: Column<Lead>[] = [
        { key: "name", label: "Patient name", render: (l) => <span className="flex items-center gap-2"><Avatar name={l.name} /><span><b className="block font-medium">{l.name}</b><span className="text-xs text-slate-500">{l.id}</span></span></span> },
        { key: "phone", label: "Phone" }, { key: "service", label: "Service", filter: true, options: lists.services }, { key: "source", label: "Source", filter: true, options: SOURCES },
        { key: "counsellor", label: "Counsellor", filter: true, options: lists.counsellors },
        { key: "status", label: "Status", filter: true, options: STATUSES, render: (l) => <Badge>{l.status}</Badge> },
        { key: "priority", label: "Priority", filter: true, options: ["High", "Medium", "Low"], render: (l) => <Badge>{l.priority}</Badge> },
        { key: "value", label: "Est. value", right: true, render: (l) => inr(l.value) },
        { key: "nextFollowup", label: "Next follow-up", render: (l) => date(l.nextFollowup) },
  ];
  const paged = usePagedList<Lead>("leads", { skip: !LIVE, columns: leadColumns, exportName: "leads" });

  const importCsv = async (f: File) => {
    if (f.size > 1_000_000) return toast("CSV must be under 1 MB", "error");
    let ok = 0, skipped = 0;
    const seen = new Set<string>();
    for (const r of parseCsv(await f.text()).slice(0, 500)) {
      const name = r["patient name"] || r.name, phone = phoneKey(r.phone ?? "");
      if (!name || !/^[6-9]\d{9}$/.test(phone) || seen.has(phone) || form.duplicate(phone)) { skipped++; continue; }
      seen.add(phone);
      const made = form.create({ name: name.slice(0, 200), phone, email: r.email ?? "", source: r["lead source"] || r.source || "Website", service: r["interested service"] || r.service || lists.services[0] || "", counsellor: form.defaults.counsellor || (LIVE ? "" : lists.counsellors[0]), branch: form.defaults.branch || lists.branches[0] || "", status: "New", priority: "Medium", value: Math.max(0, Number(r.value) || 0), nextFollowup: "", notes: "Imported" });
      made ? ok++ : skipped++;
    }
    toast(`Imported ${ok}, skipped ${skipped} (invalid or duplicate)`);
  };

  return (
    <>
      <PageHeader title="Leads" description="Every enquiry, its owner and the next step." actions={<>
        <input ref={file} type="file" accept=".csv,text/csv" className="hidden" aria-label="CSV file" onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ""; }} />
        <Button variant="outline" onClick={() => file.current?.click()}><LuUpload />Import CSV</Button>
        <Button onClick={() => setAdding(true)} disabled={tenant.includes("(new)")}><LuPlus />Add lead</Button>
      </>} />
      <DataTable rows={LIVE ? paged.rows : db.leads} server={LIVE ? paged.server : undefined} exportName="leads" onRow={open} columns={leadColumns} actions={(l) => <Button size="sm" variant="ghost" aria-label={`Edit ${l.name}`} onClick={() => setEditing(l)}><LuPencil /></Button>} />
      <Modal open={adding} title="Add lead" onClose={() => setAdding(false)} drawer>
        <Form fields={form.fields} initial={form.defaults} check={form.check()} onCancel={() => setAdding(false)} onSubmit={(v) => { if (form.create(v)) toast("Lead added"); setAdding(false); }} />
      </Modal>
      <Modal open={!!editing} title="Edit lead" onClose={() => setEditing(null)} drawer>
        {editing && <Form key={editing.id} fields={form.fields} initial={editing} check={form.check(editing.id)} onCancel={() => setEditing(null)} onSubmit={(v) => { update("leads", editing.id, v); toast("Lead updated"); setEditing(null); }} />}
      </Modal>
      <Modal open={!!view} title="Lead details" onClose={() => setView(null)} drawer>{view && <LeadView id={view.id} />}</Modal>
    </>
  );
}

export function LeadView({ id }: { id: string }) {
  const { counsellors } = useLookups();
  const { full: db, panel } = useScope();
  const { update, add, toast } = useStore();
  const ready = [useEnsure("leads", { id }), useEnsure("followups", { leadId: id }), useEnsure("invoices", { leadId: id }), useEnsure("cases", { leadId: id })].every(Boolean);
  const lead = db.leads.find((l) => l.id === id);
  if (!lead) return ready ? <Empty title="Lead not found" hint="It may belong to another branch or user." /> : <p role="status" className="p-6 text-sm text-slate-500">Loading…</p>;
  const timeline = [
    { date: lead.created, text: `Enquiry received via ${lead.source}` },
    ...db.followups.filter((f) => f.leadId === id).map((f) => ({ date: f.date, text: `${f.channel} follow-up ${f.status === "Done" ? `completed: ${f.outcome}` : "scheduled"}${f.notes ? ` · ${f.notes}` : ""}` })),
    ...db.invoices.filter((i) => i.leadId === id).map((i) => ({ date: i.date, text: `Invoice ${i.id} raised` })),
    ...db.payments.filter((p) => db.invoices.some((i) => i.leadId === id && i.id === p.invoiceId)).map((p) => ({ date: p.date, text: `${p.kind} of ${inr(p.amount)} via ${p.method}` })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const setStatus = (status: LeadStatus, lostReason?: string) => {
    update("leads", id, { status, lostReason: status === "Lost" ? lostReason ?? LOST_REASONS[0] : undefined });
    const c = db.cases.find((x) => x.leadId === id);
    const stage = ({ New: "Interested", Contacted: "Interested", Consultation: "Consultation", Quoted: "Proposed", "Pending Decision": "Pending Decision", Converted: "Started", Lost: "Lost" } as const)[status];
    if (c) update("cases", c.id, { stage, updated: TODAY });
    toast(`Status changed to ${status}`);
  };
  const register = () => {
    const p: Patient = { id: newId("PT"), name: lead.name, phone: lead.phone, email: lead.email, gender: "", age: 0, city: "", branch: lead.branch, registered: TODAY, leadId: lead.id };
    add("patients", p); toast("Registered as patient");
  };
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3" title={<span className="flex items-center gap-2"><Avatar name={lead.name} />{lead.name}<Badge>{lead.status}</Badge></span>}>
        <Details items={[["Lead ID", lead.id], ["Phone", lead.phone], ["Email", lead.email], ["Source", lead.source], ["Interested service", lead.service], ["Estimated value", inr(lead.value)], ["Branch", lead.branch], ["Priority", lead.priority], ["Next follow-up", date(lead.nextFollowup)], ["Lost reason", lead.lostReason], ["Notes", lead.notes]]} />
        <div className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">Status<select className={`${inputClass} mt-1`} value={lead.status} onChange={(e) => setStatus(e.target.value as LeadStatus)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="text-xs font-medium text-slate-600">Assigned counsellor<select className={`${inputClass} mt-1`} disabled={panel === "counsellor"} value={lead.counsellor} onChange={(e) => { update("leads", id, { counsellor: e.target.value }); toast("Lead reassigned"); }}>{[...new Set([lead.counsellor, ...counsellors])].map((s) => <option key={s}>{s}</option>)}</select></label>
          {lead.status === "Lost" && <label className="text-xs font-medium text-slate-600">Lost reason<select className={`${inputClass} mt-1`} value={lead.lostReason} onChange={(e) => update("leads", id, { lostReason: e.target.value })}>{LOST_REASONS.map((s) => <option key={s}>{s}</option>)}</select></label>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={`tel:+91${phoneKey(lead.phone)}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm"><LuPhone />Call</a>
          {!db.patients.some((p) => p.leadId === id) && <Button variant="outline" onClick={register}>Register as patient</Button>}
        </div>
      </Card>
      <div className="space-y-4 lg:col-span-2">
        <Card title="Add activity">
          <Form resetOnSubmit submit="Schedule" fields={[{ name: "date", label: "Date", type: "date" }, { name: "channel", label: "Channel", type: "select", options: ["Call", "WhatsApp", "Email", "Visit"] }, { name: "notes", label: "Note", type: "textarea" }]}
            onSubmit={(v) => { add("followups", { ...v, id: newId("FU"), leadId: id, patient: lead.name, staff: lead.counsellor, branch: lead.branch, time: "10:00", status: "Open", outcome: "" }); update("leads", id, { nextFollowup: v.date }); toast("Follow-up scheduled"); }} />
        </Card>
        <Card title="Activity timeline">
          <ol className="relative space-y-4 border-l border-line pl-4">{timeline.map((t, i) => <li key={i} className="text-sm"><i className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-brand-600" /><span className="block text-xs text-slate-500">{date(t.date)}</span>{t.text}</li>)}</ol>
        </Card>
      </div>
    </div>
  );
}

export function LeadDetailPage({ id }: { id?: string }) {
  const { db, href, has } = useScope();
  const current = id ?? db.leads[0]?.id;
  const router = useRouter();
  const slug = has("leadDetail")?.[0] ?? "leads";
  return (
    <>
      <PageHeader title="Lead details" actions={<>
        <select aria-label="Choose lead" className={`${inputClass} !w-64`} value={current ?? ""} onChange={(e) => router.push(href(slug, e.target.value))}>{db.leads.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.id}</option>)}</select>
        <Link href={href(has("leads")?.[0] ?? "")} className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3 text-sm">All leads</Link>
      </>} />
      {current ? <LeadView id={current} /> : <Empty title="No leads yet" />}
    </>
  );
}

export function NewEnquiry() {
  const form = useLeadForm();
  const { toast } = useStore();
  const { db } = useScope();
  const [phone, setPhone] = useState("");
  const match = phoneKey(phone).length === 10 ? form.duplicate(phone) : undefined;
  return (
    <>
      <PageHeader title="New enquiry" description="Capture a walk-in or phone enquiry in under a minute." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Enquiry details">
          <Form resetOnSubmit fields={form.fields} initial={form.defaults} check={form.check()} submit="Save enquiry" onSubmit={(v) => toast(form.create(v) ? "Enquiry saved" : "This demo organisation is read-only", "ok")} />
        </Card>
        <div className="space-y-4">
          <Card title="Check for duplicates first">
            <input aria-label="Phone to check" className={inputClass} placeholder="10-digit phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            {phoneKey(phone).length === 10 && (match ? <p className="mt-3 flex gap-2 text-sm text-amber-700"><LuTriangleAlert className="mt-0.5 shrink-0" />Already on file as {match.id} ({match.branch}).</p> : <p className="mt-3 text-sm text-brand-700">No existing record.</p>)}
          </Card>
          <Card title="Recent enquiries">
            <ul className="space-y-2 text-sm">{db.leads.slice(0, 5).map((l) => <li key={l.id} className="flex justify-between gap-2"><span className="truncate">{l.name}<span className="block text-xs text-slate-500">{l.service}</span></span><Badge>{l.status}</Badge></li>)}</ul>
          </Card>
        </div>
      </div>
    </>
  );
}

export function LeadSearch() {
  const { db, orgId } = useScope();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [found, setFound] = useState<Lead[]>([]);
  // Live mode asks the database, so old enquiries are found too.
  useEffect(() => {
    if (!LIVE || q.trim().length < 2) return setFound([]);
    const t = setTimeout(() => get(`/api/list?${new URLSearchParams({ c: "leads", org: orgId, q: q.trim(), size: "30" })}`).then((d) => setFound(d.rows)).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q, orgId]);
  const hits = LIVE ? found : q.trim().length > 1 ? db.leads.filter((l) => `${l.name} ${l.phone} ${l.id}`.toLowerCase().includes(q.trim().toLowerCase())) : [];
  return (
    <>
      <PageHeader title="Lead search" description="Find an enquiry by name, phone or lead ID." />
      <input autoFocus aria-label="Find a lead" className={`${inputClass} mb-4 !h-12 max-w-xl text-base`} placeholder="Type at least 2 characters…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {hits.slice(0, 30).map((l) => <button type="button" key={l.id} onClick={() => setOpen(l.id)} className="rounded-xl border border-line bg-white p-4 text-left hover:border-brand-500"><span className="flex justify-between gap-2"><b className="text-sm">{l.name}</b><Badge>{l.status}</Badge></span><span className="mt-1 block text-xs text-slate-500">{l.id} · {l.phone} · {l.service}</span></button>)}
      </div>
      {q.trim().length > 1 && !hits.length && <Empty title="No enquiry found" hint="Create it from New Enquiry." />}
      <Modal drawer open={!!open} title="Lead details" onClose={() => setOpen(null)}>{open && <LeadView id={open} />}</Modal>
    </>
  );
}

export function Patients({ registerOnly }: { registerOnly?: boolean }) {
  const { branches } = useLookups();
  const { db, full, branch, panel, tenant } = useScope();
  const { db: all, add, toast } = useStore();
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<Patient | null>(null);
  useEnsure("appointments", view ? { patient: view.name } : null);
  useEnsure("invoices", view ? { patient: view.name } : null);
  const [editing, setEditing] = useState(false);
  const { update } = useStore();
  const canAdd = panel !== "doctor" && !tenant.includes("(new)");
  const canEdit = canAdd && ["owner", "clinic", "branch", "reception"].includes(panel);
  const fields: Field[] = [
    { name: "name", label: "Full name" }, { name: "phone", label: "Phone", type: "tel" }, { name: "email", label: "Email", type: "email", optional: true },
    { name: "gender", label: "Gender", type: "select", options: ["Female", "Male", "Other", "Prefer not to say"] }, { name: "age", label: "Age", type: "number" },
    { name: "city", label: "City", optional: true }, { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches },
  ];
  // Appointments and invoices refer to the patient by name, so a name in use stays fixed.
  const nameLocked = !!view && (full.appointments.some((a) => a.patient === view.name) || full.invoices.some((i) => i.patient === view.name));
  const form = (
    <Form resetOnSubmit submit="Register patient" onCancel={registerOnly ? undefined : () => setAdding(false)} fields={fields} initial={{ branch }} check={(v): Record<string, string> => (all.patients.some((p) => phoneKey(p.phone) === v.phone && p.name.toLowerCase() === v.name.toLowerCase()) ? { name: "This patient is already registered" } : v.age > 120 ? { age: "Enter a valid age" } : {})}
      onSubmit={(v) => { if (tenant.includes("(new)")) return toast("This demo organisation is read-only", "error"); add("patients", { ...v, id: newId("PT"), registered: TODAY }); toast("Patient registered"); setAdding(false); }} />
  );
  const patientColumns: Column<Patient>[] = [
    { key: "name", label: "Name" }, { key: "id", label: "Patient ID" }, { key: "phone", label: "Phone" }, { key: "gender", label: "Gender", filter: true, options: ["Female", "Male", "Other", "Prefer not to say"] },
    { key: "age", label: "Age", right: true }, { key: "branch", label: "Branch", filter: true, options: branches }, { key: "registered", label: "Registered", render: (p) => date(p.registered) },
  ];
  const paged = usePagedList<Patient>("patients", { skip: !LIVE || registerOnly, columns: patientColumns, exportName: "patients" });
  if (registerOnly) return <><PageHeader title="Patient registration" description="Collect only what the visit needs." /><Card className="max-w-3xl">{form}</Card></>;
  return (
    <>
      <PageHeader title="Patients" description="Contact and registration details only. No clinical records are kept here." actions={canAdd && <Button onClick={() => setAdding(true)}><LuPlus />Register patient</Button>} />
      <DataTable rows={LIVE ? paged.rows : db.patients} server={LIVE ? paged.server : undefined} onRow={(p) => { setView(p); setEditing(false); }} exportName={panel === "doctor" ? undefined : "patients"} columns={patientColumns} />
      <Modal open={adding} title="Register patient" onClose={() => setAdding(false)} drawer>{form}</Modal>
      <Modal open={!!view} title="Patient overview" onClose={() => setView(null)} drawer>
        {view && editing && <>
          {nameLocked && <p className="mb-3 text-xs text-slate-500">The name is used on appointments or invoices, so it cannot be changed.</p>}
          <Form key={view.id} initial={view} submit="Save changes" onCancel={() => setEditing(false)} fields={fields.filter((f) => !nameLocked || f.name !== "name")}
            check={(v): Record<string, string> => (v.age > 120 ? { age: "Enter a valid age" } : all.patients.some((p) => p.id !== view.id && phoneKey(p.phone) === v.phone && p.name.toLowerCase() === (v.name ?? view.name).toLowerCase()) ? { phone: "Another record has this name and number" } : {})}
            onSubmit={(v) => { update("patients", view.id, v); setView({ ...view, ...v }); setEditing(false); toast("Patient updated"); }} />
        </>}
        {view && !editing && <div className="space-y-5">
          {canEdit && <div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => setEditing(true)}><LuPencil />Edit details</Button></div>}
          <Details items={[["Name", view.name], ["Patient ID", view.id], ["Phone", view.phone], ["Email", view.email], ["Gender", view.gender], ["Age", view.age || ""], ["City", view.city], ["Branch", view.branch]]} />
          <div><h3 className="mb-2 text-sm font-semibold">Appointments</h3>
            {full.appointments.filter((a) => a.patient === view.name).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((a) => <p key={a.id} className="flex justify-between border-t border-line py-2 text-sm"><span>{date(a.date)} {a.time} · {a.doctor}</span><Badge>{a.status}</Badge></p>)}
            {!full.appointments.some((a) => a.patient === view.name) && <p className="text-sm text-slate-500">No appointments.</p>}
          </div>
        </div>}
      </Modal>
    </>
  );
}
