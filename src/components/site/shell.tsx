import Link from "next/link";
import type { ReactNode } from "react";
import { LuTrendingUp } from "react-icons/lu";
import { SiteNav } from "./nav";
import { wrap } from "./ui";

const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL, phone = process.env.NEXT_PUBLIC_CONTACT_PHONE;

const COLS: [string, [string, string][]][] = [
  ["Product", [["/features", "Features"], ["/solutions", "Solutions by role"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]]],
  ["Trust", [["/security", "Security and privacy"], ["/pricing#faq", "Plans FAQ"]]],
  ["Company", [["/contact", "Contact and walkthrough"], ["/login", "Sign in"]]],
];

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="site-root overflow-x-clip bg-white text-ink">
      <style>{"@media (prefers-reduced-motion: no-preference){html{scroll-behavior:smooth}}"}</style>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 px-3 pt-3 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 rounded-full bg-brand-950/90 pl-5 pr-3 shadow-lg ring-1 ring-white/10 backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5 leading-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f4b942] text-brand-950"><LuTrendingUp aria-hidden /></span>
            <span><b className="block text-sm">Healthcare Revenue OS</b><span className="hidden text-[11px] text-brand-200 sm:block">by Web Leading India</span></span>
          </Link>
          <SiteNav />
        </div>
      </header>
      <div id="content">{children}</div>
      <footer className="bg-brand-950 text-white">
        <div className={`${wrap} grid gap-10 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]`}>
          <div>
            <p className="text-2xl font-semibold tracking-tight">Recover More. <span className="text-[#f4b942]">Grow Smarter.</span></p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-brand-200">Healthcare Revenue OS follows every patient enquiry from the first call to the final payment, for clinics and hospitals.</p>
            {(email || phone) && <p className="mt-4 text-sm text-brand-100">{phone && <a className="underline" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a>}{phone && email && " · "}{email && <a className="underline" href={`mailto:${email}`}>{email}</a>}</p>}
          </div>
          {COLS.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-200">{title}</p>
              <ul className="mt-4 space-y-2.5 text-sm">{links.map(([h, l]) => <li key={h}><Link href={h} className="text-brand-100 hover:text-white">{l}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-white/10">
          <div className={`${wrap} flex flex-col gap-2 py-6 text-xs text-brand-200 sm:flex-row sm:justify-between`}>
            <p>© 2026 Web Leading India · Healthcare Revenue OS</p>
            <p>Web application for clinics and hospitals in India.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
