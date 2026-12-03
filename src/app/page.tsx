import Link from "next/link";
import { LuChevronRight, LuMenu, LuPlus } from "react-icons/lu";
import { PANELS } from "@/data/panels";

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
const h2 = "text-3xl font-semibold leading-tight tracking-tight sm:text-4xl";
const primary = "inline-flex h-12 items-center justify-center gap-1.5 rounded-full bg-[#f4b942] px-6 text-sm font-semibold text-brand-950 hover:bg-[#ffca5c]";

function Roles({ area, title, note }: { area: "platform" | "org"; title: string; note: string }) {
  return (
    <div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{note}</p>
      <ul className="mt-4 border-t border-brand-950/15">
        {Object.entries(PANELS).filter(([, p]) => p.area === area).map(([key, p]) => (
          <li key={key} className="border-b border-brand-950/15">
            <Link href={`/${key}`} className="group flex min-h-16 items-center gap-3 py-3 hover:bg-brand-50">
              <span className="flex-1"><span className="block font-semibold">{p.name}</span><span className="block text-sm text-slate-600">{p.blurb}</span></span>
              <LuChevronRight aria-hidden className="shrink-0 text-brand-700 transition-transform group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Home() {
  return (
    <div className="overflow-x-clip bg-white">
      <div className="bg-brand-950 text-white">
        <header className={`${wrap} flex h-18 items-center justify-between gap-4`}>
          <Link href="/" className="leading-tight"><b className="block text-sm">Healthcare Revenue OS</b><span className="text-xs text-brand-200">by Web Leading India</span></Link>
          <nav aria-label="Main" className="hidden items-center gap-7 text-sm md:flex">
            {NAV.map(([href, label]) => <a key={href} href={href} className="text-brand-100 hover:text-white">{label}</a>)}
            <a href="#panels" className="rounded-full border border-white/30 px-4 py-2 font-medium hover:bg-white/10">Open demo</a>
          </nav>
          <details className="relative md:hidden">
            <summary aria-label="Menu" className="flex h-11 w-11 list-none items-center justify-center rounded-full border border-white/25 [&::-webkit-details-marker]:hidden"><LuMenu /></summary>
            <nav aria-label="Mobile" className="absolute right-0 z-20 mt-2 w-52 rounded-2xl bg-white p-2 text-ink shadow-xl">
              {NAV.map(([href, label]) => <a key={href} href={href} className="block rounded-xl px-3 py-3 text-sm hover:bg-brand-50">{label}</a>)}
            </nav>
          </details>
        </header>

        <section className={`${wrap} grid items-center gap-12 pb-16 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-16`}>
          <div>
            <h1 className="text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">Know which patients still need a call, and which bills are unpaid.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-brand-100">One workspace for clinics and hospitals to track enquiries, appointments, treatments and collections.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="#panels" className={primary}>Try the demo</a>
              <a href="#journey" className="inline-flex h-12 items-center justify-center rounded-full px-5 text-sm font-medium underline underline-offset-4">See how it works</a>
            </div>
          </div>
          <figure className="rounded-3xl bg-white p-5 text-ink shadow-2xl sm:p-7 lg:rotate-1">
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
        <section id="journey" className={`${wrap} py-16 sm:py-24`}>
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

        <section id="features" className="bg-canvas py-16 sm:py-24">
          <div className={`${wrap} grid gap-10 lg:grid-cols-[1fr_2fr]`}>
            <h2 className={h2}>What your team gets</h2>
            <dl className="grid gap-x-10 sm:grid-cols-2">
              {FEATURES.map(([title, text]) => <div key={title} className="border-t border-brand-950/15 py-5"><dt className="font-semibold">{title}</dt><dd className="mt-2 text-sm leading-relaxed text-slate-600">{text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="panels" className={`${wrap} py-16 sm:py-24`}>
          <h2 className={h2}>Choose a role to explore</h2>
          <p className="mt-3 max-w-xl text-slate-600">Each person gets a panel with only the pages their job needs. No sign-in is needed for the demo.</p>
          <div className="mt-10 grid gap-12 lg:grid-cols-2">
            <Roles area="org" title="Clinic or hospital" note="For the owner and staff of a healthcare organisation." />
            <Roles area="platform" title="Platform team" note="For the company that runs the software." />
          </div>
        </section>

        <section id="faq" className="bg-canvas py-16 sm:py-24">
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