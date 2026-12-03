"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useScope } from "@/lib/scope";
import { useStore } from "@/lib/store";
import { Card, Toggle } from "@/components/ui";

/** The second demo organisation is empty and must not write into the first one's data. */
export function useGuard() {
  const { tenant, def } = useScope();
  const { toast } = useStore();
  const readOnly = def.area === "org" && tenant.includes("(new)");
  return { readOnly, guard: (fn: () => void) => (readOnly ? toast("This demo organisation is read-only", "error") : fn()) };
}

export const countBy = <T,>(rows: T[], key: (r: T) => string, value: (r: T) => number = () => 1) => {
  const out = new Map<string, number>();
  for (const r of rows) out.set(key(r), (out.get(key(r)) ?? 0) + value(r));
  return [...out].map(([label, v]) => ({ label, value: v })).sort((a, b) => b.value - a.value);
};

export const Grid = ({ children }: { children: ReactNode }) => <div className="mb-4 grid gap-4 lg:grid-cols-2">{children}</div>;

export const Rows = ({ items, empty = "Nothing to show" }: { items: { key: string; title: ReactNode; sub?: ReactNode; end?: ReactNode }[]; empty?: string }) =>
  items.length ? (
    <ul className="divide-y divide-line">
      {items.map((r) => (
        <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
          <span className="min-w-0 flex-1"><span className="block font-medium">{r.title}</span>{r.sub && <span className="block text-xs text-slate-500">{r.sub}</span>}</span>
          {r.end}
        </li>
      ))}
    </ul>
  ) : <p className="py-4 text-sm text-slate-500">{empty}</p>;

export function Shortcuts({ views }: { views: string[] }) {
  const { has, href } = useScope();
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {views.map((v) => has(v)).filter((p) => !!p).map((p) => <Link key={p[0]} href={href(p[0])} className="inline-flex h-10 items-center rounded-lg border border-line bg-white px-3.5 text-sm font-medium hover:border-brand-500">{p[1]}</Link>)}
    </div>
  );
}

export function FlagList({ title, items }: { title: string; items: { key: string; label: string; hint?: string; on?: boolean }[] }) {
  const { db, setFlag } = useStore();
  const { readOnly } = useGuard();
  return (
    <Card title={title}>
      <Rows items={items.map((i) => ({ key: i.key, title: i.label, sub: i.hint, end: <Toggle label={i.label} disabled={readOnly} checked={db.flags[i.key] ?? !!i.on} onChange={(v) => setFlag(i.key, v)} /> }))} />
    </Card>
  );
}
