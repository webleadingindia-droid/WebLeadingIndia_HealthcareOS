import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight, LuShieldCheck } from "react-icons/lu";
import { CtaBand, PageHero, Shot, btnGhost, btnPrimary, h2c, wrap, Eyebrow } from "@/components/site/ui";
import { SECURITY_ITEMS } from "@/data/marketing";

export const metadata: Metadata = {
  title: "Security and privacy · Healthcare Revenue OS",
  description: "How Healthcare Revenue OS separates each clinic's data, limits each role, protects files and keeps payments auditable.",
};

export default function Security() {
  return (
    <>
      <PageHero eyebrow="Security and privacy" title={<>Healthcare data needs <span className="text-[#f4b942]">more care</span> than ordinary business data</>}
        text="These protections are part of how the product is built. They are enforced in the database, so they hold even when someone bypasses the screens.">
        <Link href="/contact" className={btnPrimary}>Ask us about security<LuArrowRight aria-hidden /></Link>
        <Link href="/solutions" className={btnGhost}>See role boundaries</Link>
      </PageHero>

      <section className={`${wrap} py-16 sm:py-24`}>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.7fr]">
          <div><LuShieldCheck aria-hidden className="text-3xl text-brand-700" /><h2 className={`${h2c} mt-4 text-[1.75rem] sm:text-4xl`}>What protects your data</h2><p className="mt-4 max-w-sm text-slate-600">Ten protections you can rely on every day.</p></div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {SECURITY_ITEMS.map(([t, d], i) => (
              <li key={t} className="rounded-3xl p-6 ring-1 ring-brand-950/10">
                <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-800">{i + 1}</span>
                <h3 className="mt-3 font-semibold">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-canvas py-16 sm:py-24">
        <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <Eyebrow>Control for the owner</Eyebrow>
            <h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>You decide who sees which module</h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-600">Owners switch modules on or off for each role from the permissions page. Disable people who leave in one click, and reset passwords without email.</p>
          </div>
          <Shot name="permissions" alt="Role permissions screen" />
        </div>
      </section>

      <section className={`${wrap} py-16 sm:py-24`}>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl bg-brand-950 p-7 text-white sm:p-9">
            <h2 className="text-2xl font-semibold tracking-tight">Our approach to patient data</h2>
            <ul className="mt-5 space-y-3 text-sm leading-relaxed text-brand-100">
              <li>Our platform and support roles manage accounts, plans and tickets, not patient records.</li>
              <li>The sample-data screens on this website contain no real patient information.</li>
              <li>Please do not type patient details into the website contact form.</li>
            </ul>
          </div>
          <div className="rounded-3xl bg-[#fdf1d6] p-7 sm:p-9">
            <h2 className="text-2xl font-semibold tracking-tight">What we do not claim</h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-700">We do not claim any compliance certification on this page. Your own privacy policy, patient consent and legal obligations remain your responsibility, and we are happy to explain how the product's controls fit into them. Ask us for details on hosting and data location during your walkthrough.</p>
          </div>
        </div>
      </section>
      <CtaBand title="Questions about security?" text="Ask us during a walkthrough. We will show you the role boundaries and the audit trail on a live screen." />
    </>
  );
}
