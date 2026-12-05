import { LIVE } from "@/lib/config";

/** Live mode uses the India calendar date. The demo is pinned so its data stays identical on server and client. */
export const TODAY = LIVE ? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "2026-12-03";

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const date = (iso: string) => (iso ? `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : "—");
export const monthName = (ym: string) => MONTHS[+ym.slice(5, 7) - 1];
export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const short = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)}Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(2)}L` : n >= 1e3 ? `₹${(n / 1e3).toFixed(1)}K` : `₹${n}`);
export const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((t, x) => t + f(x), 0);

/** Last `n` month keys ending with the current demo month. */
export function months(n = 6): string[] {
  const y = +TODAY.slice(0, 4), m = +TODAY.slice(5, 7) - 1;
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - n + 1 + i, 1)).toISOString().slice(0, 7));
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  // Prefix formula-like cells so spreadsheets do not execute them.
  const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  return [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\r\n");
}
export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]; let cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { rows[rows.length - 1].push(cur); cur = ""; }
    else if (c === "\n") { rows[rows.length - 1].push(cur); cur = ""; rows.push([]); }
    else if (c !== "\r") cur += c;
  }
  rows[rows.length - 1].push(cur);
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), (r[i] ?? "").trim()])));
}
