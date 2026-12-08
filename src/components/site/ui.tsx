import Link from "next/link";
import type { ReactNode } from "react";
import { LuArrowRight, LuCheck } from "react-icons/lu";

export const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
export const h2c = "text-[2rem] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-5xl";
export const btnPrimary = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#f4b942] px-6 text-sm font-semibold text-brand-950 transition-colors hover:bg-[#ffca5c]";
export const btnGhost = "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/30 px-6 text-sm font-medium text-white hover:bg-white/10";
export const btnDark = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-950 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-900";

export function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <p className={`mb-4 inline-block rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${dark ? "border-white/20 text-brand-100" : "border-brand-700/25 bg-brand-50 text-brand-800"}`}>{children}</p>;
}

/** A screenshot in a browser-style frame. Images live in /public/site and come from the sample-data view (no real patient data). */
export function Shot({ name, alt, priority, className = "" }: { name: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <figure className={`overflow-hidden rounded-2xl bg-white shadow-[0_30px_70px_-25px_rgba(2,44,34,0.45)] ring-1 ring-brand-950/10 ${className}`}>
      <div aria-hidden className="flex items-center gap-1.5 border-b border-brand-950/10 bg-canvas px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
        <span className="ml-3 hidden h-5 flex-1 rounded-full bg-white px-3 text-[10px] leading-5 text-slate-400 sm:block">your-clinic.healthcare-revenue-os</span>
      </div>
      <img src={`/site/${name}.jpg`} alt={alt} width={1280} height={764} loading={priority ? "eager" : "lazy"} decoding="async" className="block h-auto w-full" />
    </figure>
  );
}

export function PageHero({ eyebrow, title, text, children, aside }: { eyebrow: string; title: ReactNode; text: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="-mt-19 bg-brand-950 bg-[radial-gradient(70%_60%_at_85%_10%,rgba(16,185,129,0.30),transparent),radial-gradient(40%_40%_at_5%_90%,rgba(244,185,66,0.12),transparent)] pt-19 text-white">
      <section className={`${wrap} grid items-center gap-12 pb-20 pt-16 sm:pt-20 ${aside ? "lg:grid-cols-[1fr_1.15fr] lg:pb-28" : "pb-24"}`}>
        <div className={aside ? "" : "max-w-3xl"}>
          <Eyebrow dark>{eyebrow}</Eyebrow>
          <h1 className="text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">{title}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-brand-100">{text}</p>
          {children && <div className="mt-8 flex flex-col gap-3 sm:flex-row">{children}</div>}
        </div>
        {aside}
      </section>
    </div>
  );
}

export function CheckList({ items, dark }: { items: string[]; dark?: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((t) => (
        <li key={t} className="flex gap-3 text-[0.95rem] leading-relaxed">
          <span aria-hidden className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${dark ? "bg-[#f4b942] text-brand-950" : "bg-brand-700 text-white"}`}><LuCheck className="text-xs" /></span>
          <span className={dark ? "text-brand-100" : "text-slate-700"}>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Faq({ items }: { items: [string, string][] }) {
  return (
    <div className="divide-y divide-brand-950/10 rounded-3xl bg-white ring-1 ring-brand-950/10">
      {items.map(([q, a]) => (
        <details key={q} className="group p-5 sm:p-6">
          <summary className="flex list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-xl text-brand-700 transition-transform group-open:rotate-45">+</span></summary>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{a}</p>
        </details>
      ))}
    </div>
  );
}

export function CtaBand({ title = "See it with your own workflow", text = "Tell us how enquiries and payments work in your clinic today. We will show you how it would run in Healthcare Revenue OS." }: { title?: string; text?: string }) {
  return (
    <section className="px-3 pb-20 sm:pb-28">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-brand-950 bg-[radial-gradient(60%_80%_at_90%_0%,rgba(16,185,129,0.35),transparent)] px-6 py-14 text-white sm:px-14 sm:py-20">
        <h2 className={`${h2c} max-w-2xl`}>{title}</h2>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-brand-100">{text}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/contact" className={btnPrimary}>Request a walkthrough<LuArrowRight aria-hidden /></Link>
          <Link href="/pricing" className={btnGhost}>See pricing</Link>
        </div>
      </div>
    </section>
  );
}
