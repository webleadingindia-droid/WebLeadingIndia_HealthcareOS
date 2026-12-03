"use client";
// Narrows the demo database to what the active role, organisation and branch may see.
// This is a UI convenience only; Phase 2 enforces the same rules with RLS.
import { createContext, useContext, useMemo } from "react";
import type { DB } from "@/types";
import { PANELS, pagesOf } from "@/data/panels";
import { useStore } from "./store";

export const TENANTS = ["Nova Fertility Demo", "Aarogya Demo Care (new)"];
export const ScopeCtx = createContext<{ panel: string; branch: string; tenant: string }>({ panel: "owner", branch: "", tenant: TENANTS[0] });

export function useScope() {
  const { panel, branch, tenant } = useContext(ScopeCtx);
  const { db } = useStore();
  const def = PANELS[panel];
  const me = def.user;
  const scoped = useMemo<DB>(() => {
    if (def.area === "platform") return db;
    // The second tenant has no records: it must never see the first tenant's data.
    if (tenant !== TENANTS[0]) return { ...db, leads: [], patients: [], followups: [], appointments: [], cases: [], invoices: [], payments: [], tasks: [], notices: [], staff: [], branches: [], services: [] };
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
    const invoices = inB(db.invoices);
    const ids = new Set(invoices.map((i) => i.id));
    return { ...db, leads, followups, cases, appointments, tasks, patients, invoices, payments: db.payments.filter((p) => ids.has(p.invoiceId)), staff: inB(db.staff) };
  }, [db, def, panel, branch, tenant, me]);

  const has = (view: string) => pagesOf(panel).find((p) => p[2] === view);
  const href = (slug: string, id?: string) => `/${panel}${slug ? `/${slug}` : ""}${id ? `/${id}` : ""}`;
  return { db: scoped, panel, def, me, branch: def.branch ?? branch, tenant, has, href };
}
