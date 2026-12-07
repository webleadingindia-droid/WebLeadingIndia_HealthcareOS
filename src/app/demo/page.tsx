"use client";
// Private sample-data entry. Not linked from the public site; share it directly with a prospect.
// It only switches this browser to fictional data. It never signs anyone in or reaches real records.
import Link from "next/link";
import { useEffect, useState } from "react";
import { LuArrowUpRight } from "react-icons/lu";
import { PANELS } from "@/data/panels";

export default function Demo() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    document.cookie = "wli-demo=1; path=/; max-age=86400; samesite=lax";
    // Real sessions are not involved, but start clean so nothing live is on screen.
    setReady(true);
  }, []);
  const group = (title: string, ids: string[]) => (
    <section className="mt-10">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ids.map((id) => (
          <Link key={id} href={`/${id}`} className="group rounded-2xl bg-white p-5 ring-1 ring-brand-950/10 transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="flex items-start justify-between"><b>{PANELS[id].name}</b><LuArrowUpRight aria-hidden className="text-slate-400 group-hover:text-brand-700" /></span>
            <span className="mt-1 block text-sm text-slate-600">{PANELS[id].blurb}</span>
          </Link>
        ))}
      </div>
    </section>
  );
  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <p className="text-xs font-semibold tracking-widest text-brand-700">WEB LEADING INDIA · SAMPLE DATA</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Explore Healthcare Revenue OS</h1>
      <p className="mt-2 max-w-2xl text-slate-600">Everything here uses fictional data stored in your browser. Nothing is sent anywhere, and no sign-in is needed. Changes you make stay on this device.</p>
      {ready && <>
        {group("Clinic or hospital team", ["owner", "clinic", "branch", "reception", "counsellor", "doctor", "billing"])}
        {group("Platform team", ["super-owner", "saas-admin", "support", "finance"])}
      </>}
    </main>
  );
}
