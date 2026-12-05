"use client";
// Choices offered by forms: fixed lists in the demo, the organisation's own records when live.
import { BRANCHES, COUNSELLORS, DOCTORS, SERVICES } from "@/data/demo";
import { LIVE } from "./config";
import { useStore } from "./store";

export function useLookups() {
  const { db } = useStore();
  if (!LIVE) return { branches: BRANCHES, counsellors: COUNSELLORS, doctors: DOCTORS, services: SERVICES.map((s) => s[0] as string), departments: [...new Set(SERVICES.map((s) => s[1] as string))] };
  const people = (role: string) => db.staff.filter((s) => s.role === role && s.status !== "Disabled").map((s) => s.name);
  const active = db.services.filter((s) => s.active === "Yes");
  return {
    branches: db.branches.filter((b) => b.status === "Active").map((b) => b.name),
    counsellors: people("Counsellor"), doctors: people("Doctor"),
    services: active.map((s) => s.name), departments: [...new Set(active.map((s) => s.department))],
  };
}
