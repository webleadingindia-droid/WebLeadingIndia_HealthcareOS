import Link from "next/link";
import { PANELS } from "@/data/panels";

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="bg-brand-950 px-6 py-14 text-white">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-200">WEB LEADING INDIA</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">Healthcare Revenue OS</h1>
          <p className="mt-3 text-lg text-brand-100">Recover More. Grow Smarter.</p>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-8">
        <p className="mb-5 text-sm text-slate-500">Demo mode: choose a role to explore. Sign-in and access control arrive with the backend phase. All data is fictional.</p>
        {(["platform", "org"] as const).map((area) => (
          <section key={area} className="mb-8">
            <h2 className="mb-3 text-sm font-semibold">{area === "platform" ? "Platform team" : "Healthcare organisation"}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(PANELS).filter(([, p]) => p.area === area).map(([key, p]) => (
                <Link key={key} href={`/${key}`} className="rounded-xl border border-line bg-white p-4 shadow-sm transition hover:border-brand-500 hover:shadow-md">
                  <b className="text-sm">{p.name}</b><span className="mt-1 block text-xs text-slate-500">{p.blurb}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
