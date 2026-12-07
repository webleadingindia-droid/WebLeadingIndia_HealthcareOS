"use client";
// Narrows the demo database to what the active role, organisation and branch may see.
// This is a UI convenience only; Phase 2 enforces the same rules with RLS.
import { createContext, useContext, useMemo } from "react";
import type { DB } from "@/types";
import { PANELS, pagesOf } from "@/data/panels";
import { useStore } from "./store";
import { LIVE } from "./config";
import { moduleOn, viewOn } from "./access";

export const TENANTS = ["Nova Fertility Demo", "Aarogya Demo Care (new)"];
export const ScopeCtx = createContext<{ panel: string; branch: string; tenant: string }>({ panel: "owner", branch: "", tenant: TENANTS[0] });

const mergeExtras = (db: DB, extras: Partial<DB>): DB => {
  const out: any = { ...db };
  for (const [k, rows] of Object.entries(extras)) {
    const have = new Set((db[k as keyof DB] as { id: string }[]).map((r) => r.id));
    out[k] = [...(db[k as keyof DB] as unknown[]), ...(rows as { id: string }[]).filter((r) => !have.has(r.id))];
  }
  return out;
};

export function useScope() {
  const { panel, branch, tenant } = useContext(ScopeCtx);
  const { db, session, extras } = useStore();
  // Live mode shows the signed-in person and their assigned branch instead of the demo ones.
  const def = useMemo(() => (LIVE && session ? { ...PANELS[panel], user: session.name, branch: PANELS[panel].branch ? session.branch : undefined } : PANELS[panel]), [panel, session]);
  const me = def.user;
  // Switches apply to organisation screens only; platform staff are not limited by them.
  const orgId = LIVE ? session?.orgId ?? "" : db.orgs.find((o) => o.name === tenant)?.id ?? "";
  const allowed = (view: string) => def.area === "platform" || viewOn(db.flags, panel, orgId, view);
  const scopeOf = (db: DB): DB => {
    if (def.area === "platform") return db;
    // The second tenant has no records: it must never see the first tenant's data.
    if (!LIVE && tenant !== TENANTS[0]) return { ...db, leads: [], patients: [], followups: [], appointments: [], cases: [], invoices: [], payments: [], tasks: [], notices: [], staff: [], branches: [], services: [] };
    const b = def.branch ?? branch;
    const inB = <T extends { branch: string }>(a: T[]) => (b ? a.filter((x) => x.branch === b) : a);
    let leads = inB(db.leads), followups = inB(db.followups), cases = inB(db.cases), appointments = inB(db.appointments), tasks = inB(db.tasks), patients = inB(db.patients);
    if (panel === "counsellor") {
      leads = leads.filter((l) => l.counsellor === me); followups = followups.filter((f) => f.staff === me); cases = cases.filter((c) => c.counsellor === me); tasks = tasks.filter((t) => t.assignee === me);
      patients = patients.filter((p) => leads.some((l) => l.id === p.leadId));
    }
    if (panel === "doctor") {
      appointments = appointments.filter((a) => a.doctor === me); cases = cases.filter((c) => c.doctor === me);
      patients = patients.filter((p) => appointments.some((a) => a.patient === p.name));
      leads = []; followups = [];
    }
    // Same effect as the database policies: a switched-off module has no records for this role.
    const on = (m: Parameters<typeof moduleOn>[3]) => moduleOn(db.flags, panel, orgId, m);
    if (!on("leads")) leads = [];
    if (!on("followups")) followups = [];
    if (!on("appointments")) appointments = [];
    if (!on("patients")) patients = [];
    if (!on("conversions")) cases = [];
    const invoices = on("invoices") ? inB(db.invoices) : [];
    const ids = new Set(invoices.map((i) => i.id));
    return { ...db, leads, followups, cases, appointments, tasks, patients, invoices, payments: db.payments.filter((p) => ids.has(p.invoiceId)), staff: inB(db.staff) };
  };
  const scoped = useMemo(() => scopeOf(db), [db, def, panel, branch, tenant, me, orgId]); // eslint-disable-line react-hooks/exhaustive-deps
  // The working set plus older records opened on a detail screen, narrowed the same way.
  const full = useMemo(() => (LIVE ? scopeOf(mergeExtras(db, extras)) : scoped), [db, extras, scoped, def, panel, branch, orgId]); // eslint-disable-line react-hooks/exhaustive-deps


  const has = (view: string) => (allowed(view) ? pagesOf(panel).find((p) => p[2] === view) : undefined);
  const href = (slug: string, id?: string) => `/${panel}${slug ? `/${slug}` : ""}${id ? `/${id}` : ""}`;
  return { db: scoped, full, panel, def, me, branch: def.branch ?? branch, tenant, has, href, allowed, orgId };
}
