"use client";
// One data interface for the screens. Demo mode keeps records in this browser; live mode reads and writes through /api/data.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Collection, DB, Session } from "@/types";
import { LIVE } from "./config";
import { get, post, HttpError } from "./http";
import { seed } from "@/data/demo";
import { TODAY } from "@/utils/format";

const KEY = "wli-demo-db-v1";
type Item<K extends Collection> = DB[K][number];
interface Store {
  db: DB;
  /** Older records opened from paged lists or detail screens. Kept apart so totals stay on the working set. */
  extras: Partial<DB>;
  /** Bumps after every reload, so paged lists know to fetch again. */
  rev: number;
  /** Earliest date the working set covers ("1900-01-01" means everything). Empty until loaded. */
  coverage: string;
  extend: (from: string) => Promise<void>;
  ensure: (c: Collection, where: Record<string, string>) => Promise<void>;
  /** Resolves to the saved record's id, or null if it was rejected. */
  add: <K extends Collection>(c: K, row: Item<K>) => Promise<string | null>;
  session: Session | null;
  settings: Record<string, object>;
  loadError: string;
  load: () => void;
  saveSetting: (name: string, value: object) => Promise<boolean>;
  invite: (person: { name: string; email: string; role: string; branch?: string; orgId?: string; method?: "email" | "password" }) => Promise<{ password: string; loginId: string } | null>;
  resetPassword: (staffId: string) => Promise<string | null>;
  reply: (ticketId: string, text: string) => Promise<boolean>;
  saveBranding: (brand: { id: string; logo: string; address: string; phone: string }) => Promise<boolean>;
  update: <K extends Collection>(c: K, id: string, patch: Partial<Item<K>>) => void;
  remove: (c: Collection, id: string) => void;
  setFlag: (key: string, value: boolean) => void;
  reset: () => void;
  toast: (message: string, tone?: "ok" | "error") => void;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error("StoreProvider missing"); return s; };
export const newId = (prefix: string) => `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => "0123456789ABCDEFGHJKMNPQRSTVWXYZ"[n % 32]).join("")}`;
const EMPTY: DB = { orgs: [], branches: [], staff: [], leads: [], patients: [], followups: [], appointments: [], services: [], cases: [], invoices: [], payments: [], tasks: [], notices: [], tickets: [], plans: [], subPayments: [], audit: [], enquiries: [], flags: {} };
// Lists that can be refreshed on their own after a save, including what the database changes alongside them.
const AFFECTS: Record<string, string[]> = {
  leads: ["leads", "cases", "followups", "patients", "notices"], cases: ["cases", "leads"], followups: ["followups", "leads"], patients: ["patients", "leads"],
  appointments: ["appointments", "cases", "notices"], invoices: ["invoices", "payments"], payments: ["payments", "invoices", "leads", "cases"],
  tasks: ["tasks", "notices"], services: ["services"], notices: ["notices"],
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => (LIVE ? EMPTY : seed()));
  const [session, setSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState<Record<string, object>>({});
  const [loadError, setLoadError] = useState("");
  const sessionRef = useRef<Session | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const touched = useRef(new Set<string>());
  const [extras, setExtras] = useState<Partial<DB>>({});
  const [rev, setRev] = useState(0);
  const [coverage, setCoverage] = useState("");
  const want = useRef(""); // an earlier start date a report asked for, or "all"
  const wanted = useRef(new Map<string, { c: Collection; where: Record<string, string> }>());
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: string }[]>([]);

  useEffect(() => {
    if (LIVE) return;
    try { const raw = localStorage.getItem(KEY); if (raw) setDb(JSON.parse(raw)); } catch { /* storage unavailable */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready && !LIVE) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ } }, [db, ready]);

  const toast = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  /** Fetch records outside the working set and keep them in "extras". */
  const fetchExtra = useCallback(async (c: Collection, where: Record<string, string>) => {
    const orgId = sessionRef.current?.orgId;
    if (!orgId) return;
    const q = new URLSearchParams({ c, org: orgId, size: "200", ...Object.fromEntries(Object.entries(where).map(([k, v]) => [`w.${k}`, v])) });
    const data = await get(`/api/list?${q}`);
    const rows: { id: string }[] = data.rows;
    setExtras((e) => ({ ...e, [c]: [...rows, ...((e[c] ?? []) as { id: string }[]).filter((x) => !rows.some((r) => r.id === x.id))] }));
    if (c === "invoices" && rows.length) {
      const pay = await get(`/api/list?${new URLSearchParams({ c: "payments", org: orgId, size: "1000", "in.invoiceId": rows.slice(0, 100).map((r) => r.id).join(",") })}`);
      setExtras((e) => ({ ...e, payments: [...pay.rows, ...(e.payments ?? []).filter((x) => !pay.rows.some((r: { id: string }) => r.id === x.id))] }));
    }
  }, []);
  const reloadExtras = async () => { await Promise.all([...wanted.current.values()].map((w) => fetchExtra(w.c, w.where).catch(() => undefined))); };
  const ensure: Store["ensure"] = async (c, where) => {
    if (!LIVE) return;
    const key = JSON.stringify([c, where]);
    wanted.current.delete(key);
    wanted.current.set(key, { c, where });
    if (wanted.current.size > 40) wanted.current.delete(wanted.current.keys().next().value!);
    await fetchExtra(c, where).catch(() => undefined);
  };
  const extend: Store["extend"] = async (from) => {
    if (!LIVE) return;
    const target = from === "" ? "all" : from;
    if (want.current === "all" || (want.current && target !== "all" && target >= want.current)) return;
    want.current = target;
    await refresh();
  };
  const refresh = useCallback(async () => {
    try {
      const data = await get(`/api/data${want.current ? `?since=${want.current}` : ""}`);
      sessionRef.current = data.session;
      setSession(data.session); setDb(data.db); setSettings(data.settings); setLoadError(""); setCoverage(data.since ?? "");
      await reloadExtras(); setRev((r) => r + 1);
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) window.location.assign("/login");
      else setLoadError((e as Error).message);
    }
  }, []);
  /** After saves: reload just the lists that changed, or everything when something wider changed. */
  const sync = useCallback(async () => {
    const changed = [...touched.current];
    touched.current.clear();
    const orgId = sessionRef.current?.orgId;
    if (!orgId || changed.some((c) => !Object.hasOwn(AFFECTS, c))) return refresh();
    try {
      const data = await get(`/api/data?only=${[...new Set(changed.flatMap((c) => AFFECTS[c]))].join(",")}${want.current ? `&since=${want.current}` : ""}`);
      if (data.orgId !== orgId) return refresh();
      setDb((d) => ({ ...d, ...data.db }));
      await reloadExtras(); setRev((r) => r + 1);
    } catch { await refresh(); }
  }, [refresh]);
  const load = useCallback(() => { if (LIVE && !sessionRef.current) refresh(); }, [refresh]);

  // Writes run one after another so a record exists before anything that refers to it.
  const send = (url: string, body: { collection?: string; [k: string]: unknown }): Promise<Record<string, any> | null> => {
    pending.current++;
    touched.current.add(url === "/api/data" ? body.collection ?? "*" : "*");
    const run = queue.current.then(async () => {
      try {
        return (await post(url, url === "/api/data" ? { ...body, orgId: sessionRef.current?.orgId ?? "" } : body)) as Record<string, any>;
      } catch (e) {
        if (e instanceof HttpError && e.status === 401) window.location.assign("/login");
        toast(`Not saved: ${(e as Error).message}`, "error");
        return null;
      } finally {
        // Reload once the queue is empty so database-made values (numbers, linked records) appear.
        if (--pending.current === 0) await sync();
      }
    });
    queue.current = run;
    return run;
  };

  const log = (d: DB, action: string, entity: string): DB => ({ ...d, audit: [{ id: newId("AU"), date: TODAY, actor: "Demo user", action, entity, ip: "192.0.2.1" }, ...d.audit] });
  const add: Store["add"] = (c, row) => {
    setDb((d) => log({ ...d, [c]: [row, ...d[c]] }, `Created in ${c}`, row.id));
    return LIVE ? send("/api/data", { op: "add", collection: c, row }).then((r) => (r ? (r.id as string) : null)) : Promise.resolve(row.id);
  };
  const update: Store["update"] = (c, id, patch) => {
    setDb((d) => log({ ...d, [c]: (d[c] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }, `Updated ${c}`, id));
    if (LIVE) send("/api/data", { op: "update", collection: c, id, row: patch });
  };
  const remove: Store["remove"] = (c, id) => {
    setDb((d) => log({ ...d, [c]: (d[c] as { id: string }[]).filter((r) => r.id !== id) }, `Deleted from ${c}`, id));
    if (LIVE) send("/api/data", { op: "remove", collection: c, id });
  };
  const setFlag = (key: string, value: boolean) => {
    setDb((d) => ({ ...d, flags: { ...d.flags, [key]: value } }));
    if (LIVE) send("/api/data", { op: "flag", key, value });
  };
  const saveSetting: Store["saveSetting"] = async (name, value) => {
    setSettings((s) => ({ ...s, [name]: value }));
    return (await send("/api/data", { op: "setting", name, value })) !== null;
  };
  const invite: Store["invite"] = async (person) => {
    const r = await send("/api/invite", person);
    return r ? { password: r.password ?? "", loginId: r.loginId ?? person.email } : null;
  };
  const resetPassword: Store["resetPassword"] = async (id) => (await send("/api/invite", { action: "reset", id }))?.password ?? null;
  const reply: Store["reply"] = async (id, text) => {
    const from = sessionRef.current?.name ?? "Demo user";
    setDb((d) => ({ ...d, tickets: d.tickets.map((t) => (t.id === id ? { ...t, messages: [...t.messages, { from, text, date: TODAY }] } : t)) }));
    return !LIVE || (await send("/api/data", { op: "reply", id, text })) !== null;
  };
  const saveBranding: Store["saveBranding"] = async (brand) => {
    setDb((d) => ({ ...d, orgs: d.orgs.map((o) => (o.id === brand.id ? { ...o, ...brand } : o)) }));
    return !LIVE || (await send("/api/data", { op: "branding", ...brand })) !== null;
  };
  const reset = () => { if (LIVE) return; setDb(seed()); toast("Demo data reset"); };

  return (
    <Ctx.Provider value={{ db, session, settings, loadError, load, add, update, remove, setFlag, extras, rev, coverage, extend, ensure, saveSetting, invite, resetPassword, reply, saveBranding, reset, toast }}>
      {children}
      <div className="no-print fixed bottom-4 right-4 z-[70] space-y-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.tone === "error" ? "bg-red-600" : "bg-brand-900"}`}>{t.message}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
