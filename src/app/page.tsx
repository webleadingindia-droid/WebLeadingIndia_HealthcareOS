import Link from "next/link";
import type { Metadata } from "next";
import { LuArrowRight, LuBuilding2, LuCalendarCheck, LuChartColumn, LuGitBranch, LuMenu, LuMessagesSquare, LuReceipt, LuShieldCheck, LuTrendingUp, LuUsers } from "react-icons/lu";
import { ContactForm } from "@/components/site/contact-form";

export const metadata: Metadata = {
  title: "Healthcare Revenue OS · Clinic management with lead management · WEB LEADING INDIA",
  description: "Track every enquiry, follow-up, appointment and payment in one workspace for clinics and hospitals. Recover More. Grow Smarter.",
};

const NAV = [["#product", "Product"], ["#revenue", "Revenue"], ["#teams", "Your team"], ["#security", "Security"], ["#contact", "Contact"]];
const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const h2 = "text-[2rem] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-5xl";
const primary = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#f4b942] px-6 text-sm font-semibold text-brand-950 transition-colors hover:bg-[#ffca5c]";
const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL, phone = process.env.NEXT_PUBLIC_CONTACT_PHONE;

const STAGES = ["New enquiry", "Contacted", "Consultation", "Quoted", "Pending decision", "Converted", "Lost, with reason"];
const MODULES = [
  [LuMessagesSquare, "Lead management", "Every enquiry from the website, ads, phone, walk-in or referral gets an owner, a status and a next follow-up date. Duplicates are caught by phone number."],
  [LuCalendarCheck, "Appointments", "Day, week and month calendar, doctor-wise booking without double booking, check-in queue and no-show tracking."],
  [LuUsers, "Patients and treatment plans", "Register patients from enquiries and move each case from interested to started or completed, or record why it was lost."],
  [LuReceipt, "Invoices and payments", "Discounts, tax, part payments, refunds, printable receipts and PDF invoices carrying your clinic's name and logo."],
  [LuGitBranch, "Branches and staff", "Each branch sees its own records. Counsellors see their own leads. Doctors see their own day."],
  [LuChartColumn, "Reports", "Date-filtered reports for leads, conversions, collections, outstanding dues and staff performance, with export."],
] as const;
const LEAKS = [
  ["Potential", "Value of enquiries still open"], ["Quoted", "Treatment estimates given to patients"], ["Invoiced", "Bills raised"], ["Collected", "Money actually received"],
  ["Outstanding", "Invoiced but not yet paid"], ["Lost", "Enquiries closed, with the reason"], ["Recovered", "Money received after the due date"],
];
const ROLES = [
  ["Owner and clinic admin", "The whole organisation: revenue, staff, branches, permissions and documents."],
  ["Branch manager", "One branch's pipeline, team performance and collections."],
  ["Receptionist", "New enquiries, patient registration, booking and check-in."],
  ["Counsellor", "Assigned leads, follow-up calendar and pending decisions."],
  ["Doctor", "Own appointments, assigned patients and service workflow."],
  ["Finance staff", "Invoices, payments, receipts and outstanding dues."],
];
const SAFE = [
  ["Every clinic's data is separate", "Records are isolated per organisation by the database itself, not only by the screens."],
  ["Role and branch limits are enforced", "A receptionist cannot read another branch's leads even by calling the service directly."],
  ["Support staff do not see patient data", "Our support and platform roles can manage accounts and tickets, not patient records."],
  ["Payments are an auditable record", "Payments and refunds cannot be edited or deleted, and recovered revenue comes from recorded payments, never from a status change."],
  ["Private files and automatic sign-out", "Documents live in private storage, and idle sessions on shared computers end after 30 minutes."],
];

export default function Home() {
  return (
    <div className="overflow-x-clip bg-white">
      <style>{"@media (prefers-reduced-motion: no-preference){html{scroll-behavior:smooth}}"}</style>
      <header className="sticky top-0 z-30 px-3 pt-3 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 rounded-full bg-brand-950/90 pl-5 pr-3 shadow-lg ring-1 ring-white/10 backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5 leading-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f4b942] text-brand-950"><LuTrendingUp aria-hidden /></span>
            <span><b className="block text-sm">Healthcare Revenue OS</b><span className="text-[11px] text-brand-200">by Web Leading India</span></span>
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-7 text-sm md:flex">
            {NAV.map(([href, label]) => <a key={href} href={href} className="text-brand-100 hover:text-white">{label}</a>)}
            <Link href="/login" className="rounded-full border border-white/30 px-4 py-2 font-medium hover:bg-white/10">Sign in</Link>
          </nav>
          <details className="relative md:hidden">
            <summary aria-label="Menu" className="flex h-11 w-11 list-none items-center justify-center rounded-full border border-white/25 [&::-webkit-details-marker]:hidden"><LuMenu aria-hidden /></summary>
            <nav aria-label="Mobile" className="absolute right-0 z-20 mt-2 w-52 rounded-2xl bg-white p-2 text-ink shadow-xl">
              {NAV.map(([href, label]) => <a key={href} href={href} className="block rounded-xl px-3 py-3 text-sm hover:bg-brand-50">{label}</a>)}
              <Link href="/login" className="block rounded-xl px-3 py-3 text-sm font-semibold hover:bg-brand-50">Sign in</Link>
            </nav>
          </details>
        </div>
      </header>

      <div className="-mt-19 bg-brand-950 bg-[radial-gradient(70%_60%_at_80%_20%,rgba(16,185,129,0.28),transparent)] pt-19 text-white">
        <section className={`${wrap} grid items-center gap-12 pb-20 pt-14 lg:grid-cols-[1.15fr_1fr] lg:pb-32 lg:pt-24`}>
          <div>
            <p className="mb-5 inline-block rounded-full border border-white/20 px-3 py-1 text-xs tracking-wide text-brand-100">Clinic management with lead management</p>
            <h1 className="text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl">Recover More. <span className="text-[#f4b942]">Grow Smarter.</span></h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-brand-100">Healthcare Revenue OS follows every patient enquiry from the first call to the final payment, so your team knows who still needs a follow-up and which bills are unpaid.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="#contact" className={primary}>Request a walkthrough<LuArrowRight aria-hidden /></a>
              <Link href="/login" className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-6 text-sm font-medium hover:bg-white/10">Sign in</Link>
            </div>
            <p className="mt-5 text-sm text-brand-200">For IVF centres, eye, dental and skin clinics, diagnostic centres and multi-branch hospitals.</p>
          </div>
          <figure aria-label="The patient journey" className="rounded-[2rem] bg-white p-6 text-ink shadow-[0_40px_80px_-20px_rgba(0,0,0,0.55)] ring-8 ring-white/10 sm:p-8">
            <figcaption className="border-b-2 border-brand-950 pb-3 font-semibold">From enquiry to payment</figcaption>
            <ol className="mt-4 space-y-2.5">
              {STAGES.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-sm">
                  <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i === 5 ? "bg-brand-700 text-white" : i === 6 ? "bg-red-100 text-red-700" : "bg-brand-50 text-brand-800"}`}>{i + 1}</span>
                  <span className="flex-1 border-b border-dashed border-slate-300 pb-2.5">{s}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 rounded-xl bg-[#fdf1d6] p-3 text-sm">Each stage has an owner, a date and a record of what happened.</p>
          </figure>
        </section>
      </div>

      <main>
        <section id="product" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <h2 className={`${h2} max-w-2xl`}>One workspace for the front desk, the counsellor, the doctor and the accounts team</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(([Icon, title, text], i) => (
              <div key={title} className={`rounded-3xl p-6 sm:p-7 ${i === 0 ? "bg-brand-950 text-white lg:row-span-1" : "ring-1 ring-brand-950/10"}`}>
                <Icon aria-hidden className={`text-2xl ${i === 0 ? "text-[#f4b942]" : "text-brand-700"}`} />
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                <p className={`mt-2 text-sm leading-relaxed ${i === 0 ? "text-brand-100" : "text-slate-600"}`}>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="revenue" className="scroll-mt-20 bg-[#fdf1d6] py-20 sm:py-28">
          <div className={`${wrap} grid gap-12 lg:grid-cols-[1fr_1.2fr]`}>
            <div>
              <h2 className={h2}>See where revenue is leaking</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-slate-700">Most clinics know what they billed. Few know what they quoted and never followed up, or what is stuck unpaid. Revenue Intelligence keeps these apart.</p>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-700">Recovered revenue means money actually received after an invoice's due date. Changing a status never adds money.</p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {LEAKS.map(([k, v]) => <div key={k} className="rounded-2xl bg-white p-5"><dt className="font-semibold">{k}</dt><dd className="mt-1 text-sm text-slate-600">{v}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="teams" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <h2 className={`${h2} max-w-2xl`}>Each person sees only what their job needs</h2>
          <div className="mt-12 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <div className="grid gap-px overflow-hidden rounded-3xl bg-brand-950/10 ring-1 ring-brand-950/10 sm:grid-cols-2">
              {ROLES.map(([t, d]) => <div key={t} className="bg-white p-6"><h3 className="font-semibold">{t}</h3><p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p></div>)}
            </div>
            <div className="rounded-3xl bg-brand-950 p-7 text-white">
              <LuBuilding2 aria-hidden className="text-2xl text-[#f4b942]" />
              <h3 className="mt-5 text-xl font-semibold">Run it as a platform</h3>
              <p className="mt-2 text-sm leading-relaxed text-brand-100">For the team that provides the software: add clinics, set plans and limits, create logins, track subscriptions and answer support tickets, without access to patient records.</p>
            </div>
          </div>
        </section>

        <section id="security" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
          <div className={`${wrap} grid gap-10 lg:grid-cols-[1fr_1.6fr]`}>
            <div><LuShieldCheck aria-hidden className="text-3xl text-brand-700" /><h2 className={`${h2} mt-4`}>Built for patient trust</h2><p className="mt-4 max-w-sm text-slate-600">Healthcare data needs more care than ordinary business data. These protections are part of the product.</p></div>
            <ul className="divide-y divide-brand-950/10 rounded-3xl bg-white ring-1 ring-brand-950/10">
              {SAFE.map(([t, d]) => <li key={t} className="p-5 sm:p-6"><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">{d}</p></li>)}
            </ul>
          </div>
        </section>

        <section id="contact" className="scroll-mt-20 py-20 sm:py-28">
          <div className={`${wrap} grid gap-12 lg:grid-cols-[1fr_1.3fr]`}>
            <div>
              <h2 className={h2}>See it with your own workflow</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-slate-600">Tell us about your clinic. We will call to understand how enquiries and payments work today, and show you how it would run in Healthcare Revenue OS.</p>
              {(email || phone) && <p className="mt-6 text-sm text-slate-700">{phone && <>Call <a className="font-semibold underline" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></>}{phone && email && " · "}{email && <>Write to <a className="font-semibold underline" href={`mailto:${email}`}>{email}</a></>}</p>}
              <p className="mt-6 text-sm text-slate-500">Already a customer? <Link href="/login" className="font-semibold text-brand-700 underline">Sign in</Link></p>
            </div>
            <div className="rounded-3xl bg-white p-6 shadow-[0_24px_60px_-30px_rgba(2,44,34,0.4)] ring-1 ring-brand-950/10 sm:p-8"><ContactForm /></div>
          </div>
        </section>
      </main>

      <footer className="bg-brand-950 text-white">
        <div className={`${wrap} flex flex-col items-start gap-6 py-14 sm:flex-row sm:items-center sm:justify-between`}>
          <div><p className="text-2xl font-semibold tracking-tight">Recover More. Grow Smarter.</p><p className="mt-2 text-sm text-brand-200">© 2026 Web Leading India · Healthcare Revenue OS</p></div>
          <Link href="/login" className={primary}>Sign in</Link>
        </div>
      </footer>
    </div>
  );
}
