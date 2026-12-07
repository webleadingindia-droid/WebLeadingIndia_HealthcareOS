"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuChevronLeft, LuChevronRight, LuPlus } from "react-icons/lu";
import type { Appointment, ApptStatus, Followup } from "@/types";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { useLookups } from "@/lib/lookups";
import { LIVE } from "@/lib/config";
import { useEnsure, useNameSearch, usePagedList } from "@/lib/paged";
import { Badge, Button, Card, Confirm, Details, Empty, Modal, PageHeader, Stat, Stats, Tabs, cn } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { Form, inputClass } from "@/components/form";
import { addDays, date, monthName, TODAY } from "@/utils/format";

const weekday = (iso: string) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${iso}T00:00:00Z`).getUTCDay()];
const weekStart = (iso: string) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

function MonthGrid<T extends { id: string; date: string }>({ cursor, items, label, onDay }: { cursor: string; items: T[]; label: (x: T) => string; onDay: (d: string) => void }) {
  const start = weekStart(`${cursor.slice(0, 7)}-01`);
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <div className="grid min-w-[640px] grid-cols-7">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="border-b border-line bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-500">{d}</div>)}
        {Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((d) => {
          const list = items.filter((x) => x.date === d);
          return (
            <button type="button" key={d} onClick={() => onDay(d)} aria-label={`${date(d)}, ${list.length} items`} className={cn("min-h-24 border-b border-r border-line p-1.5 text-left align-top hover:bg-brand-50", d.slice(0, 7) !== cursor.slice(0, 7) && "bg-slate-50/70 text-slate-400")}>
              <span className={cn("inline-flex h-5 w-5 items-center justify-center rounded-full text-xs", d === TODAY && "bg-brand-700 text-white")}>{+d.slice(8)}</span>
              {list.slice(0, 2).map((x) => <span key={x.id} className="mt-1 block truncate rounded bg-brand-100 px-1 text-[11px] text-brand-900">{label(x)}</span>)}
              {list.length > 2 && <span className="mt-1 block text-[11px] text-slate-500">+{list.length - 2} more</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
const shiftMonth = (iso: string, n: number) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);
const Pager = ({ label, onPrev, onNext, onToday }: { label: string; onPrev: () => void; onNext: () => void; onToday: () => void }) => (
  <div className="flex items-center gap-1.5">
    <Button variant="outline" size="sm" aria-label="Previous" onClick={onPrev}><LuChevronLeft /></Button>
    <Button variant="outline" size="sm" onClick={onToday}>Today</Button>
    <Button variant="outline" size="sm" aria-label="Next" onClick={onNext}><LuChevronRight /></Button>
    <span className="ml-2 text-sm font-semibold">{label}</span>
  </div>
);

export function BookingForm({ onDone, initialDate }: { onDone?: () => void; initialDate?: string }) {
  const { branches, doctors, departments } = useLookups();
  const { db, branch, me, panel, tenant } = useScope();
  const { db: all, add, toast } = useStore();
  const names = [...new Set([...db.patients.map((p) => p.name), ...db.leads.map((l) => l.name)])].sort();
  const find = useNameSearch(true);
  return (
    <Form resetOnSubmit submit="Book appointment" onCancel={onDone} initial={{ branch, date: initialDate ?? TODAY, doctor: panel === "doctor" ? me : "", type: "Consultation" }} fields={[
      LIVE ? { name: "patient", label: "Patient / enquiry", type: "suggest", search: find } : { name: "patient", label: "Patient / enquiry", type: "select", options: names },
      { name: "doctor", label: "Doctor", type: "select", options: panel === "doctor" ? [me] : doctors },
      { name: "department", label: "Department", type: "select", options: departments },
      { name: "branch", label: "Branch", type: "select", options: branch ? [branch] : branches },
      { name: "date", label: "Date", type: "date" }, { name: "time", label: "Time", type: "time" },
      { name: "type", label: "Type", type: "select", options: ["Consultation", "Review", "Procedure"] },
    ]} check={(v): Record<string, string> => v.date < TODAY ? { date: "Choose today or a future date" } : all.appointments.some((a) => a.doctor === v.doctor && a.date === v.date && a.time === v.time && a.status !== "Cancelled") ? { time: "This doctor already has a booking at that time" } : {}}
      onSubmit={(v) => { if (tenant.includes("(new)")) return toast("This demo organisation is read-only", "error"); add("appointments", { ...v, id: newId("AP"), status: "Scheduled" }); toast("Appointment booked"); onDone?.(); }} />
  );
}

export function ApptActions({ a }: { a: Appointment }) {
  const { panel } = useScope();
  const { db, update, toast } = useStore();
  const [resched, setResched] = useState(false);
  const [cancel, setCancel] = useState(false);
  const set = (status: ApptStatus) => { update("appointments", a.id, { status }); toast(`Marked ${status}`); };
  if (a.status === "Completed" || a.status === "Cancelled") return <span className="text-xs text-slate-400">No further action</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {a.status === "Scheduled" && a.date <= TODAY && panel !== "doctor" && <Button size="sm" onClick={() => set("Checked-in")}>Check in</Button>}
      {a.status === "Checked-in" && <Button size="sm" onClick={() => set("Completed")}>Complete</Button>}
      {a.status === "Scheduled" && a.date <= TODAY && <Button size="sm" variant="outline" onClick={() => set("No-show")}>No-show</Button>}
      {panel !== "doctor" && <><Button size="sm" variant="outline" onClick={() => setResched(true)}>Reschedule</Button><Button size="sm" variant="ghost" onClick={() => setCancel(true)}>Cancel</Button></>}
      <Modal open={resched} title="Reschedule appointment" onClose={() => setResched(false)}>
        <Form initial={a} onCancel={() => setResched(false)} fields={[{ name: "date", label: "New date", type: "date" }, { name: "time", label: "New time", type: "time" }]}
          check={(v): Record<string, string> => v.date < TODAY ? { date: "Choose today or a future date" } : db.appointments.some((x) => x.id !== a.id && x.doctor === a.doctor && x.date === v.date && x.time === v.time && x.status !== "Cancelled") ? { time: "Slot already taken" } : {}}
          onSubmit={(v) => { update("appointments", a.id, { ...v, status: "Scheduled" }); toast("Rescheduled"); setResched(false); }} />
      </Modal>
      <Confirm open={cancel} title="Cancel appointment?" message={`${a.patient} on ${date(a.date)} at ${a.time}.`} onClose={() => setCancel(false)} onConfirm={() => set("Cancelled")} />
    </div>
  );
}
const ApptRow = ({ a }: { a: Appointment }) => (
  <li className="flex flex-wrap items-center gap-3 border-t border-line py-3 first:border-0">
    <span className="w-14 text-sm font-semibold tabular-nums">{a.time}</span>
    <span className="min-w-40 flex-1 text-sm"><b className="font-medium">{a.patient}</b><span className="block text-xs text-slate-500">{a.type} · {a.department} · {a.doctor} · {a.branch}</span></span>
    <Badge>{a.status}</Badge><ApptActions a={a} />
  </li>
);

export function Appointments() {
  const { doctors } = useLookups();
  const { db, panel } = useScope();
  const [mode, setMode] = useState<"Day" | "Week" | "Month">("Day");
  const [cursor, setCursor] = useState(TODAY);
  const [booking, setBooking] = useState(false);
  const [doctor, setDoctor] = useState("");
  const items = db.appointments.filter((a) => !doctor || a.doctor === doctor).sort((a, b) => a.time.localeCompare(b.time));
  const step = (n: number) => setCursor(mode === "Month" ? shiftMonth(cursor, n) : addDays(cursor, n * (mode === "Week" ? 7 : 1)));
  const day = items.filter((a) => a.date === cursor);
  return (
    <>
      <PageHeader title={panel === "doctor" ? "My appointments" : "Appointments"} actions={<>
        {panel !== "doctor" && <select aria-label="Doctor" className={`${inputClass} !w-48`} value={doctor} onChange={(e) => setDoctor(e.target.value)}><option value="">All doctors</option>{doctors.map((d) => <option key={d}>{d}</option>)}</select>}
        {panel !== "doctor" && <Button onClick={() => setBooking(true)}><LuPlus />Book appointment</Button>}
      </>} />
      <Tabs tabs={["Day", "Week", "Month"] as const} value={mode} onChange={setMode} />
      <div className="mb-3"><Pager label={mode === "Month" ? `${monthName(cursor)} ${cursor.slice(0, 4)}` : mode === "Week" ? `Week of ${date(weekStart(cursor))}` : `${weekday(cursor)}, ${date(cursor)}`} onPrev={() => step(-1)} onNext={() => step(1)} onToday={() => setCursor(TODAY)} /></div>
      {mode === "Day" && <Card title={`${day.length} appointments`}>{day.length ? <ul>{day.map((a) => <ApptRow key={a.id} a={a} />)}</ul> : <Empty title="No appointments on this day" />}</Card>}
      {mode === "Week" && <div className="grid gap-2 md:grid-cols-4 xl:grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i)).map((d) => (
          <button type="button" key={d} onClick={() => { setCursor(d); setMode("Day"); }} className={cn("min-h-40 rounded-xl border bg-white p-2 text-left", d === TODAY ? "border-brand-600" : "border-line")}>
            <span className="text-xs font-semibold">{weekday(d)} {+d.slice(8)}</span>
            {items.filter((a) => a.date === d).map((a) => <span key={a.id} className="mt-1.5 block rounded-md border-l-2 border-brand-600 bg-brand-50 px-1.5 py-1 text-[11px]"><b>{a.time}</b> {a.patient}</span>)}
          </button>
        ))}
      </div>}
      {mode === "Month" && <MonthGrid cursor={cursor} items={items} label={(a) => `${a.time} ${a.patient}`} onDay={(d) => { setCursor(d); setMode("Day"); }} />}
      <Modal open={booking} title="Book appointment" onClose={() => setBooking(false)} drawer><BookingForm onDone={() => setBooking(false)} initialDate={cursor < TODAY ? TODAY : cursor} /></Modal>
    </>
  );
}
export const Booking = () => <><PageHeader title="Appointment booking" /><Card className="max-w-3xl"><BookingForm /></Card></>;

export function CheckIn() {
  const { db } = useScope();
  const today = db.appointments.filter((a) => a.date === TODAY).sort((a, b) => a.time.localeCompare(b.time));
  return (
    <>
      <PageHeader title="Check-in" description={`Today's front-desk queue, ${date(TODAY)}`} />
      <div className="grid gap-4 lg:grid-cols-3">
        {([["Expected", ["Scheduled"]], ["Checked in", ["Checked-in"]], ["Closed", ["Completed", "No-show", "Cancelled"]]] as const).map(([title, statuses]) => {
          const list = today.filter((a) => (statuses as readonly string[]).includes(a.status));
          return <Card key={title} title={`${title} (${list.length})`}>{list.length ? <ul className="space-y-3">{list.map((a) => <li key={a.id} className="rounded-lg border border-line p-3 text-sm"><div className="flex justify-between gap-2"><b>{a.time} · {a.patient}</b><Badge>{a.status}</Badge></div><p className="mb-2 text-xs text-slate-500">{a.doctor}</p><ApptActions a={a} /></li>)}</ul> : <Empty title="Queue is clear" />}</Card>;
        })}
      </div>
    </>
  );
}

export function ApptDetail({ id }: { id?: string }) {
  const { full: db, href, has } = useScope();
  const loaded = useEnsure("appointments", id ? { id } : null);
  const router = useRouter();
  const sorted = [...db.appointments].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const a = sorted.find((x) => x.id === id) ?? (id ? undefined : sorted.find((x) => x.date >= TODAY));
  return (
    <>
      <PageHeader title="Appointment details" actions={<select aria-label="Choose appointment" className={`${inputClass} !w-72`} value={a?.id ?? ""} onChange={(e) => router.push(href(has("apptDetail")![0], e.target.value))}>{sorted.map((x) => <option key={x.id} value={x.id}>{date(x.date)} {x.time} · {x.patient}</option>)}</select>} />
      {!a && !loaded ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading…</p> : a ? <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title={a.patient} action={<Badge>{a.status}</Badge>}>
          <Details items={[["Appointment ID", a.id], ["Date", date(a.date)], ["Time", a.time], ["Type", a.type], ["Department", a.department], ["Branch", a.branch], ["Doctor", a.doctor]]} />
          <div className="mt-5 border-t border-line pt-4"><ApptActions a={a} /></div>
        </Card>
        <Card title="Other visits">{db.appointments.filter((x) => x.patient === a.patient && x.id !== a.id).slice(0, 5).map((x) => <p key={x.id} className="flex justify-between border-t border-line py-2 text-sm first:border-0">{date(x.date)}<Badge>{x.status}</Badge></p>)}</Card>
      </div> : <Empty title="Appointment not found" />}
    </>
  );
}
export function ApptHistory() {
  const { db } = useScope();
  const columns = [
    { key: "date", label: "Date", render: (a: Appointment) => date(a.date) }, { key: "time", label: "Time" }, { key: "patient", label: "Patient" },
    { key: "department", label: "Department", filter: !LIVE }, { key: "type", label: "Type", filter: true, options: ["Consultation", "Review", "Procedure", "Follow-up"] },
    { key: "status", label: "Status", filter: true, options: ["Scheduled", "Checked-in", "Completed", "Cancelled", "No-show"], render: (a: Appointment) => <Badge>{a.status}</Badge> },
  ];
  const paged = usePagedList<Appointment>("appointments", { fixed: { before: TODAY }, columns, exportName: "appointment-history", skip: !LIVE });
  const rows = LIVE ? paged.rows : db.appointments.filter((a) => a.date < TODAY).sort((a, b) => b.date.localeCompare(a.date));
  return <><PageHeader title="Appointment history" /><DataTable rows={rows} server={LIVE ? paged.server : undefined} exportName="appointment-history" columns={columns} /></>;
}
export function FollowupList({ rows }: { rows: Followup[] }) {
  const { update, add, toast } = useStore();
  const [active, setActive] = useState<Followup | null>(null);
  return (
    <>
      {rows.length ? <ul className="divide-y divide-line">{rows.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center gap-3 py-3">
          <span className="w-24 text-xs font-medium">{date(f.date)}<span className="block text-slate-500">{f.time}</span></span>
          <span className="min-w-40 flex-1 text-sm"><b className="font-medium">{f.patient}</b><span className="block text-xs text-slate-500">{f.channel} · {f.staff} · {f.branch}{f.outcome && ` · ${f.outcome}`}</span></span>
          {f.status === "Done" ? <Badge>Done</Badge> : <>{f.date < TODAY && <Badge>Overdue</Badge>}<Button size="sm" variant="outline" onClick={() => setActive(f)}>Log outcome</Button></>}
        </li>
      ))}</ul> : <Empty title="No follow-ups here" />}
      <Modal open={!!active} title={`Follow-up · ${active?.patient ?? ""}`} onClose={() => setActive(null)}>
        {active && <Form submit="Save outcome" onCancel={() => setActive(null)} fields={[
          { name: "outcome", label: "Outcome", type: "select", options: ["Interested", "Appointment booked", "Call back later", "No answer", "Not interested"] },
          { name: "next", label: "Next follow-up", type: "date", optional: true }, { name: "notes", label: "Notes", type: "textarea", optional: true },
        ]} check={(v): Record<string, string> => (v.next && v.next < TODAY ? { next: "Choose today or later" } : {})}
          onSubmit={(v) => {
            update("followups", active.id, { status: "Done", outcome: v.outcome, notes: v.notes });
            update("leads", active.leadId, { nextFollowup: v.next });
            if (v.next) add("followups", { ...active, id: newId("FU"), date: v.next, status: "Open", outcome: "", notes: v.notes });
            toast("Outcome saved"); setActive(null);
          }} />}
      </Modal>
    </>
  );
}

export function Followups({ calendar }: { calendar?: boolean }) {
  const { db } = useScope();
  type T = "Today" | "Upcoming" | "Overdue" | "Calendar" | "History";
  const [tab, setTab] = useState<T>(calendar ? "Calendar" : "Today");
  const [cursor, setCursor] = useState(TODAY);
  const [picked, setPicked] = useState<string | null>(null);
  const open = db.followups.filter((f) => f.status === "Open").sort((a, b) => a.date.localeCompare(b.date));
  const sets = { Today: open.filter((f) => f.date === TODAY), Upcoming: open.filter((f) => f.date > TODAY), Overdue: open.filter((f) => f.date < TODAY), History: db.followups.filter((f) => f.status === "Done").sort((a, b) => b.date.localeCompare(a.date)) };
  return (
    <>
      <PageHeader title={calendar ? "Follow-up calendar" : "Follow-ups"} description="Log the outcome and set the next touch before closing." />
      <Stats><Stat label="Due today" value={sets.Today.length} /><Stat label="Overdue" value={sets.Overdue.length} hint="Act on these first" /><Stat label="Upcoming" value={sets.Upcoming.length} /><Stat label="Completed" value={sets.History.length} /></Stats>
      <Tabs tabs={["Today", "Upcoming", "Overdue", "Calendar", "History"] as const} value={tab} onChange={setTab} />
      {tab === "Calendar" ? <>
        <div className="mb-3"><Pager label={`${monthName(cursor)} ${cursor.slice(0, 4)}`} onPrev={() => setCursor(shiftMonth(cursor, -1))} onNext={() => setCursor(shiftMonth(cursor, 1))} onToday={() => setCursor(TODAY)} /></div>
        <MonthGrid cursor={cursor} items={db.followups} label={(f) => f.patient} onDay={setPicked} />
        <Modal drawer open={!!picked} title={`Follow-ups on ${date(picked ?? "")}`} onClose={() => setPicked(null)}><FollowupList rows={db.followups.filter((f) => f.date === picked)} /></Modal>
      </> : <Card><FollowupList key={tab} rows={sets[tab].slice(0, 40)} />{sets[tab].length > 40 && <p className="pt-3 text-xs text-slate-500">Showing the first 40 of {sets[tab].length}.</p>}</Card>}
    </>
  );
}
