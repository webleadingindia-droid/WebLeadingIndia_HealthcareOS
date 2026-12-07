// Role-based navigation. Each entry: [slug, label, view key, icon key]. Empty slug = panel home.
export type PageDef = [slug: string, label: string, view: string, icon: string];
export interface Panel { name: string; user: string; blurb: string; area: "platform" | "org"; branch?: string; groups: Record<string, PageDef[]> }

const profile: PageDef = ["profile", "Profile Settings", "profile", "user"];
const org = {
  leads: ["leads", "Leads", "leads", "target"] as PageDef,
  patients: ["patients", "Patients", "patients", "users"] as PageDef,
  followups: ["follow-ups", "Follow-ups", "followups", "phone"] as PageDef,
  appts: ["appointments", "Appointments", "appointments", "calendar"] as PageDef,
  tasks: ["tasks", "Tasks", "tasks", "check"] as PageDef,
  notices: ["notifications", "Notifications", "notifications", "bell"] as PageDef,
  reports: ["reports", "Reports", "reports", "file"] as PageDef,
};

export const PANELS: Record<string, Panel> = {
  "super-owner": { name: "Super Owner", user: "Platform Owner", area: "platform", blurb: "Whole-platform control, revenue and security", groups: {
    Overview: [["", "Platform Overview", "superDashboard", "grid"], ["analytics", "Platform Analytics", "platformAnalytics", "chart"], ["usage", "Usage Analytics", "usage", "activity"]],
    Organisations: [["organisations", "Organisations", "orgs", "building"], ["organisations-new", "Add Organisation", "orgAdd", "plus"], ["organisation-details", "Organisation Details", "orgDetail", "info"], ["registrations", "Registrations", "registrations", "inbox"]],
    Billing: [["subscriptions", "Subscriptions", "subscriptions", "repeat"], ["plans", "Subscription Plans", "plans", "layers"], ["revenue", "Platform Revenue", "platformRevenue", "rupee"], ["payments", "Payment Records", "platformPayments", "card"]],
    People: [["admins", "Admin Management", "admins", "shield"], ["users", "User Management", "users", "users"], ["support", "Support Tickets", "tickets", "ticket"], ["enquiries", "Website Enquiries", "enquiries", "inbox"]],
    System: [["storage", "Storage Monitoring", "storage", "database"], ["features", "Feature Access", "features", "toggle"], ["audit-logs", "Audit Logs", "audit", "list"], ["security", "Security Settings", "security", "lock"], ["configuration", "Platform Configuration", "platformConfig", "settings"], profile],
  } },
  "saas-admin": { name: "SaaS Admin", user: "SaaS Admin", area: "platform", blurb: "Onboarding, plans, features and usage", groups: {
    Workspace: [["", "SaaS Overview", "saasDashboard", "grid"], ["organisations", "Organisations", "orgs", "building"], ["onboarding", "Onboarding", "onboarding", "plus"], ["subscriptions", "Subscriptions", "subscriptions", "repeat"], ["plans", "Plan Management", "plans", "layers"], ["features", "Feature Management", "features", "toggle"]],
    Operations: [["users", "User Management", "users", "users"], ["usage", "Usage Monitoring", "usage", "activity"], ["support", "Support Management", "tickets", "ticket"], ["enquiries", "Website Enquiries", "enquiries", "inbox"], ["reports", "Reports", "platformReports", "file"], profile],
  } },
  support: { name: "Support Admin", user: "Support Agent A", area: "platform", blurb: "Tickets and resolutions, without patient data", groups: {
    Desk: [["", "Support Dashboard", "supportDashboard", "grid"], ["tickets", "Support Tickets", "tickets", "ticket"], ["ticket-details", "Ticket Details", "ticketDetail", "info"], ["organisations", "Organisation Support", "orgSupport", "building"]],
    Classification: [["categories", "Issue Categories", "categories", "layers"], ["priorities", "Ticket Priorities", "priorities", "flag"], ["status", "Ticket Status", "ticketBoard", "columns"]],
    Insight: [["resolutions", "Resolution History", "resolutions", "check"], ["reports", "Support Reports", "supportReports", "chart"], profile],
  } },
  finance: { name: "Finance Admin", user: "Finance Admin", area: "platform", blurb: "Subscription collections and refunds", groups: {
    Money: [["", "Finance Dashboard", "financeAdminDashboard", "grid"], ["platform-payments", "Platform Payments", "platformPayments", "card"], ["subscription-payments", "Subscription Payments", "subscriptionPayments", "repeat"], ["outstanding", "Outstanding", "subOutstanding", "alert"], ["history", "Payment History", "subHistory", "list"], ["refunds", "Refund Records", "refunds", "undo"]],
    Records: [["revenue-reports", "Revenue Reports", "platformRevenue", "chart"], ["invoices", "Invoice Records", "subInvoices", "file"], ["settings", "Finance Settings", "financeSettings", "settings"]],
  } },
  owner: { name: "Organisation Owner", user: "Anil Mehta", area: "org", blurb: "Full view of the organisation", groups: {
    Overview: [["", "Dashboard", "orgDashboard", "grid"], ["revenue", "Revenue Intelligence", "revenue", "rupee"], org.reports],
    Growth: [org.leads, org.patients, org.followups, org.appts, ["services", "Services", "services", "layers"], ["conversions", "Treatment Conversions", "conversions", "columns"]],
    Billing: [["invoices", "Invoices", "invoices", "file"], ["payments", "Payments", "payments", "card"]],
    Team: [["staff", "Staff", "staff", "users"], ["branches", "Branches", "branches", "building"], org.tasks, org.notices],
    Administration: [["subscription", "Subscription", "mySubscription", "repeat"], ["settings", "Organisation Settings", "orgSettings", "settings"], ["users", "User Management", "orgUsers", "shield"], ["permissions", "Permissions", "permissions", "lock"], ["documents", "Documents", "documents", "file"], ["help", "Help and Support", "help", "ticket"], profile],
  } },
  clinic: { name: "Clinic Admin", user: "Sunita Iyer", area: "org", blurb: "Daily clinic operations", groups: {
    Operations: [["", "Clinic Dashboard", "clinicDashboard", "grid"], ["leads", "Lead Management", "leads", "target"], ["patients", "Patient Management", "patients", "users"], ["follow-ups", "Follow-up Management", "followups", "phone"], ["appointments", "Appointments", "appointments", "calendar"], ["conversions", "Service Conversion", "conversions", "columns"]],
    Finance: [["invoices", "Invoices", "invoices", "file"], ["payments", "Payments", "payments", "card"], ["revenue", "Revenue Reports", "revenueReports", "chart"]],
    Management: [["staff", "Staff Management", "staff", "users"], ["branches", "Branch Management", "branches", "building"], ["tasks", "Task Management", "tasks", "check"], org.notices, ["documents", "Documents", "documents", "file"], ["settings", "Clinic Settings", "orgSettings", "settings"], ["help", "Help and Support", "help", "ticket"]],
  } },
  branch: { name: "Branch Manager", user: "Deepak Shah", area: "org", branch: "Andheri", blurb: "One branch: pipeline, team and collections", groups: {
    Branch: [["", "Branch Dashboard", "branchDashboard", "grid"], ["leads", "Branch Leads", "leads", "target"], ["patients", "Patient Overview", "patients", "users"], org.followups, org.appts],
    Performance: [["staff-performance", "Staff Performance", "staffPerformance", "activity"], ["revenue", "Revenue Performance", "revenue", "rupee"], org.tasks, ["reports", "Branch Reports", "reports", "file"], profile],
  } },
  reception: { name: "Receptionist", user: "Neha Patil", area: "org", branch: "Andheri", blurb: "Front desk: enquiries, bookings, check-in", groups: {
    "Front desk": [["", "Reception Dashboard", "receptionDashboard", "grid"], ["new-enquiry", "New Enquiry", "newEnquiry", "plus"], ["register-patient", "Patient Registration", "registerPatient", "users"], ["lead-search", "Lead Search", "leadSearch", "search"]],
    Schedule: [["book", "Appointment Booking", "booking", "calendar"], ["calendar", "Appointment Calendar", "appointments", "calendar"], ["check-in", "Check-in", "checkin", "check"], ["follow-ups", "Follow-up Updates", "followups", "phone"], profile],
  } },
  counsellor: { name: "Counsellor", user: "Priya Nair", area: "org", blurb: "Assigned enquiries through to decision", groups: {
    "My work": [["", "Counsellor Dashboard", "counsellorDashboard", "grid"], ["leads", "Assigned Leads", "leads", "target"], ["lead-details", "Lead Details", "leadDetail", "info"], org.followups, ["follow-up-calendar", "Follow-up Calendar", "followupCalendar", "calendar"], ["activities", "Counselling Activities", "activities", "activity"]],
    Outcomes: [["conversions", "Service Conversion", "conversions", "columns"], ["pending-decisions", "Pending Decisions", "pendingDecisions", "alert"], org.tasks, ["performance", "Performance", "myPerformance", "chart"], profile],
  } },
  doctor: { name: "Doctor", user: "Dr. Meera Kulkarni", area: "org", blurb: "Own schedule and service workflow", groups: {
    Schedule: [["", "Doctor Dashboard", "doctorDashboard", "grid"], ["appointments", "My Appointments", "appointments", "calendar"], ["appointment-details", "Appointment Details", "apptDetail", "info"]],
    Patients: [["patients", "Assigned Patients", "doctorPatients", "users"], ["workflow", "Service Workflow", "doctorWorkflow", "columns"], ["history", "Appointment History", "apptHistory", "list"], profile],
  } },
  billing: { name: "Finance Staff", user: "Manoj Gupta", area: "org", blurb: "Invoices, payments and receipts", groups: {
    Billing: [["", "Finance Dashboard", "billingDashboard", "grid"], ["invoices", "Invoices", "invoices", "file"], ["create-invoice", "Create Invoice", "createInvoice", "plus"], ["payments", "Payments", "payments", "card"], ["record-payment", "Record Payment", "recordPayment", "rupee"]],
    Collections: [["outstanding", "Outstanding", "outstanding", "alert"], ["history", "Payment History", "paymentHistory", "list"], ["receipts", "Receipts", "receipts", "file"], ["reports", "Financial Reports", "financialReports", "chart"], ["documents", "Documents", "documents", "file"], profile],
  } },
};
export const pagesOf = (key: string): PageDef[] => Object.values(PANELS[key].groups).flat();
