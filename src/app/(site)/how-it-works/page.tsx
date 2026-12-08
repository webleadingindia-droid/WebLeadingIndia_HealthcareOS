import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import { CheckList, CtaBand, Eyebrow, PageHero, Shot, btnGhost, btnPrimary, h2c, wrap } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "How it works · Healthcare Revenue OS",
  description: "How a clinic starts with Healthcare Revenue OS, and how an enquiry becomes a payment, step by step.",
};

const START = [
  ["We set up your organisation", "Our team creates your clinic or hospital, picks your plan and gives you a 14-day trial. You receive an owner Login ID and a temporary password."],
  ["You sign in and set a password", "On first sign-in the system asks for a new password. Then you land on the owner dashboard."],
  ["You make it yours", "Add your logo, address, services and prices, and create your branches."],
  ["You add your team", "Create logins for each person with a role and branch. No email is needed; share the temporary password safely."],
  ["You decide who sees what", "Use the permissions page to switch modules on or off for each role."],
] as const;

const JOURNEY = [
  { n: "1", t: "Enquiry comes in", who: "Receptionist or Counsellor", img: "new-enquiry", alt: "New enquiry form", text: "A lead is created with name, phone, source, service and branch. A duplicate phone number is stopped, so the same patient is not chased twice." },
  { n: "2", t: "Counsellor follows up", who: "Counsellor", img: "followup-calendar", alt: "Follow-up calendar", text: "Calls, WhatsApp messages, emails and visits are planned on a calendar and the outcome is written down after each one." },
  { n: "3", t: "Appointment and check-in", who: "Receptionist", img: "check-in", alt: "Check-in queue", text: "The patient is booked with a doctor and checked in on arrival. No-shows are recorded." },
  { n: "4", t: "Consultation and treatment stage", who: "Doctor", img: "doctor-workflow", alt: "Doctor service workflow", text: "The doctor marks the consultation done and moves the treatment plan forward." },
  { n: "5", t: "Quote and decision", who: "Counsellor", img: "pending-decisions", alt: "Pending decisions list", text: "The quote is recorded. Patients who are still thinking appear under Pending Decisions until they convert or are marked lost with a reason." },
  { n: "6", t: "Invoice", who: "Finance Staff", img: "create-invoice", alt: "Create invoice", text: "An invoice is created with service, discount and tax. The number is assigned automatically." },
  { n: "7", t: "Payment", who: "Finance Staff", img: "record-payment", alt: "Record payment", text: "Payments and refunds are recorded against the invoice. Overpayment is blocked, and a recorded payment cannot be changed." },
  { n: "8", t: "Revenue view", who: "Owner", img: "revenue-intelligence", alt: "Revenue Intelligence", text: "The owner sees what was quoted, invoiced, collected, outstanding, lost and recovered, and where to act next." },
] as const;

export default function HowItWorks() {
  return (
    <>
      <PageHero eyebrow="How it works" title={<>From sign-up to <span className="text-[#f4b942]">first payment recorded</span></>}
        text="First, how a clinic gets started. Then how one patient moves through the workspace, and who does what at each step.">
        <Link href="/contact" className={btnPrimary}>Request a walkthrough<LuArrowRight aria-hidden /></Link>
        <Link href="/features" className={btnGhost}>See all features</Link>
      </PageHero>

      <section className={`${wrap} py-16 sm:py-24`}>
        <Eyebrow>Getting started</Eyebrow>
        <h2 className={`${h2c} max-w-2xl text-[1.75rem] sm:text-4xl`}>Five steps to a working clinic</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {START.map(([t, d], i) => (
            <li key={t} className="rounded-3xl bg-canvas p-6 ring-1 ring-brand-950/5">
              <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-950 text-sm font-semibold text-[#f4b942]">{i + 1}</span>
              <h3 className="mt-4 font-semibold">{t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 grid gap-4 md:grid-cols-2"><Shot name="staff" alt="Adding staff with login ID and password" /><Shot name="branding" alt="Organisation settings and logo" /></div>
      </section>

      <section className="bg-canvas py-16 sm:py-24">
        <div className={wrap}>
          <Eyebrow>One patient, start to finish</Eyebrow>
          <h2 className={`${h2c} max-w-2xl text-[1.75rem] sm:text-4xl`}>The patient journey, step by step</h2>
          <div className="mt-12 space-y-16 sm:space-y-24">
            {JOURNEY.map((s, i) => (
              <div key={s.n} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
                <div className={i % 2 ? "lg:order-2" : ""}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-950 text-lg font-semibold text-[#f4b942]">{s.n}</span>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight">{s.t}</h3>
                  <p className="mt-1 text-sm font-medium text-brand-800">Done by: {s.who}</p>
                  <p className="mt-3 text-lg leading-relaxed text-slate-600">{s.text}</p>
                </div>
                <div className={i % 2 ? "lg:order-1" : ""}><Shot name={s.img} alt={s.alt} /></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${wrap} py-16 sm:py-24`}>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <Eyebrow>The rule behind the numbers</Eyebrow>
            <h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>Revenue is counted when money is received</h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-600">Moving a lead to Converted or an invoice to Paid does not by itself create revenue. Recovery is calculated from payments that were recorded against invoices, and those records cannot be changed afterwards.</p>
          </div>
          <div className="rounded-3xl bg-brand-950 p-7 text-white sm:p-9">
            <h3 className="text-lg font-semibold">What that gives you</h3>
            <div className="mt-4"><CheckList dark items={["A history you can audit, payment by payment", "Recovered revenue that comes only from recorded payments", "No quiet edits to old payments", "Refunds shown as their own entries, not by rewriting history"]} /></div>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
