"use client";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { LuX, LuInbox, LuTrendingUp, LuTrendingDown } from "react-icons/lu";

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

const variants = {
  primary: "bg-brand-700 text-white hover:bg-brand-800",
  outline: "border border-line bg-white text-ink hover:bg-brand-50",
  ghost: "text-ink hover:bg-brand-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
};
export function Button({ variant = "primary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; size?: "sm" | "md" }) {
  return <button type="button" {...p} className={cn("inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50", size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm", variants[variant], className)} />;
}
export const Card = ({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cn("min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5", className)}>
    {(title || action) && <header className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2>{action}</header>}
    {children}
  </section>
);
const tones: Record<string, string> = {
  green: "bg-brand-50 text-brand-800 ring-brand-200", amber: "bg-amber-50 text-amber-800 ring-amber-200", red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200", grey: "bg-slate-100 text-slate-700 ring-slate-200",
};
const toneOf = (s: string) =>
  /^(active|paid|completed|converted|done|resolved|started|yes)$/i.test(s) ? "green"
  : /^(trial|partial|pending|pending decision|waiting|medium|due|in progress|invited|quoted|proposed|unpaid)$/i.test(s) ? "amber"
  : /^(expired|overdue|lost|cancelled|no-show|high|suspended|disabled)$/i.test(s) ? "red"
  : /^(new|open|scheduled|checked-in|contacted|consultation|interested)$/i.test(s) ? "blue" : "grey";
export const Badge = ({ children, tone }: { children: string; tone?: string }) => <span className={cn("inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone ?? toneOf(children)])}>{children}</span>;
export const Avatar = ({ name, size = "h-8 w-8" }: { name: string; size?: string }) => <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800", size)}>{name.replace("Dr. ", "").split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;

export const PageHeader = ({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>{description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div>
    {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
  </div>
);
export function Stat({ label, value, hint, delta, icon }: { label: string; value: ReactNode; hint?: string; delta?: number; icon?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 text-slate-500"><span className="text-xs font-medium">{label}</span>{icon && <span className="rounded-md bg-brand-50 p-1.5 text-brand-700">{icon}</span>}</div>
      <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {delta !== undefined && <div className={cn("mt-1 flex items-center gap-1 text-xs", delta >= 0 ? "text-brand-700" : "text-red-600")}>{delta >= 0 ? <LuTrendingUp /> : <LuTrendingDown />}{Math.abs(delta)}% vs last month</div>}
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}
export const Stats = ({ children }: { children: ReactNode }) => <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: readonly T[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => <button key={t} type="button" role="tab" aria-selected={t === value} onClick={() => onChange(t)} className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", t === value ? "border-brand-700 text-brand-800" : "border-transparent text-slate-500 hover:text-ink")}>{t}</button>)}
    </div>
  );
}
export function Modal({ open, title, onClose, children, drawer }: { open: boolean; title: string; onClose: () => void; children: ReactNode; drawer?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={cn("fixed inset-0 z-50 flex bg-slate-900/40", drawer ? "justify-end" : "items-center justify-center p-4")} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn("flex flex-col bg-white shadow-2xl", drawer ? "h-full w-full max-w-lg" : "max-h-[90vh] w-full max-w-xl rounded-xl")}>
        <header className="flex items-center justify-between border-b border-line px-5 py-3"><h2 className="font-semibold">{title}</h2><Button variant="ghost" size="sm" onClick={onClose} aria-label="Close"><LuX /></Button></header>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
export function Confirm({ open, title, message, onConfirm, onClose }: { open: boolean; title: string; message: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Keep as is</Button><Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>Confirm</Button></div>
    </Modal>
  );
}
export const Empty = ({ title = "Nothing here yet", hint, action }: { title?: string; hint?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-center"><LuInbox className="h-8 w-8 text-slate-300" /><p className="text-sm font-medium">{title}</p>{hint && <p className="text-xs text-slate-500">{hint}</p>}{action}</div>
);
export const Skeleton = () => <div className="space-y-3" aria-busy="true">{[40, 100, 100, 70].map((w, i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-200/70" style={{ width: `${w}%` }} />)}</div>;
export const Toggle = ({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-40", checked ? "bg-brand-600" : "bg-slate-300")}>
    <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
  </button>
);
export const Details = ({ items }: { items: [string, ReactNode][] }) => <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">{items.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-slate-500">{k}</dt><dd className="break-words font-medium">{v || "—"}</dd></div>)}</dl>;
