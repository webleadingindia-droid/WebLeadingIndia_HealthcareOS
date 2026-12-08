"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LuMenu } from "react-icons/lu";

export const NAV: [string, string][] = [["/features", "Features"], ["/solutions", "Solutions"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"], ["/security", "Security"], ["/contact", "Contact"]];

export function SiteNav() {
  const path = usePathname() ?? "";
  const on = (h: string) => path === h || path.startsWith(h + "/");
  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 text-sm lg:flex">
        {NAV.map(([href, label]) => <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={`rounded-full px-3.5 py-2 transition-colors ${on(href) ? "bg-white/15 text-white" : "text-brand-100 hover:bg-white/10 hover:text-white"}`}>{label}</Link>)}
      </nav>
      <div className="flex items-center gap-2">
        <Link href="/login" className="hidden rounded-full border border-white/30 px-4 py-2 text-sm font-medium hover:bg-white/10 sm:inline-block">Sign in</Link>
        <Link href="/contact" className="hidden h-10 items-center rounded-full bg-[#f4b942] px-5 text-sm font-semibold text-brand-950 hover:bg-[#ffca5c] sm:inline-flex">Request a walkthrough</Link>
        <details className="relative lg:hidden">
          <summary aria-label="Menu" className="flex h-11 w-11 list-none items-center justify-center rounded-full border border-white/25 [&::-webkit-details-marker]:hidden"><LuMenu aria-hidden /></summary>
          <nav aria-label="Mobile" className="absolute right-0 z-20 mt-2 w-60 rounded-2xl bg-white p-2 text-ink shadow-xl">
            {NAV.map(([href, label]) => <Link key={href} href={href} className={`block rounded-xl px-3 py-3 text-sm hover:bg-brand-50 ${on(href) ? "bg-brand-50 font-semibold" : ""}`}>{label}</Link>)}
            <Link href="/login" className="block rounded-xl px-3 py-3 text-sm font-semibold hover:bg-brand-50">Sign in</Link>
            <Link href="/contact" className="mt-1 block rounded-xl bg-[#f4b942] px-3 py-3 text-center text-sm font-semibold text-brand-950">Request a walkthrough</Link>
          </nav>
        </details>
      </div>
    </>
  );
}
