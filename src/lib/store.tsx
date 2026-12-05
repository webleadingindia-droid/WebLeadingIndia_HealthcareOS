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
  /** Resolves to the saved record's id, or null if it was rejected. */
  add: <K extends Collection>(c: K, row: Item<K>) => Promise<string | null>;
  session: Session | null;
  settings: Record<string, object>;
  loadError: string;
  load: () => void;
  saveSetting: (name: string, value: object) => Promise<boolean>;
  invite: (person: { name: string; email: string; role: string; branch?: string; orgId?: string }) => Promise<boolean>;
  update: <K extends Collection>(c: K, id: string, patch: Partial<Item<K>>) => void;
  remove: (c: Collection, id: string) => void;
  setFlag: (key: string, value: boolean) => void;
  reset: () => void;
  toast: (message: string, tone?: "ok" | "error") => void;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error("StoreProvider missing"); return s; };
export const newId = (prefix: string) => `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => "0123456789ABCDEFGHJKMNPQRSTVWXYZ"[n % 32]).join("")}`;
const EMPTY: DB = { orgs: [], branches: [], staff: [], leads: [], patients: [], followups: [], appointments: [], services: [], cases: [], invoices: [], payments: [], tasks: [], notices: [], tickets: [], plans: [], subPayments: [], audit: [], flags: {} };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => (LIVE ? EMPTY : seed()));
  const [session, setSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState<Record<string, object>>({});
  const [loadError, setLoadError] = useState("");
  const sessionRef = useRef<Session | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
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

  const refresh = useCallback(async () => {
    try {
      const data = await get("/api/data");
      sessionRef.current = data.session;
      setSession(data.session); setDb(data.db); setSettings(data.settings); setLoadError("");
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) window.location.assign("/login");
      else setLoadError((e as Error).message);
    }
  }, []);
  const load = useCallback(() => { if (LIVE && !sessionRef.current) refresh(); }, [refresh]);

  // Writes run one after another so a record exists before anything that refers to it.
  const send = (url: string, body: object) => {
    pending.current++;
    const run = queue.current.then(async () => {
      try {
        const res = await post(url, url === "/api/data" ? { ...body, orgId: sessionRef.current?.orgId ?? "" } : body);
        return (res.id as string) ?? "";
      } catch (e) {
        if (e instanceof HttpError && e.status === 401) window.location.assign("/login");
        toast(`Not saved: ${(e as Error).message}`, "error");
        return null;
      } finally {
        // Reload once the queue is empty so database-made values (numbers, linked records) appear.
        if (--pending.current === 0) await refresh();
      }
    });
    queue.current = run;
    return run;
  };

  const log = (d: DB, action: string, entity: string): DB => ({ ...d, audit: [{ id: newId("AU"), date: TODAY, actor: "Demo user", action, entity, ip: "192.0.2.1" }, ...d.audit] });
  const add: Store["add"] = (c, row) => {
    setDb((d) => log({ ...d, [c]: [row, ...d[c]] }, `Created in ${c}`, row.id));
    return LIVE ? send("/api/data", { op: "add", collection: c, row }) : Promise.resolve(row.id);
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
  const invite: Store["invite"] = async (person) => (await send("/api/invite", person)) !== null;
  const reset = () => { if (LIVE) return; setDb(seed()); toast("Demo data reset"); };

  return (
    <Ctx.Provider value={{ db, session, settings, loadError, load, add, update, remove, setFlag, saveSetting, invite, reset, toast }}>
      {children}
      <div className="no-print fixed bottom-4 right-4 z-[70] space-y-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.tone === "error" ? "bg-red-600" : "bg-brand-900"}`}>{t.message}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
