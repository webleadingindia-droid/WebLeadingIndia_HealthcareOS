import type { Metadata } from "next";
import Link from "next/link";
import { LuCalendarCheck, LuMail, LuPhone, LuUsers } from "react-icons/lu";
import { ContactForm } from "@/components/site/contact-form";
import { Eyebrow, PageHero, h2c, wrap } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Contact and walkthrough · Healthcare Revenue OS",
  description: "Request a walkthrough of Healthcare Revenue OS with your own clinic workflow, or ask about plans and custom limits.",
};
const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL, phone = process.env.NEXT_PUBLIC_CONTACT_PHONE;

export default function Contact() {
  return (
    <>
      <PageHero eyebrow="Contact" title={<>See it with <span className="text-[#f4b942]">your own workflow</span></>}
        text="Tell us about your clinic. We will call to understand how enquiries and payments work today, and show you how it would run in Healthcare Revenue OS." />
      <section className={`${wrap} grid gap-12 py-16 sm:py-24 lg:grid-cols-[1fr_1.3fr]`}>
        <div>
          <Eyebrow>What happens next</Eyebrow>
          <h2 className={`${h2c} text-[1.75rem] sm:text-4xl`}>A short call, then a walkthrough</h2>
          <ol className="mt-8 space-y-6">
            {[[LuPhone, "We call you", "We ask how enquiries, follow-ups and billing work in your clinic today."], [LuCalendarCheck, "Walkthrough", "We show the screens for your roles and answer questions about plans."], [LuUsers, "Trial", "If it fits, your organisation starts on a 14-day trial."]].map(([Icon, t, d]) => {
              const I = Icon as typeof LuPhone;
              return <li key={t as string} className="flex gap-4"><span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-950 text-[#f4b942]"><I /></span><div><h3 className="font-semibold">{t as string}</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">{d as string}</p></div></li>;
            })}
          </ol>
          {(email || phone) && (
            <div className="mt-10 space-y-2 text-sm text-slate-700">
              {phone && <p className="flex items-center gap-2"><LuPhone aria-hidden className="text-brand-700" /><a className="font-semibold underline" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></p>}
              {email && <p className="flex items-center gap-2"><LuMail aria-hidden className="text-brand-700" /><a className="font-semibold underline" href={`mailto:${email}`}>{email}</a></p>}
            </div>
          )}
          <p className="mt-8 text-sm text-slate-500">Already a customer? <Link href="/login" className="font-semibold text-brand-700 underline">Sign in</Link></p>
        </div>
        <div className="self-start rounded-3xl bg-white p-6 shadow-[0_24px_60px_-30px_rgba(2,44,34,0.4)] ring-1 ring-brand-950/10 sm:p-8"><ContactForm /></div>
      </section>
    </>
  );
}
