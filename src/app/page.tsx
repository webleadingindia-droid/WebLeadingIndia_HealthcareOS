import Link from "next/link";
import type { Metadata } from "next";
import { LuArrowRight, LuBuilding2, LuCalendarCheck, LuChartColumn, LuGitBranch, LuMessagesSquare, LuReceipt, LuShieldCheck, LuUsers } from "react-icons/lu";
import { CheckList, CtaBand, Eyebrow, Faq, Shot, btnDark, btnGhost, btnPrimary, h2c, wrap, PageHero } from "@/components/site/ui";
import { SiteShell } from "@/components/site/shell";
import { HOME_FAQ, PLANS, ROLE_DETAIL, inr } from "@/data/marketing";

export const metadata: Metadata = {
  title: "Healthcare Revenue OS · Clinic management with lead management · WEB LEADING INDIA",
  description: "Track every enquiry, follow-up, appointment and payment in one workspace for clinics and hospitals. Recover More. Grow Smarter.",
};

const STAGES = ["New enquiry", "Contacted", "Consultation", "Quoted", "Pending decision", "Converted", "Lost, with reason"];
const MODULES = [
  [LuMessagesSquare, "Lead management", "Every enquiry gets an owner, a status and a next follow-up date. Duplicate phone numbers are caught.", "/features#leads"],
  [LuCalendarCheck, "Appointments", "Day, week and month calendar, doctor-wise booking and a check-in queue.", "/features#appointments"],
  [LuUsers, "Patients and treatment plans", "Move each case from interested to started or completed, or record why it was lost.", "/features#patients"],
  [LuReceipt, "Invoices and payments", "Discounts, tax, part payments, refunds, receipts and PDF invoices with your logo.", "/features#billing"],
  [LuGitBranch, "Branches and staff", "Each branch sees its own records. Counsellors see their own leads. Doctors see their own day.", "/features#team"],
  [LuChartColumn, "Reports", "Leads, conversions, collections and dues by date, with export.", "/features#reports"],
] as const;
const LEAKS = [
  ["Potential", "Value of enquiries still open"], ["Quoted", "Treatment estimates given"], ["Invoiced", "Bills raised"], ["Collected", "Money actually received"],
  ["Outstanding", "Invoiced but not yet paid"], ["Lost", "Closed enquiries, with the reason"], ["Recovered", "Received after the due date"],
];
const STEPS = [
  ["Capture", "Enquiries arrive from the website, ads, calls, walk-ins and referrals."],
  ["Follow up", "Counsellors call, message and record outcomes on a calendar."],
  ["Treat", "Appointments, check-in, consultation and treatment stages."],
  ["Bill", "Invoices with tax and discount; payments and refunds as a ledger."],
  ["Recover", "See quoted, unpaid and lost revenue, and act on it."],
];

export default function Home() {
  // The home page sits at src/app/page.tsx (outside the (site) group) so it replaces the older home page when a new copy of the project is unpacked over an old one.
  return (
    <SiteShell>
      <PageHero eyebrow="Clinic management with lead management" title={<>Recover More. <span className="text-[#f4b942]">Grow Smarter.</span></>}
        text="Healthcare Revenue OS follows every patient enquiry from the first call to the final payment, so your team knows who still needs a follow-up and which bills are unpaid."
        aside={<div className="relative"><Shot name="owner-dashboard" alt="Owner dashboard showing revenue, collections and leads" priority className="lg:rotate-[1.2deg]" /></div>}>
        <Link href="/contact" className={btnPrimary}>Request a walkthrough<LuArrowRight aria-hidden /></Link>
        <Link href="/pricing" className={btnGhost}>See pricing</Link>
      </PageHero>

      <section aria-label="Who it is for" className="border-b border-brand-950/10 bg-white">
        <p className={`${wrap} py-6 text-center text-sm text-slate-600`}>Made for IVF centres, eye, dental and skin clinics, diagnostic centres and multi-branch hospitals.</p>
      </section>

      <section className={`${wrap} py-20 sm:py-28`}>
        <Eyebrow>The whole journey</Eyebrow>
        <h2 className={`${h2c} max-w-2xl`}>From the first call to the final payment, in one place</h2>
        <ol className="mt-12 grid gap-4 md:grid-cols-5">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="relative rounded-3xl bg-canvas p-6 ring-1 ring-brand-950/5">
              <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-950 text-sm font-semibold text-[#f4b942]">{i + 1}</span>
              <h3 className="mt-4 text-lg font-semibold">{t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-2" aria-label="Lead stages">{STAGES.map((s, i) => <span key={s} className={`rounded-full px-3 py-1 text-xs font-medium ${i === 5 ? "bg-brand-700 text-white" : i === 6 ? "bg-red-100 text-red-700" : "bg-brand-50 text-brand-800"}`}>{s}</span>)}</div>
      </section>

      <section className="bg-canvas py-20 sm:py-28">
        <div className={wrap}>
          <Eyebrow>Everything your team needs</Eyebrow>
          <h2 className={`${h2c} max-w-2xl`}>One workspace for the front desk, the counsellor, the doctor and the accounts team</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(([Icon, title, text, href], i) => (
              <Link key={title} href={href} className={`group rounded-3xl p-6 transition-shadow hover:shadow-xl sm:p-7 ${i === 0 ? "bg-brand-950 text-white" : "bg-white ring-1 ring-brand-950/10"}`}>
                <Icon aria-hidden className={`text-2xl ${i === 0 ? "text-[#f4b942]" : "text-brand-700"}`} />
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                <p className={`mt-2 text-sm leading-relaxed ${i === 0 ? "text-brand-100" : "text-slate-600"}`}>{text}</p>
                <span className={`mt-4 inline-flex items-center gap-1 text-sm font-medium ${i === 0 ? "text-[#f4b942]" : "text-brand-700"}`}>Learn more<LuArrowRight aria-hidden className="transition-transform group-hover:translate-x-1" /></span>
              </Link>
            ))}
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <Shot name="leads" alt="Leads table with filters" />
            <Shot name="booking" alt="Appointment booking" />
          </div>
        </div>
      </section>

      <section className="bg-[#fdf1d6] py-20 sm:py-28">
        <div className={`${wrap} grid items-center gap-12 lg:grid-cols-[1fr_1.2fr]`}>
          <div>
            <Eyebrow>Revenue Intelligence</Eyebrow>
            <h2 className={h2c}>See where revenue is leaking</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-slate-700">Most clinics know what they billed. Few know what they quoted and never followed up, or what is stuck unpaid. Revenue Intelligence keeps these apart.</p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-700">Recovered revenue means money actually received after an invoice's due date. Changing a status never adds money.</p>
            <Link href="/features#revenue" className={`${btnDark} mt-7`}>How it works<LuArrowRight aria-hidden /></Link>
          </div>
          <div className="space-y-4">
            <Shot name="revenue-intelligence" alt="Revenue Intelligence dashboard" />
            <dl className="grid gap-3 sm:grid-cols-2">{LEAKS.slice(0, 4).map(([k, v]) => <div key={k} className="rounded-2xl bg-white p-4"><dt className="font-semibold">{k}</dt><dd className="mt-0.5 text-sm text-slate-600">{v}</dd></div>)}</dl>
          </div>
        </div>
      </section>

      <section className={`${wrap} py-20 sm:py-28`}>
        <Eyebrow>Seven roles</Eyebrow>
        <h2 className={`${h2c} max-w-2xl`}>Each person sees only what their job needs</h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-brand-950/10 ring-1 ring-brand-950/10 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_DETAIL.map((r) => <Link key={r.id} href={`/solutions#${r.id}`} className="bg-white p-6 hover:bg-brand-50"><h3 className="font-semibold">{r.name}</h3><p className="mt-1.5 text-sm leading-relaxed text-slate-600">{r.role}</p></Link>)}
          <div className="bg-brand-950 p-6 text-white"><LuBuilding2 aria-hidden className="text-xl text-[#f4b942]" /><h3 className="mt-2 font-semibold">Platform team</h3><p className="mt-1.5 text-sm leading-relaxed text-brand-100">Adds clinics, sets plans and limits, answers tickets. No patient records.</p></div>
        </div>
        <Link href="/solutions" className="mt-6 inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">See every role in detail<LuArrowRight aria-hidden /></Link>
      </section>

      <section className="bg-canvas py-20 sm:py-28">
        <div className={`${wrap} grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]`}>
          <div>
            <LuShieldCheck aria-hidden className="text-3xl text-brand-700" />
            <h2 className={`${h2c} mt-4`}>Built for patient trust</h2>
            <p className="mt-4 max-w-md text-slate-600">Healthcare data needs more care than ordinary business data. These protections are part of the product.</p>
            <div className="mt-6"><CheckList items={["Each clinic's data is separated by the database itself", "Role and branch limits are enforced, not just hidden", "Our support team does not see patient records", "Payments are an auditable ledger that cannot be edited"]} /></div>
            <Link href="/security" className="mt-7 inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">Read about security<LuArrowRight aria-hidden /></Link>
          </div>
          <Shot name="permissions" alt="Role permissions screen" />
        </div>
      </section>

      <section className={`${wrap} py-20 sm:py-28`}>
        <Eyebrow>Pricing</Eyebrow>
        <h2 className={`${h2c} max-w-2xl`}>Simple monthly plans that grow with you</h2>
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.key} className={`rounded-3xl p-7 ${p.popular ? "bg-brand-950 text-white" : "ring-1 ring-brand-950/10"}`}>
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-3 text-4xl font-semibold tracking-tight">{inr(p.price)}<span className={`text-sm font-normal ${p.popular ? "text-brand-200" : "text-slate-500"}`}> / month</span></p>
              <p className={`mt-2 text-sm ${p.popular ? "text-brand-100" : "text-slate-600"}`}>{p.users} users · {p.branches} {p.branches === 1 ? "branch" : "branches"} · {p.storageGb} GB</p>
              <p className={`mt-4 text-sm ${p.popular ? "text-brand-100" : "text-slate-600"}`}>{p.tagline}</p>
            </div>
          ))}
        </div>
        <Link href="/pricing" className={`${btnDark} mt-8`}>Compare plans in detail<LuArrowRight aria-hidden /></Link>
      </section>

      <section className="bg-canvas py-20 sm:py-28">
        <div className={`${wrap} grid gap-10 lg:grid-cols-[1fr_1.6fr]`}>
          <div><Eyebrow>Questions</Eyebrow><h2 className={h2c}>Quick answers</h2></div>
          <Faq items={HOME_FAQ} />
        </div>
      </section>

      <div className="pt-20 sm:pt-28"><CtaBand /></div>
    </SiteShell>
  );
}
