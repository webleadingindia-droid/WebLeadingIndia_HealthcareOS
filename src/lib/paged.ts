"use client";
// Server-side paging for big lists. Demo mode does not use it: the screens keep their in-browser tables there.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Collection, DB } from "@/types";
import type { Column, ServerQuery, ServerState } from "@/components/data-table";
import { download, toCsv } from "@/utils/format";
import { get } from "./http";
import { LIVE } from "./config";
import { useStore } from "./store";
import { useScope } from "./scope";

type Row = { id: string };
/** `fixed` are filters the screen always applies, for example { before: "2026-12-06" } for history. */
export function usePagedList<T extends Row>(collection: Collection, opts: { pageSize?: number; fixed?: Record<string, string>; columns?: Column<T>[]; exportName?: string; skip?: boolean } = {}) {
  const { pageSize = 10, fixed, skip } = opts;
  const { rev, session } = useStore();
  const { branch, orgId } = useScope();
  const [query, setQuery] = useState<ServerQuery>({ page: 0, q: "", sort: null, filters: {} });
  const [state, setState] = useState<{ rows: T[]; total: number; loading: boolean; error: string }>({ rows: [], total: 0, loading: true, error: "" });
  const fixedKey = JSON.stringify(fixed ?? {});
  const params = useCallback((q: ServerQuery, size: number, page: number) => {
    const p = new URLSearchParams({ c: collection, org: orgId, size: String(size), page: String(page) });
    if (q.q) p.set("q", q.q);
    if (q.sort) { p.set("sort", q.sort.key); p.set("dir", q.sort.dir === 1 ? "asc" : "desc"); }
    for (const [k, v] of Object.entries(q.filters)) if (v) p.set(`f.${k}`, v);
    if (branch) p.set("branch", branch);
    for (const [k, v] of Object.entries(JSON.parse(fixedKey))) p.set(k, String(v));
    return p;
  }, [collection, orgId, branch, fixedKey]);
  const latest = useRef(0);
  useEffect(() => {
    if (skip || !orgId || !session) return;
    const ticket = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: "" }));
    get(`/api/list?${params(query, pageSize, query.page)}`)
      .then((d) => { if (ticket === latest.current) setState({ rows: d.rows, total: d.total, loading: false, error: "" }); })
      .catch((e: Error) => { if (ticket === latest.current) setState((s) => ({ ...s, loading: false, error: e.message })); });
  }, [query, params, rev, pageSize, skip, orgId, session]);
  const exportAll = async () => {
    const cols = opts.columns ?? [];
    const out: Record<string, unknown>[] = [];
    for (let page = 0; page < 20; page++) {
      const d = await get(`/api/list?${params(query, 1000, page)}`);
      out.push(...d.rows.map((r: T) => Object.fromEntries(cols.map((c) => [c.label, c.value ? c.value(r) : (r as Record<string, unknown>)[c.key] ?? ""]))));
      if (d.rows.length < 1000) break;
    }
    download(`${opts.exportName ?? collection}.csv`, toCsv(out));
  };
  const server: ServerState = { total: state.total, loading: state.loading, error: state.error, query, setQuery, onExport: exportAll };
  return { rows: state.rows, server };
}

/** Name lookup for forms: finds any patient (and optionally enquiry) in the organisation, not only recent ones. */
export function useNameSearch(withLeads = false) {
  const { orgId } = useScope();
  return useCallback(async (q: string) => {
    const one = async (c: string) => (await get(`/api/list?${new URLSearchParams({ c, org: orgId, q, size: "20" })}`)).rows.map((r: { name: string }) => r.name) as string[];
    return [...new Set((await Promise.all(withLeads ? [one("patients"), one("leads")] : [one("patients")])).flat())].sort();
  }, [orgId, withLeads]);
}

/** Loads older records a detail screen needs. True when they are in place (always true in demo mode). */
export function useEnsure(c: Collection, where: Record<string, string> | null): boolean {
  const { ensure } = useStore();
  const [done, setDone] = useState("");
  const key = where ? JSON.stringify([c, where]) : "";
  useEffect(() => {
    if (!key || !where) return;
    let live = true;
    ensure(c, where).then(() => live && setDone(key));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return !LIVE || !key || done === key;
}
export type { DB };
