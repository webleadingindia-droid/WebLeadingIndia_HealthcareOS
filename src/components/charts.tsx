"use client";
// Dependency-free charts with hover read-outs.
import { useState } from "react";
import { Empty, cn } from "./ui";

const COLORS = ["#047857", "#0284c7", "#d97706", "#7c3aed", "#db2777", "#64748b", "#65a30d", "#0d9488"];
type Fmt = (n: number) => string;
const plain: Fmt = (n) => n.toLocaleString("en-IN");

/** Grouped columns or lines over categories. */
export function TrendChart({ labels, series, format = plain, kind = "bar" }: { labels: string[]; series: { name: string; values: number[] }[]; format?: Fmt; kind?: "bar" | "line" }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const W = 600, H = 200, step = W / labels.length;
  const y = (v: number) => H - (Math.max(0, v) / max) * (H - 10);
  const at = hover ?? labels.length - 1;
  return (
    <figure>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {series.map((s, i) => <span key={s.name} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i] }} />{s.name}: <b className="tabular-nums">{format(s.values[at] ?? 0)}</b></span>)}
        <span className="ml-auto text-slate-500">{labels[at]}</span>
      </div>
      <div className="mb-1 text-[10px] text-slate-400">Peak {format(max)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-52 w-full" role="img" aria-label={series.map((s) => `${s.name}: ${s.values.map((v, i) => `${labels[i]} ${format(v)}`).join(", ")}`).join(". ")} onMouseLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={0} x2={W} y1={y(max * g)} y2={y(max * g)} stroke="#e3e8e6" vectorEffect="non-scaling-stroke" />)}
        {hover !== null && <rect x={hover * step} y={0} width={step} height={H} fill="#ecfdf5" />}
        {kind === "bar"
          ? series.map((s, i) => { const w = (step * 0.6) / series.length; return s.values.map((v, j) => <rect key={`${i}-${j}`} x={j * step + step * 0.2 + i * w} y={y(v)} width={w * 0.88} height={H - y(v)} rx={2} fill={COLORS[i]} />); })
          : series.map((s, i) => <polyline key={s.name} fill="none" stroke={COLORS[i]} strokeWidth={2.5} vectorEffect="non-scaling-stroke" points={s.values.map((v, j) => `${j * step + step / 2},${y(v)}`).join(" ")} />)}
        {labels.map((l, j) => <rect key={l} x={j * step} y={0} width={step} height={H} fill="transparent" onMouseEnter={() => setHover(j)} />)}
      </svg>
      <div className="mt-1 flex text-[11px] text-slate-500">{labels.map((l) => <span key={l} className="flex-1 truncate text-center">{l}</span>)}</div>
    </figure>
  );
}
export function Donut({ data, format = plain, center }: { data: { label: string; value: number }[]; format?: Fmt; center?: string }) {
  const total = data.reduce((t, d) => t + d.value, 0);
  if (!total) return <Empty title="No data" />;
  let offset = 25;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 42 42" className="h-36 w-36" role="img" aria-label={data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}>
        {data.map((d, i) => {
          const pct = (d.value / total) * 100, dash = offset; offset -= pct;
          return <circle key={d.label} cx={21} cy={21} r={15.915} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth={5} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={dash}><title>{`${d.label}: ${format(d.value)}`}</title></circle>;
        })}
        <text x={21} y={22.5} textAnchor="middle" fontSize={5} fontWeight={600} fill="#17211d">{center ?? format(total)}</text>
      </svg>
      <ul className="min-w-36 flex-1 space-y-1.5 text-xs">
        {data.map((d, i) => <li key={d.label} className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} /><span className="flex-1">{d.label}</span><b className="tabular-nums">{format(d.value)}</b></li>)}
      </ul>
    </div>
  );
}
export function Bars({ data, format = plain, funnel }: { data: { label: string; value: number }[]; format?: Fmt; funnel?: boolean }) {
  if (!data.length) return <Empty title="No data" />;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex justify-between gap-2 text-xs"><span className="truncate">{d.label}</span><span className="font-semibold tabular-nums">{format(d.value)}{funnel && data[0].value > 0 && <span className="ml-1.5 font-normal text-slate-500">{Math.round((d.value / data[0].value) * 100)}%</span>}</span></div>
          <div className={cn("h-2.5 rounded-full bg-slate-100", funnel && "flex h-6 justify-center rounded-md bg-transparent")}><div className={cn("h-full rounded-full bg-brand-600", funnel && "rounded-md")} style={{ width: `${(d.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
export const Meter = ({ label, value, max, unit = "" }: { label: string; value: number; max: number; unit?: string }) => {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span>{label}</span><span className="tabular-nums text-slate-500">{value} / {max} {unit}</span></div>
      <div className="h-2 rounded-full bg-slate-100" role="meter" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className={cn("h-full rounded-full", pct > 85 ? "bg-red-500" : pct > 65 ? "bg-amber-500" : "bg-brand-600")} style={{ width: `${pct}%` }} /></div>
    </div>
  );
};
