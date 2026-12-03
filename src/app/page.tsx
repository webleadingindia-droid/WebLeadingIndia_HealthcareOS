import Link from "next/link";
import { LuArrowUpRight, LuBuilding2, LuCalendarCheck, LuChartColumn, LuConciergeBell, LuHeadset, LuMenu, LuMessagesSquare, LuPlus, LuReceipt, LuSettings2, LuShieldCheck, LuStethoscope, LuUsers, LuWallet, LuGitBranch } from "react-icons/lu";
import type { IconType } from "react-icons";
import { PANELS, pagesOf } from "@/data/panels";

const NAV = [["#journey", "How it works"], ["#features", "Features"], ["#panels", "Panels"], ["#faq", "Questions"]];

// Sample rows for the hero preview. Fictional.
const REGISTER = [
  { who: "IVF cycle enquiry", note: "Quoted, no call for 4 days", amount: "₹1,65,000", due: true },
  { who: "Cataract surgery", note: "Decision pending, call today", amount: "₹42,000", due: true },
  { who: "Dental implant", note: "Invoice 12 days overdue", amount: "₹38,000", due: true },
  { who: "LASIK", note: "Paid by UPI", amount: "₹68,000", due: false },
];

const JOURNEY = [
  ["Enquiry comes in", "Website, ads, walk-in, phone or referral. Reception saves it and duplicates are flagged by phone number."],
  ["Counsellor follows up", "Each enquiry has an owner and a next date. Missed calls show up as overdue."],
  ["Patient visits", "Book the appointment, check the patient in and let the doctor see their own day."],
  ["Treatment is decided", "Move each case from proposed to started, or record why it was lost."],
  ["Money is collected", "Raise the invoice, take part payments and chase what is still outstanding."],
];

const FEATURES = [
  ["Leads and follow-ups", "Status, priority, counsellor, package value and a full activity timeline. Import from CSV."],
  ["Appointments", "Day, week and month views, check-in queue, reschedule and no-show tracking."],
  ["Invoices and receipts", "Discounts, tax, part payments, ageing of dues and printable receipts."],
  ["Revenue reports", "Potential, quoted, invoiced, collected, outstanding and lost, kept separate."],
  ["Branches and staff", "Filter by branch, assign tasks and compare counsellor performance."],
  ["Platform control", "For your team: organisations, plans, subscriptions, support tickets and audit logs."],
];

const FAQ = [
  ["Is this a live product I can use with real patients?", "Not yet. This is a demo with fictional data saved in your browser. Sign-in, access control and the database come in the backend phase."],
  ["Does it store medical records?", "No. It keeps contact, appointment and billing details, not clinical notes."],
  ["Can a hospital with several branches use it?", "Yes. Records carry a branch, and a branch manager sees only their own."],
  ["Does it send WhatsApp messages or emails?", "Not in the demo. Reminders are shown as a preview only."],
  ["What counts as recovered revenue?", "Money actually received after an invoice's due date. Changing a status never adds money."],
];

const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const h2 = "text-[2rem] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-5xl";
const primary = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#f4b942] px-6 text-sm font-semibold text-brand-950 transition-colors hover:bg-[#ffca5c]";

const ICON: Record<string, IconType> = {
  owner: LuBuilding2, clinic: LuSettings2, branch: LuGitBranch, reception: LuConciergeBell, counsellor: LuMessagesSquare, doctor: LuStethoscope, billing: LuReceipt,
  "super-owner": LuShieldCheck, "saas-admin": LuUsers, support: LuHeadset, finance: LuWallet,
};
/** First few real page names of a panel, so each card says what is inside. */
const inside = (key: string, n: number) => pagesOf(key).filter((p) => p[0] && p[2] !== "profile").slice(0, n).map((p) => p[1]);

function RoleCard({ id, dark }: { id: string; dark?: boolean }) {
  const p = PANELS[id], Icon = ICON[id], lead = id === "owner";
  return (
    <Link href={`/${id}`} className={`group relative flex flex-col rounded-3xl p-6 transition duration-200 hover:-translate-y-1 motion-reduce:transform-none ${
      lead ? "bg-brand-950 text-white shadow-xl sm:col-span-2 lg:row-span-2 lg:p-8"
      : dark ? "bg-white/[0.06] text-white ring-1 ring-white/10 hover:bg-white/10"
      : "bg-white ring-1 ring-brand-950/10 hover:shadow-[0_24px_48px_-24px_rgba(2,44,34,0.35)]"}`}>
      <span className="flex items-start justify-between">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl ${lead ? "bg-[#f4b942] text-brand-950" : dark ? "bg-white/10 text-brand-200" : "bg-brand-50 text-brand-800"}`}><Icon aria-hidden /></span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors group-hover:border-[#f4b942] group-hover:bg-[#f4b942] group-hover:text-brand-950 ${lead || dark ? "border-white/20" : "border-brand-950/15"}`}><LuArrowUpRight aria-hidden /></span>
      </span>
      <span className={`mt-6 block font-semibold tracking-tight ${lead ? "text-3xl" : "text-lg"}`}>{p.name}</span>
      <span className={`mt-1.5 block text-sm leading-relaxed ${lead ? "text-brand-100" : dark ? "text-brand-100/75" : "text-slate-600"}`}>{p.blurb}</span>
      <span className={`mt-auto flex-wrap gap-1.5 pt-5 ${lead ? "flex" : "hidden sm:flex"}`}>
        {inside(id, lead ? 9 : 3).map((x) => <span key={x} className={`rounded-full px-2.5 py-1 text-xs ${lead || dark ? "bg-white/10 text-brand-50" : "bg-canvas text-slate-700"}`}>{x}</span>)}
      </span>
    </Link>
  );
}

export default function Home() {
  return (
    <div className="overflow-x-clip bg-white">
      {/* Smooth anchor scrolling, off for people who prefer less motion. */}
      <style>{"@media (prefers-reduced-motion: no-preference){html{scroll-behavior:smooth}}"}</style>
      <header className="sticky top-0 z-30 px-3 pt-3 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 rounded-full bg-brand-950/90 pl-6 pr-3 shadow-lg ring-1 ring-white/10 backdrop-blur-md">
          <Link href="/" className="leading-tight"><b className="block text-sm">Healthcare Revenue OS</b><span className="text-xs text-brand-200">by Web Leading India</span></Link>
          <nav aria-label="Main" className="hidden items-center gap-7 text-sm md:flex">
            {NAV.map(([href, label]) => <a key={href} href={href} className="text-brand-100 hover:text-white">{label}</a>)}
            <a href="#panels" className="rounded-full border border-white/30 px-4 py-2 font-medium hover:bg-white/10">Open demo</a>
          </nav>
          <details className="relative md:hidden">
            <summary aria-label="Menu" className="flex h-11 w-11 list-none items-center justify-center rounded-full border border-white/25 [&::-webkit-details-marker]:hidden"><LuMenu aria-hidden /></summary>
            <nav aria-label="Mobile" className="absolute right-0 z-20 mt-2 w-52 rounded-2xl bg-white p-2 text-ink shadow-xl">
              {NAV.map(([href, label]) => <a key={href} href={href} className="block rounded-xl px-3 py-3 text-sm hover:bg-brand-50">{label}</a>)}
            </nav>
          </details>
        </div>
      </header>

      <div className="-mt-19 bg-brand-950 bg-[radial-gradient(70%_60%_at_80%_20%,rgba(16,185,129,0.28),transparent)] pt-19 text-white">

        <section className={`${wrap} grid items-center gap-12 pb-20 pt-14 lg:grid-cols-[1.1fr_1fr] lg:pb-32 lg:pt-24`}>
          <div>
            <h1 className="text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl">Know which patients still need a call, and which bills are unpaid.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-brand-100">One workspace for clinics and hospitals to track enquiries, appointments, treatments and collections.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="#panels" className={primary}>Try the demo</a>
              <a href="#journey" className="inline-flex h-12 items-center justify-center rounded-full px-5 text-sm font-medium underline underline-offset-4">See how it works</a>
            </div>
          </div>
          <figure className="rounded-[2rem] bg-white p-5 text-ink shadow-[0_40px_80px_-20px_rgba(0,0,0,0.55)] ring-8 ring-white/10 sm:p-7">
            <figcaption className="flex items-baseline justify-between gap-3 border-b-2 border-brand-950 pb-3"><b>Today&apos;s money list</b><span className="text-xs text-slate-500">Sample data</span></figcaption>
            <ul>
              {REGISTER.map((r) => (
                <li key={r.who} className="flex items-center gap-3 border-b border-dashed border-slate-300 py-3.5">
                  <span aria-hidden className={`h-10 w-1.5 rounded-full ${r.due ? "bg-[#f4b942]" : "bg-brand-500"}`} />
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{r.who}</span><span className="block text-xs text-slate-500">{r.note}</span></span>
                  <span className={`text-sm font-semibold tabular-nums ${r.due ? "" : "text-brand-700"}`}>{r.amount}</span>
                </li>
              ))}
            </ul>
            <p className="flex items-baseline justify-between pt-4 text-sm">Waiting on action<b className="text-2xl tabular-nums">₹2,45,000</b></p>
          </figure>
        </section>
      </div>

      <main>
        <section id="journey" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <h2 className={`${h2} max-w-xl`}>From first enquiry to final payment</h2>
          <ol className="mt-10 grid gap-0 lg:grid-cols-5 lg:gap-6">
            {JOURNEY.map(([title, text], i) => (
              <li key={title} className="relative border-l-2 border-brand-200 pb-8 pl-7 last:pb-0 lg:border-l-0 lg:border-t-2 lg:pb-0 lg:pl-0 lg:pt-7">
                <span className="absolute -left-[17px] top-0 flex h-8 w-8 items-center justify-center rounded-full bg-brand-800 text-sm font-semibold text-white lg:-top-[17px] lg:left-0">{i + 1}</span>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className={`scroll-mt-20 ${wrap} pb-20 sm:pb-28`}>
          <h2 className={`${h2} max-w-xl`}>What your team gets</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-6">
            {FEATURES.map(([title, text], i) => {
              const Icon = [LuMessagesSquare, LuCalendarCheck, LuReceipt, LuChartColumn, LuGitBranch, LuShieldCheck][i];
              const wide = i === 0 || i === 3 || i === 5;
              return (
                <div key={title} className={`rounded-3xl p-6 sm:p-8 ${wide ? "md:col-span-4" : "md:col-span-2"} ${i === 0 ? "bg-brand-950 text-white" : i === 3 ? "bg-[#fdf1d6]" : "ring-1 ring-brand-950/10"}`}>
                  <Icon aria-hidden className={`text-2xl ${i === 0 ? "text-[#f4b942]" : "text-brand-700"}`} />
                  <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                  <p className={`mt-2 max-w-md text-sm leading-relaxed ${i === 0 ? "text-brand-100" : "text-slate-600"}`}>{text}</p>
                  {i === 0 && <ul className="mt-6 flex flex-wrap gap-2 text-xs">{["New", "Contacted", "Consultation", "Quoted", "Pending decision", "Converted"].map((x) => <li key={x} className="rounded-full border border-white/20 px-3 py-1.5">{x}</li>)}</ul>}
                  {i === 3 && <ul className="mt-6 grid grid-cols-3 gap-2 text-xs">{[["Invoiced", "h-full"], ["Collected", "h-2/3"], ["Outstanding", "h-1/3"]].map(([x, h]) => <li key={x}><span aria-hidden className="flex h-20 items-end"><span className={`w-full rounded-lg bg-brand-800 ${h}`} /></span><span className="mt-2 block">{x}</span></li>)}</ul>}
                </div>
              );
            })}
          </div>
        </section>

        <section id="panels" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
          <div className={wrap}>
            <h2 className={`${h2} max-w-2xl`}>Choose a role to explore</h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600">Each person gets a panel with only the pages their job needs. No sign-in is needed for the demo.</p>

            <h3 className="mb-4 mt-12 text-lg font-semibold">Clinic or hospital</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {["owner", "clinic", "branch", "reception", "counsellor", "doctor", "billing"].map((id) => <RoleCard key={id} id={id} />)}
              <div className="flex flex-col justify-end rounded-3xl border border-dashed border-brand-950/20 p-6 sm:col-span-2"><p className="text-sm leading-relaxed text-slate-600">Small clinic? Start with the owner, reception and doctor panels.</p></div>
            </div>

            <div className="mt-12 rounded-[2rem] bg-brand-950 p-4 sm:p-8">
              <div className="px-2 pb-6 pt-2 text-white sm:px-0 sm:pt-0"><h3 className="text-lg font-semibold">Platform team</h3><p className="mt-1 text-sm text-brand-200">For the company that runs the software.</p></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {["super-owner", "saas-admin", "support", "finance"].map((id) => <RoleCard key={id} id={id} dark />)}
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 py-20 sm:py-28">
          <div className={`${wrap} grid gap-8 lg:grid-cols-[1fr_2fr]`}>
            <h2 className={h2}>Common questions</h2>
            <div>
              {FAQ.map(([q, a]) => (
                <details key={q} className="group border-b border-brand-950/15">
                  <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">{q}<LuPlus aria-hidden className="shrink-0 transition-transform group-open:rotate-45" /></summary>
                  <p className="max-w-xl pb-5 text-sm leading-relaxed text-slate-600">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-brand-950 text-white">
        <div className={`${wrap} flex flex-col items-start gap-6 py-14 sm:flex-row sm:items-center sm:justify-between`}>
          <div><p className="text-2xl font-semibold tracking-tight">Recover More. Grow Smarter.</p><p className="mt-2 text-sm text-brand-200">© 2026 Web Leading India. Demo with fictional data.</p></div>
          <Link href="/owner" className={primary}>Open owner dashboard</Link>
        </div>
      </footer>
    </div>
  );
}
