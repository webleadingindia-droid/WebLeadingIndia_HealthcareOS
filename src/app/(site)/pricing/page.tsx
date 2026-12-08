import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight, LuCheck, LuMinus } from "react-icons/lu";
import { CheckList, CtaBand, Eyebrow, Faq, PageHero, btnGhost, btnPrimary, h2c, wrap } from "@/components/site/ui";
import { COMPARE, PLANS, PRICING_FAQ, inr, type Cell } from "@/data/marketing";

export const metadata: Metadata = {
  title: "Pricing · Healthcare Revenue OS",
  description: "Starter ₹2,999, Growth ₹7,999 and Enterprise ₹19,999 per month. Compare users, branches, storage and modules, and read how trials, limits and renewals work.",
};

function Mark({ v }: { v: Cell }) {
  if (v === true) return <><LuCheck aria-hidden className="mx-auto text-lg text-brand-700" /><span className="sr-only">Included</span></>;
  if (v === false) return <><LuMinus aria-hidden className="mx-auto text-lg text-slate-300" /><span className="sr-only">Not included</span></>;
  return <span className="font-medium">{v}</span>;
}

const RULES = [
  ["14-day trial", "A new organisation starts on a trial so the team can try the real workflow before choosing a plan."],
  ["Limits that are enforced", "Users, branches and storage stop at your plan's limit. You see a warning at 80% so there are no surprises."],
  ["Upgrade any time", "Ask from Help and Support inside the app. Our team changes the plan and the new limits and modules apply immediately."],
  ["Renewal extends validity", "When your payment is recorded, your validity is extended by one month. Renewal status and expiry are always visible on your Subscription page."],
] as const;

export default function Pricing() {
  return (
    <>
      <PageHero eyebrow="Pricing" title={<>Simple monthly plans. <span className="text-[#f4b942]">No per-patient charges.</span></>}
        text="Pick the plan that matches your team size and branches. Every plan includes the full patient journey; higher plans add billing, revenue analytics and advanced reports.">
        <Link href="/contact" className={btnPrimary}>Start a 14-day trial<LuArrowRight aria-hidden /></Link>
        <a href="#compare" className={btnGhost}>Compare all features</a>
      </PageHero>

      <section className={`${wrap} -mt-10 pb-20 sm:pb-28`} aria-label="Plans">
        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => (
            <article key={p.key} className={`relative flex flex-col rounded-[2rem] p-7 sm:p-8 ${p.popular ? "bg-brand-950 text-white shadow-[0_40px_80px_-30px_rgba(2,44,34,0.7)] lg:-translate-y-3" : "bg-white shadow-[0_24px_60px_-35px_rgba(2,44,34,0.5)] ring-1 ring-brand-950/10"}`}>
              {p.popular && <span className="absolute right-6 top-6 rounded-full bg-[#f4b942] px-3 py-1 text-xs font-semibold text-brand-950">Most popular</span>}
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <p className={`mt-1 text-sm ${p.popular ? "text-brand-200" : "text-slate-500"}`}>{p.best}</p>
              <p className="mt-6 text-5xl font-semibold tracking-tight">{inr(p.price)}<span className={`text-base font-normal ${p.popular ? "text-brand-200" : "text-slate-500"}`}> / month</span></p>
              <p className={`mt-3 text-sm leading-relaxed ${p.popular ? "text-brand-100" : "text-slate-600"}`}>{p.tagline}</p>
              <dl className={`mt-6 grid grid-cols-3 gap-2 rounded-2xl p-4 text-center ${p.popular ? "bg-white/10" : "bg-canvas"}`}>
                <div><dd className="text-xl font-semibold">{p.users}</dd><dt className={`text-xs ${p.popular ? "text-brand-200" : "text-slate-500"}`}>users</dt></div>
                <div><dd className="text-xl font-semibold">{p.branches}</dd><dt className={`text-xs ${p.popular ? "text-brand-200" : "text-slate-500"}`}>{p.branches === 1 ? "branch" : "branches"}</dt></div>
                <div><dd className="text-xl font-semibold">{p.storageGb} GB</dd><dt className={`text-xs ${p.popular ? "text-brand-200" : "text-slate-500"}`}>storage</dt></div>
              </dl>
              <div className="mt-6 flex-1"><CheckList dark={p.popular} items={p.extras} /></div>
              <Link href="/contact" className={`mt-8 w-full ${p.popular ? btnPrimary : "inline-flex h-12 items-center justify-center rounded-full bg-brand-950 px-6 text-sm font-semibold text-white hover:bg-brand-900"}`}>Choose {p.name}</Link>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">Prices are monthly amounts in Indian rupees; applicable taxes are added on your invoice. Need more users, branches or storage? <Link href="/contact" className="font-medium text-brand-700 underline">Ask for custom limits</Link>.</p>
      </section>

      <section id="compare" className="scroll-mt-24 bg-canvas py-20 sm:py-28">
        <div className={wrap}>
          <Eyebrow>Compare plans</Eyebrow>
          <h2 className={`${h2c} max-w-2xl text-[1.75rem] sm:text-4xl`}>Exactly what is in each plan</h2>
          <div className="relative mt-10 overflow-x-auto rounded-3xl bg-white ring-1 ring-brand-950/10">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-brand-950/10">
                  <th scope="col" className="p-4 sm:p-5"><span className="sr-only">Feature</span></th>
                  {PLANS.map((p) => <th key={p.key} scope="col" className={`p-4 text-center sm:p-5 ${p.popular ? "bg-brand-50" : ""}`}><span className="block text-base font-semibold">{p.name}</span><span className="block font-normal text-slate-500">{inr(p.price)} / month</span></th>)}
                </tr>
              </thead>
              {COMPARE.map((g) => (
                <tbody key={g.group}>
                  <tr><th colSpan={4} scope="colgroup" className="bg-brand-950 px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-brand-100 sm:px-5">{g.group}</th></tr>
                  {g.rows.map(([label, a, b, c]) => (
                    <tr key={label} className="border-b border-brand-950/5 last:border-0">
                      <th scope="row" className="p-4 font-normal text-slate-700 sm:px-5">{label}</th>
                      {[a, b, c].map((v, i) => <td key={i} className={`p-4 text-center ${i === 1 ? "bg-brand-50/60" : ""}`}><Mark v={v} /></td>)}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      <section className={`${wrap} py-20 sm:py-28`}>
        <Eyebrow>How plans work</Eyebrow>
        <h2 className={`${h2c} max-w-2xl text-[1.75rem] sm:text-4xl`}>Trial, limits, upgrades and renewals</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {RULES.map(([t, d]) => <div key={t} className="rounded-3xl p-6 ring-1 ring-brand-950/10 sm:p-7"><h3 className="text-lg font-semibold">{t}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{d}</p></div>)}
        </div>
      </section>

      <section className="bg-brand-950 py-16 text-white sm:py-20">
        <div className={`${wrap} grid gap-10 lg:grid-cols-2`}>
          <div>
            <h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>Every plan includes</h2>
            <p className="mt-4 text-brand-100">The essentials of running a clinic safely come with every plan, not as extras.</p>
          </div>
          <CheckList dark items={["Seven role panels with branch-level separation", "Separate, protected data for your organisation", "Your clinic's name and logo across the workspace", "Private document storage within your limit", "Support tickets to our team from inside the app", "Notifications, tasks and a dashboard for each role"]} />
        </div>
      </section>

      <section id="faq" className={`${wrap} scroll-mt-24 py-20 sm:py-28`}>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.7fr]">
          <div><Eyebrow>Questions</Eyebrow><h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>Pricing questions, answered plainly</h2></div>
          <Faq items={PRICING_FAQ} />
        </div>
      </section>
      <CtaBand title="Not sure which plan fits?" text="Tell us your team size, branches and how you bill today. We will suggest a plan and walk you through it." />
    </>
  );
}
