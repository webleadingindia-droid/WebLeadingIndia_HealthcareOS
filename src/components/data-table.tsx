"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { LuArrowUp, LuArrowDown, LuSearch, LuDownload } from "react-icons/lu";
import { Button, Empty } from "./ui";
import { inputClass } from "./form";
import { download, toCsv } from "@/utils/format";

export interface Column<T> { key: string; label: string; value?: (r: T) => string | number; render?: (r: T) => ReactNode; filter?: boolean; right?: boolean; /** Server tables cannot read the choices from the rows, so they list them here. */ options?: string[] }
export interface ServerQuery { page: number; q: string; sort: { key: string; dir: 1 | -1 } | null; filters: Record<string, string> }
/** Server mode: the database searches, filters, sorts and counts; `rows` holds only the current page. */
export interface ServerState { total: number; loading: boolean; error?: string; query: ServerQuery; setQuery: (q: ServerQuery) => void; onExport?: () => void }

export function DataTable<T extends { id: string }>({ rows, columns, onRow, actions, exportName, pageSize = 10, toolbar, server }: {
  rows: T[]; columns: Column<T>[]; onRow?: (r: T) => void; actions?: (r: T) => ReactNode; exportName?: string; pageSize?: number; toolbar?: ReactNode; server?: ServerState;
}) {
  const [localQuery, setLocalQuery] = useState("");
  const [localFilters, setLocalFilters] = useState<Record<string, string>>({});
  const [localSort, setLocalSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [localPage, setLocalPage] = useState(0);
  const [typed, setTyped] = useState(server?.query.q ?? "");
  const query = server ? server.query.q : localQuery, filters = server ? server.query.filters : localFilters, sort = server ? server.query.sort : localSort, page = server ? server.query.page : localPage;
  const patch = (next: Partial<ServerQuery>) => server?.setQuery({ ...server.query, ...next });
  const setQuery = (v: string) => (server ? setTyped(v) : setLocalQuery(v));
  const setFilters = (fn: (f: Record<string, string>) => Record<string, string>) => (server ? patch({ filters: fn(server.query.filters), page: 0 }) : setLocalFilters(fn));
  const setSort = (fn: (s: { key: string; dir: 1 | -1 } | null) => { key: string; dir: 1 | -1 } | null) => (server ? patch({ sort: fn(server.query.sort), page: 0 }) : setLocalSort(fn));
  const setPage = (n: number) => (server ? patch({ page: n }) : setLocalPage(n));
  // Typing waits a moment, then asks the server once.
  useEffect(() => {
    if (!server || typed === server.query.q) return;
    const t = setTimeout(() => server.setQuery({ ...server.query, q: typed.trim(), page: 0 }), 350);
    return () => clearTimeout(t);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps
  // Printing includes every filtered row, not just the page on screen.
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true)), after = () => setPrinting(false);
    window.addEventListener("beforeprint", before); window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  const val = (r: T, c: Column<T>) => (c.value ? c.value(r) : ((r as Record<string, unknown>)[c.key] as string | number) ?? "");

  const shown = useMemo(() => {
    if (server) return rows;
    const q = query.trim().toLowerCase();
    let out = rows.filter((r) => (!q || columns.some((c) => String(val(r, c)).toLowerCase().includes(q)))
      && columns.every((c) => !filters[c.key] || String(val(r, c)) === filters[c.key]));
    const col = columns.find((c) => c.key === sort?.key);
    if (col && sort) out = [...out].sort((a, b) => {
      const x = val(a, col), y = val(b, col);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * sort.dir;
    });
    return out;
  }, [rows, columns, query, filters, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = server ? server.total : shown.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages - 1);
  const slice = server || printing ? shown : shown.slice(current * pageSize, (current + 1) * pageSize);

  return (
    <div className="rounded-xl border border-line bg-white shadow-sm">
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="relative min-w-44 flex-1 sm:max-w-xs">
          <LuSearch className="absolute left-3 top-2.5 text-slate-400" />
          <input aria-label="Search table" placeholder="Search…" value={server ? typed : query} onChange={(e) => { setQuery(e.target.value); if (!server) setPage(0); }} className={`${inputClass} pl-9`} />
        </div>
        {columns.filter((c) => c.filter && (!server || c.options)).map((c) => (
          <select key={c.key} aria-label={`Filter by ${c.label}`} value={filters[c.key] ?? ""} onChange={(e) => { setFilters((f) => ({ ...f, [c.key]: e.target.value })); if (!server) setPage(0); }} className={`${inputClass} !w-auto`}>
            <option value="">{c.label}: All</option>
            {(c.options ?? [...new Set(rows.map((r) => String(val(r, c))))].filter(Boolean).sort()).map((o) => <option key={o}>{o}</option>)}
          </select>
        ))}
        <div className="ml-auto flex gap-2">
          {toolbar}
          {exportName && <Button variant="outline" onClick={() => server ? server.onExport?.() : download(`${exportName}.csv`, toCsv(shown.map((r) => Object.fromEntries(columns.map((c) => [c.label, val(r, c)])))))} disabled={!total}><LuDownload />Export CSV</Button>}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`whitespace-nowrap px-4 py-2.5 font-medium ${c.right ? "text-right" : "text-left"}`} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
                  <button type="button" className="inline-flex items-center gap-1" onClick={() => setSort((s) => ({ key: c.key, dir: s?.key === c.key && s.dir === 1 ? -1 : 1 }))}>
                    {c.label}{sort?.key === c.key && (sort.dir === 1 ? <LuArrowUp /> : <LuArrowDown />)}
                  </button>
                </th>
              ))}
              {actions && <th className="px-4 py-2.5 text-right font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => (
              <tr key={r.id} className={`border-t border-line ${onRow ? "cursor-pointer hover:bg-brand-50/60" : ""}`} onClick={() => onRow?.(r)} tabIndex={onRow ? 0 : undefined} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && onRow?.(r)}>
                {columns.map((c) => <td key={c.key} className={`whitespace-nowrap px-4 py-3 ${c.right ? "text-right tabular-nums" : ""}`}>{c.render ? c.render(r) : val(r, c)}</td>)}
                {actions && <td className="whitespace-nowrap px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}><div className="inline-flex gap-1">{actions(r)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {server?.error && <p role="alert" className="px-4 py-3 text-sm text-red-600">{server.error}</p>}
      {server?.loading && !slice.length && <p role="status" className="px-4 py-6 text-center text-sm text-slate-500">Loading…</p>}
      {!slice.length && !server?.loading && <Empty title="No matching records" hint="Change the search or filters." />}
      <div className="no-print flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-slate-500">
        <span>{total.toLocaleString("en-IN")} record{total === 1 ? "" : "s"}{server?.loading && slice.length ? " · updating…" : ""}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
          <span>Page {current + 1} of {pages}</span>
          <Button variant="outline" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
