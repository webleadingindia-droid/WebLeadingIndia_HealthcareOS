import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import { SubNav } from "@/components/site/subnav";
import { CheckList, CtaBand, Eyebrow, PageHero, Shot, btnGhost, btnPrimary, h2c, wrap } from "@/components/site/ui";
import { FEATURE_BLOCKS } from "@/data/marketing";

export const metadata: Metadata = {
  title: "Features · Healthcare Revenue OS",
  description: "Lead management, follow-ups, appointments, treatment plans, invoices, payments, Revenue Intelligence, reports and role permissions for clinics and hospitals.",
};

export default function Features() {
  return (
    <>
      <PageHero eyebrow="Features" title={<>Everything between the first enquiry and the <span className="text-[#f4b942]">final payment</span></>}
        text="Ten parts of one workspace, each shown below with real screens from the product. Pick the ones you need; your plan decides which are switched on.">
        <Link href="/contact" className={btnPrimary}>Request a walkthrough<LuArrowRight aria-hidden /></Link>
        <Link href="/pricing" className={btnGhost}>See pricing</Link>
      </PageHero>

      <SubNav label="Feature index" items={FEATURE_BLOCKS.map((f) => [f.id, f.tag])} />

      {FEATURE_BLOCKS.map((f, i) => (
        <section key={f.id} id={f.id} className={`scroll-mt-32 py-16 sm:py-24 ${i % 2 ? "bg-canvas" : "bg-white"}`}>
          <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
            <div className={i % 2 ? "lg:order-2" : ""}>
              <Eyebrow>{f.tag}</Eyebrow>
              <h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>{f.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-slate-600">{f.text}</p>
              <div className="mt-6"><CheckList items={f.points} /></div>
            </div>
            <div className={i % 2 ? "lg:order-1" : ""}><Shot name={f.img} alt={f.alt} /></div>
          </div>
        </section>
      ))}

      <section className={`${wrap} py-16 sm:py-24`}>
        <Eyebrow>Plans</Eyebrow>
        <h2 className={`${h2c} max-w-2xl text-[1.75rem] sm:text-4xl`}>Not every clinic needs every module</h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">Starter covers leads, follow-ups and appointments. Growth adds invoicing and Revenue Intelligence. Enterprise adds the report builder and financial reports. See exactly what each plan includes.</p>
        <Link href="/pricing" className={`${btnPrimary} mt-6`}>Compare plans<LuArrowRight aria-hidden /></Link>
      </section>
      <CtaBand />
    </>
  );
}
