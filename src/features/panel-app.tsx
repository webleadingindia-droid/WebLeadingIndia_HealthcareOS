"use client";
// Connects each page's view key (see data/panels.ts) to its screen.
import { useEffect, useState, type ReactNode } from "react";
import { ScopeCtx, TENANTS } from "@/lib/scope";
import { LIVE } from "@/lib/config";
import { useStore } from "@/lib/store";
import { PANELS, pagesOf } from "@/data/panels";
import { viewOn } from "@/lib/access";
import { AppShell } from "@/layouts/app-shell";
import { Empty, PageHeader, Skeleton } from "@/components/ui";
import { CreateInvoice, Invoices, Outstanding, Payments, Receipts, RecordPayment } from "./billing";
import { LeadDetailPage, LeadSearch, Leads, NewEnquiry, Patients } from "./leads";
import { Appointments, ApptDetail, ApptHistory, Booking, CheckIn, Followups } from "./schedule";
import * as P from "./platform";
import * as O from "./organisation";
import * as D from "./dashboards";
import * as R from "./reports";
import { Documents } from "./documents";
import { HelpDesk } from "./helpdesk";

type Props = { id?: string; title: string };

const VIEWS: Record<string, (p: Props) => ReactNode> = {
  // Platform
  superDashboard: (p) => <P.PlatformOverview title={p.title} />, saasDashboard: (p) => <P.SaasOverview title={p.title} />, platformAnalytics: (p) => <P.PlatformAnalytics title={p.title} />,
  usage: () => <P.Usage />, orgs: (p) => <P.Orgs title={p.title} id={p.id} />, orgAdd: (p) => <P.OrgAdd title={p.title} />, orgDetail: (p) => <P.OrgDetail id={p.id} />,
  registrations: (p) => <P.Orgs title={p.title} mode="registrations" />, orgSupport: (p) => <P.Orgs title={p.title} mode="support" />, subscriptions: (p) => <P.Orgs title={p.title} mode="subscriptions" />,
  onboarding: () => <P.Onboarding />, plans: () => <P.Plans />, platformRevenue: (p) => <P.PlatformRevenue title={p.title} />,
  platformPayments: (p) => <P.PaymentRecords title={p.title} />, subscriptionPayments: (p) => <P.SubPayments title={p.title} />,
  subOutstanding: (p) => <P.SubPayments title={p.title} only={["Due", "Overdue"]} />, subHistory: (p) => <P.SubPayments title={p.title} only={["Paid", "Refunded"]} />,
  refunds: (p) => <P.SubPayments title={p.title} only={["Refunded"]} />, subInvoices: (p) => <P.SubPayments title={p.title} invoices />,
  admins: (p) => <P.PlatformUsers title={p.title} admins />, users: (p) => <P.PlatformUsers title={p.title} />, storage: () => <P.Storage />, features: () => <P.Features />, audit: () => <P.AuditLog />,
  security: () => <O.Security />, platformConfig: (p) => <O.Settings title={p.title} name="platform" />, financeSettings: (p) => <O.Settings title={p.title} name="finance" />,
  tickets: (p) => (p.id ? <P.TicketDetail id={p.id} /> : <P.Tickets title={p.title} />), resolutions: (p) => <P.Tickets title={p.title} resolved />, ticketDetail: (p) => <P.TicketDetail id={p.id} />,
  categories: (p) => <P.TicketGroups by="category" title={p.title} />, priorities: (p) => <P.TicketGroups by="priority" title={p.title} />, ticketBoard: (p) => <P.TicketGroups by="status" title={p.title} />,
  supportDashboard: (p) => <P.SupportOverview title={p.title} />, supportReports: (p) => <R.SupportReports title={p.title} />, financeAdminDashboard: () => <P.FinanceOverview />,
  platformReports: (p) => <R.Reports title={p.title} />,
  // Organisation dashboards and reports
  orgDashboard: (p) => <D.OrgDashboard title={p.title} />, clinicDashboard: (p) => <D.ClinicDashboard title={p.title} />, branchDashboard: (p) => <D.BranchDashboard title={p.title} />,
  receptionDashboard: () => <D.ReceptionDashboard />, counsellorDashboard: () => <D.CounsellorDashboard />, doctorDashboard: () => <D.DoctorDashboard />, billingDashboard: () => <D.BillingDashboard />,
  revenue: (p) => <R.RevenueIntelligence title={p.title} />, revenueReports: (p) => <R.FinancialReports title={p.title} />, financialReports: (p) => <R.FinancialReports title={p.title} />, reports: (p) => <R.Reports title={p.title} />,
  staffPerformance: (p) => <D.StaffPerformance title={p.title} />, myPerformance: (p) => <D.StaffPerformance title={p.title} mine />, activities: () => <D.Activities />,
  // Leads, patients, schedule
  leads: (p) => (p.id ? <LeadDetailPage id={p.id} /> : <Leads />), leadDetail: (p) => <LeadDetailPage id={p.id} />, newEnquiry: () => <NewEnquiry />, leadSearch: () => <LeadSearch />,
  patients: () => <Patients />, doctorPatients: () => <Patients />, registerPatient: () => <Patients registerOnly />,
  followups: () => <Followups />, followupCalendar: () => <Followups calendar />, appointments: () => <Appointments />, booking: () => <Booking />, checkin: () => <CheckIn />,
  apptDetail: (p) => <ApptDetail id={p.id} />, apptHistory: () => <ApptHistory />,
  // Billing
  invoices: (p) => <Invoices id={p.id} />, createInvoice: () => <CreateInvoice />, payments: () => <Payments />, paymentHistory: () => <Payments history />,
  recordPayment: () => <RecordPayment />, outstanding: () => <Outstanding />, receipts: () => <Receipts />,
  // Organisation management
  conversions: (p) => <O.Conversions title={p.title} />, doctorWorkflow: (p) => <O.Conversions title={p.title} />, pendingDecisions: (p) => <O.Conversions title={p.title} only="Pending Decision" />,
  services: () => <O.Services />, staff: (p) => <O.StaffPage title={p.title} />, orgUsers: (p) => <O.StaffPage title={p.title} access />, branches: () => <O.Branches />,
  documents: () => <Documents />, help: (p) => <HelpDesk title={p.title} />, enquiries: (p) => <P.Enquiries title={p.title} />, tasks: () => <O.Tasks />, notifications: () => <O.Notifications />, mySubscription: () => <O.MySubscription />,
  orgSettings: (p) => <O.Settings title={p.title} name="org" />, permissions: () => <O.Permissions />, profile: (p) => <O.Settings title={p.title} name="profile" />,
};

export function PanelApp({ panel, slug, id }: { panel: string; slug: string; id?: string }) {
  const [branch, setBranch] = useState("");
  const [tenant, setTenant] = useState(TENANTS[0]);
  // Demo data lives in the browser, so render after mount to avoid hydration mismatches.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { db, session, load, loadError } = useStore();
  useEffect(() => load(), [load]);
  // Each person gets only their own panel. Data is protected by the database regardless of this redirect.
  const wrongPanel = LIVE && session && session.panel !== panel;
  const mustChange = LIVE && !!session?.mustChange;
  useEffect(() => { if (mustChange) window.location.replace("/reset-password?forced=1"); }, [mustChange]);
  useEffect(() => { if (wrongPanel) window.location.replace(`/${session!.panel}`); }, [wrongPanel, session]);
  const page = pagesOf(panel).find((p) => p[0] === slug)!;
  const view = VIEWS[page[2]];
  if (LIVE && loadError && !session) return <div className="p-10"><Empty title={loadError} hint="Reload the page to try again, or sign in with another account." action={<a href="/login" className="text-sm text-brand-700 underline">Sign in</a>} /></div>;
  if (!mounted || (LIVE && (!session || wrongPanel || mustChange))) return <div className="p-6"><Skeleton /></div>;
  // Switched-off modules are not opened by URL either. The database refuses their records as well.
  const orgId = LIVE ? session!.orgId : db.orgs.find((o) => o.name === tenant)?.id ?? "";
  const off = PANELS[panel].area === "org" && !viewOn(db.flags, panel, orgId, page[2]);
  return (
    <ScopeCtx.Provider value={{ panel, branch, tenant: LIVE ? session!.orgName : tenant }}>
      <AppShell slug={slug} branch={branch} setBranch={setBranch} tenant={tenant} setTenant={setTenant}>
        {/* The key resets screen state when the page, record or organisation changes. */}
        <div key={`${panel}/${slug}/${id}/${tenant}/${branch}`}>{off ? <><PageHeader title={page[1]} /><Empty title="This module is switched off" hint="Ask your organisation owner or administrator to enable it." /></> : view ? view({ id, title: page[1] }) : <Empty title="This screen is not built yet" />}</div>
      </AppShell>
    </ScopeCtx.Provider>
  );
}
