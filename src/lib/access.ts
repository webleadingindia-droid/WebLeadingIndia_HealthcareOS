// Which module each screen belongs to, and whether it is switched on. The database enforces the same switches (migration 0004).
export const MODULES = [
  { key: "leads", label: "Leads", feature: "Leads", views: ["leads", "leadDetail", "newEnquiry", "leadSearch"] },
  { key: "followups", label: "Follow-ups", feature: "Leads", views: ["followups", "followupCalendar", "activities"] },
  { key: "appointments", label: "Appointments", feature: "Appointments", views: ["appointments", "booking", "checkin", "apptDetail", "apptHistory"] },
  { key: "patients", label: "Patients", feature: "", views: ["patients", "registerPatient", "doctorPatients"] },
  { key: "conversions", label: "Service conversion", feature: "Leads", views: ["conversions", "doctorWorkflow", "pendingDecisions"] },
  { key: "invoices", label: "Invoices and payments", feature: "Invoicing", views: ["invoices", "createInvoice", "payments", "paymentHistory", "recordPayment", "outstanding", "receipts"] },
] as const;
export type ModuleKey = (typeof MODULES)[number]["key"];

export const FEATURES = [
  { name: "Leads", hint: "Enquiries, follow-ups and service conversion" },
  { name: "Appointments", hint: "Booking, calendar and check-in" },
  { name: "Invoicing", hint: "Invoices, payments and receipts" },
  { name: "Revenue Intelligence", hint: "Revenue views and leakage analysis" },
  { name: "Advanced Reports", hint: "Report builder and financial reports" },
];
const FEATURE_VIEWS: Record<string, string> = { revenue: "Revenue Intelligence", reports: "Advanced Reports", revenueReports: "Advanced Reports", financialReports: "Advanced Reports" };

type Flags = Record<string, boolean>;
export const featureOn = (flags: Flags, orgId: string, feature: string) => flags[`feature:${orgId}:${feature}`] ?? flags[`feature:${feature}`] ?? true;
export function moduleOn(flags: Flags, role: string, orgId: string, key: ModuleKey) {
  const m = MODULES.find((x) => x.key === key)!;
  return (!m.feature || featureOn(flags, orgId, m.feature)) && (role === "owner" || (flags[`perm:${role}:${key}`] ?? true));
}
export function viewOn(flags: Flags, role: string, orgId: string, view: string) {
  const m = MODULES.find((x) => (x.views as readonly string[]).includes(view));
  if (m) return moduleOn(flags, role, orgId, m.key);
  return !FEATURE_VIEWS[view] || featureOn(flags, orgId, FEATURE_VIEWS[view]);
}
