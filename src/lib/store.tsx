"use client";
// Phase 1 data layer: in-memory demo database persisted per browser. Phase 2 swaps this for Supabase.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Collection, DB } from "@/types";
import { seed } from "@/data/demo";
import { TODAY } from "@/utils/format";

const KEY = "wli-demo-db-v1";
type Item<K extends Collection> = DB[K][number];
interface Store {
  db: DB;
  add: <K extends Collection>(c: K, row: Item<K>) => void;
  update: <K extends Collection>(c: K, id: string, patch: Partial<Item<K>>) => void;
  remove: (c: Collection, id: string) => void;
  setFlag: (key: string, value: boolean) => void;
  reset: () => void;
  toast: (message: string, tone?: "ok" | "error") => void;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error("StoreProvider missing"); return s; };
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(seed);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: string }[]>([]);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setDb(JSON.parse(raw)); } catch { /* storage unavailable */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ } }, [db, ready]);

  const toast = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const log = (d: DB, action: string, entity: string): DB => ({ ...d, audit: [{ id: newId("AU"), date: TODAY, actor: "Demo user", action, entity, ip: "192.0.2.1" }, ...d.audit] });
  const add: Store["add"] = (c, row) => setDb((d) => log({ ...d, [c]: [row, ...d[c]] }, `Created in ${c}`, row.id));
  const update: Store["update"] = (c, id, patch) => setDb((d) => log({ ...d, [c]: (d[c] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }, `Updated ${c}`, id));
  const remove: Store["remove"] = (c, id) => setDb((d) => log({ ...d, [c]: (d[c] as { id: string }[]).filter((r) => r.id !== id) }, `Deleted from ${c}`, id));
  const setFlag = (key: string, value: boolean) => setDb((d) => ({ ...d, flags: { ...d.flags, [key]: value } }));
  const reset = () => { setDb(seed()); toast("Demo data reset"); };

  return (
    <Ctx.Provider value={{ db, add, update, remove, setFlag, reset, toast }}>
      {children}
      <div className="no-print fixed bottom-4 right-4 z-[70] space-y-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.tone === "error" ? "bg-red-600" : "bg-brand-900"}`}>{t.message}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
