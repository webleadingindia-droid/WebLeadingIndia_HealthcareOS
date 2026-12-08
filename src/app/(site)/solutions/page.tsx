import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight, LuBuilding2, LuCheck, LuX } from "react-icons/lu";
import { SubNav } from "@/components/site/subnav";
import { CtaBand, Eyebrow, PageHero, Shot, btnGhost, btnPrimary, h2c, wrap } from "@/components/site/ui";
import { CLINIC_TYPES, ROLE_DETAIL } from "@/data/marketing";

export const metadata: Metadata = {
  title: "Solutions by role and clinic type · Healthcare Revenue OS",
  description: "See what the owner, clinic admin, branch manager, receptionist, counsellor, doctor and finance staff can do, and what each of them cannot see.",
};

export default function Solutions() {
  return (
    <>
      <PageHero eyebrow="Solutions" title={<>A screen for every role, and <span className="text-[#f4b942]">nothing extra</span></>}
        text="Seven roles inside your clinic or hospital, each with its own panel, its own data and its own limits. Here is what every one of them does.">
        <Link href="/contact" className={btnPrimary}>Request a walkthrough<LuArrowRight aria-hidden /></Link>
        <Link href="/how-it-works" className={btnGhost}>How it works</Link>
      </PageHero>

      <SubNav label="Roles" items={[...ROLE_DETAIL.map((r): [string, string] => [r.id, r.name]), ["platform", "Platform team"], ["types", "By clinic type"]]} />

      {ROLE_DETAIL.map((r, i) => (
        <section key={r.id} id={r.id} className={`scroll-mt-32 py-16 sm:py-24 ${i % 2 ? "bg-canvas" : "bg-white"}`}>
          <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
            <div className={i % 2 ? "lg:order-2" : ""}>
              <Eyebrow>{r.role}</Eyebrow>
              <h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>{r.name}</h2>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-widest text-brand-800">What they do</h3>
              <ul className="mt-3 space-y-2.5">{r.does.map((t) => <li key={t} className="flex gap-3 text-[0.95rem] leading-relaxed text-slate-700"><span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white"><LuCheck className="text-xs" /></span>{t}</li>)}</ul>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-widest text-red-700">Boundaries</h3>
              <ul className="mt-3 space-y-2.5">{r.limits.map((t) => <li key={t} className="flex gap-3 text-[0.95rem] leading-relaxed text-slate-700"><span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700"><LuX className="text-xs" /></span>{t}</li>)}</ul>
            </div>
            <div className={i % 2 ? "lg:order-1" : ""}><Shot name={r.img} alt={r.alt} /></div>
          </div>
        </section>
      ))}

      <section id="platform" className="scroll-mt-32 bg-brand-950 py-16 text-white sm:py-24">
        <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <LuBuilding2 aria-hidden className="text-3xl text-[#f4b942]" />
            <h2 className={`${h2c} mt-4 text-[1.75rem] sm:text-4xl`}>For the team that provides the software</h2>
            <p className="mt-4 text-lg leading-relaxed text-brand-100">Four platform roles run the service behind the scenes: Super Owner, SaaS Admin, Support Admin and Finance Admin.</p>
            <ul className="mt-6 space-y-3 text-[0.95rem] leading-relaxed text-brand-100">
              <li><b className="text-white">Super Owner</b>: whole-platform control, plans, platform revenue and audit.</li>
              <li><b className="text-white">SaaS Admin</b>: onboards clinics, sets plans, limits and features, monitors usage.</li>
              <li><b className="text-white">Support Admin</b>: tickets and resolutions, without patient data.</li>
              <li><b className="text-white">Finance Admin</b>: subscription charges, collections and refunds.</li>
            </ul>
            <p className="mt-6 rounded-2xl bg-white/10 p-4 text-sm text-brand-100">None of the platform roles can read your leads, patients, invoices or payments.</p>
          </div>
          <div className="grid gap-4"><Shot name="platform-orgs" alt="Platform organisations list" /></div>
        </div>
      </section>

      <section id="types" className={`${wrap} scroll-mt-32 py-16 sm:py-24`}>
        <Eyebrow>By clinic type</Eyebrow>
        <h2 className={`${h2c} max-w-2xl text-[1.75rem] sm:text-4xl`}>Built for how healthcare practices actually work</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CLINIC_TYPES.map(([t, d]) => <div key={t} className="rounded-3xl p-6 ring-1 ring-brand-950/10"><h3 className="text-lg font-semibold">{t}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{d}</p></div>)}
        </div>
      </section>
      <CtaBand />
    </>
  );
}
