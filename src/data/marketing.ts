// Content for the public website. Plan prices and limits mirror supabase/seed.sql (the plans a new database starts with).
// If you change a plan's price or limits in the platform panel, update PLANS here so the website shows the same numbers.

export interface PlanInfo {
  key: string; name: string; price: number; tagline: string; best: string;
  users: number; branches: number; storageGb: number;
  modules: string[]; extras: string[]; popular?: boolean;
}

export const PLANS: PlanInfo[] = [
  { key: "starter", name: "Starter", price: 2999, tagline: "For a single clinic that wants every enquiry followed up.", best: "One clinic, a small team",
    users: 5, branches: 1, storageGb: 5, modules: ["Leads", "Appointments"],
    extras: ["Lead management with follow-ups", "Appointment calendar and check-in", "Patients and treatment plans", "Roles, tasks and notifications"] },
  { key: "growth", name: "Growth", price: 7999, tagline: "For clinics that also want billing and to see where revenue leaks.", best: "Growing clinics, a few branches", popular: true,
    users: 25, branches: 5, storageGb: 50, modules: ["Leads", "Appointments", "Invoicing", "Revenue Intelligence"],
    extras: ["Everything in Starter", "Invoices, part payments, refunds and receipts", "Outstanding dues and ageing", "Revenue Intelligence: recovered, outstanding and lost revenue"] },
  { key: "enterprise", name: "Enterprise", price: 19999, tagline: "For multi-branch hospitals and groups with large teams.", best: "Hospitals and multi-branch groups",
    users: 200, branches: 50, storageGb: 500, modules: ["Leads", "Appointments", "Invoicing", "Revenue Intelligence", "Advanced Reports"],
    extras: ["Everything in Growth", "Advanced reports: report builder and financial reports", "Priority support", "Custom limits on request"] },
];

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export type Cell = boolean | string;
export const COMPARE: { group: string; rows: [label: string, starter: Cell, growth: Cell, enterprise: Cell][] }[] = [
  { group: "Capacity", rows: [
    ["Team members (logins)", "5", "25", "200"], ["Branches", "1", "5", "50"], ["Document storage", "5 GB", "50 GB", "500 GB"], ["Panels for 7 roles", true, true, true]] },
  { group: "Patient journey", rows: [
    ["Lead management and duplicate check", true, true, true], ["Follow-ups and follow-up calendar", true, true, true],
    ["Appointments, calendar and check-in", true, true, true], ["Patients and treatment plans", true, true, true],
    ["Tasks and notifications", true, true, true], ["Treatment conversions pipeline", true, true, true]] },
  { group: "Money", rows: [
    ["Invoices with discount and tax", false, true, true], ["Part payments and refunds", false, true, true], ["Receipts and PDF invoices", false, true, true],
    ["Outstanding dues and ageing", false, true, true], ["Revenue Intelligence", false, true, true], ["Report builder and financial reports", false, false, true]] },
  { group: "Control and support", rows: [
    ["Role permissions (switch modules per role)", true, true, true], ["Clinic name, logo and invoice details", true, true, true], ["Private document storage", true, true, true],
    ["Support tickets to our team", true, true, true], ["Priority support", false, false, true], ["Custom limits for your organisation", "On request", "On request", "On request"]] },
];

export const PRICING_FAQ: [string, string][] = [
  ["Is there a free trial?", "Yes. A new organisation starts on a 14-day trial, so your team can try the real workflow before choosing a plan."],
  ["What happens when I reach my user, branch or storage limit?", "The system stops you from adding more users or branches, or uploading more files, past your plan's limit. You will see a warning when you reach 80% so you can upgrade before it matters."],
  ["How do I upgrade or change my plan?", "Raise a request from Help and Support inside the app. Plans are changed by our team, and the new limits and modules apply straight away."],
  ["Can we get more users, branches or storage than the plan includes?", "Yes. We can set custom limits for your organisation. Tell us what you need on the contact page."],
  ["What happens when my subscription ends?", "Access to the workspace pauses until it is renewed. Your records are not deleted automatically. When we record your payment, your validity is extended by one month."],
  ["Does it take online payments from patients?", "Not yet. Your finance staff record payments (cash, card, UPI and so on) against invoices. An online payment gateway is not part of the product today."],
  ["Does it send WhatsApp or email reminders by itself?", "Not today. Follow-ups, due dates and overdue lists show up for your team inside the app. Automatic messaging is not included yet."],
  ["Are taxes included in the prices?", "Prices are monthly amounts in Indian rupees. Applicable taxes are added on your invoice."],
  ["Do I need to install anything?", "No. It runs in the browser on a computer, tablet or phone. There is no mobile app."],
];

export const HOME_FAQ: [string, string][] = [
  ["Who is Healthcare Revenue OS for?", "IVF centres, eye, dental and skin clinics, diagnostic centres and multi-branch hospitals: any place where enquiries turn into appointments, treatment and payments."],
  ["Is it only for lead tracking?", "No. It covers the whole journey: enquiries, follow-ups, appointments, patients, treatment plans, invoices, payments and revenue reports."],
  ["Can the platform team see our patients?", "No. The team that runs the software can manage accounts, plans and support tickets, but not patient records. This is enforced by the database, not only by the screens."],
  ["What does it cost?", "Plans start at ₹2,999 per month. See the pricing page for what each plan includes."],
];

export const FEATURE_BLOCKS = [
  { id: "leads", tag: "Lead management", title: "Every enquiry gets an owner, a status and a next step", img: "leads", alt: "Leads table with search, filters and status",
    text: "Enquiries from the website, ads, phone calls, walk-ins and referrals land in one place. Nothing sits unassigned, and the team always knows who to call next.",
    points: ["Source, service, branch, priority and estimated value on every lead", "Duplicate phone numbers are caught at entry and by the database", "Search, filter and sort work page by page on the server, so very large lead lists stay fast", "Seven clear statuses from New to Converted, or Lost with a recorded reason", "Export the filtered list as CSV"] },
  { id: "followups", tag: "Follow-ups", title: "No patient is forgotten after the first call", img: "followup-calendar", alt: "Follow-up calendar for a counsellor",
    text: "Counsellors plan calls, WhatsApp messages, emails and visits on a calendar and write down what happened, so the next person can pick up the thread.",
    points: ["Call, WhatsApp, email and visit follow-ups with date, time and outcome", "Overdue follow-ups surface on dashboards and in Revenue Intelligence", "Pending Decisions list for patients who are still thinking", "Counselling activities log for every lead"] },
  { id: "appointments", tag: "Appointments", title: "A front desk that runs on a calendar, not on memory", img: "booking", alt: "Appointment booking screen",
    text: "Book by doctor, department and branch, see the day and week at a glance, and check patients in as they arrive.",
    points: ["Doctor-wise booking with day, week and month calendar", "Check-in queue: expected, checked in, closed", "Scheduled, Checked-in, Completed, Cancelled and No-show statuses", "Patients register straight from an enquiry"] },
  { id: "patients", tag: "Patients and treatment", title: "From enquiry to treatment plan, in one record", img: "doctor-workflow", alt: "Doctor service workflow screen",
    text: "Each case moves through a treatment plan. Doctors update consultation and stage; counsellors see where each patient stands.",
    points: ["Treatment plan per lead: interested, quoted, started, completed", "Doctors see only their own appointments and patients", "When a lead is marked Converted, the treatment plan starts automatically", "Treatment conversions pipeline for counsellors and managers"] },
  { id: "billing", tag: "Invoices and payments", title: "Billing your front desk and accounts team can trust", img: "create-invoice", alt: "Create invoice screen",
    text: "Invoices are numbered automatically, payments are recorded against them, and the ledger can never be quietly edited.",
    points: ["Automatic invoice numbers (INV-2026-101 and onwards)", "Discount, tax (0 to 28%), part payments and refunds", "Overpayment is blocked; payments cannot be edited or deleted", "Printable receipts and PDF invoices with your clinic's name and logo", "Outstanding list with ageing and a record of recoveries"] },
  { id: "revenue", tag: "Revenue Intelligence", title: "See exactly where revenue is leaking", img: "revenue-intelligence", alt: "Revenue Intelligence dashboard",
    text: "Potential, quoted, invoiced, collected, outstanding, lost and recovered are kept apart so you can act on each one.",
    points: ["Recovered revenue counts only money actually received after the due date", "Changing a status never adds revenue", "Overdue balances, missed follow-ups, old quotes and lost opportunities in one view", "Invoiced versus collected over time, so you can see whether leakage is improving"] },
  { id: "reports", tag: "Reports", title: "Reports for the owner's review meeting", img: "reports", alt: "Reports builder",
    text: "Pick a date range and see leads, conversions, collections and outstanding dues. Export when you need to share.",
    points: ["Date-filtered reports for leads, conversions, collections and dues", "Staff and branch performance", "Export to CSV and PDF", "Older date ranges load on request, so reports stay fast"] },
  { id: "team", tag: "Team and permissions", title: "Each person sees what their job needs, and no more", img: "permissions", alt: "Role and module permissions",
    text: "Seven roles, branch-level separation, and switches for the owner to turn modules on or off for any role.",
    points: ["Owner, Clinic Admin, Branch Manager, Receptionist, Counsellor, Doctor, Finance Staff", "Branch roles only see their own branch", "Add staff with a login ID and temporary password, no email needed", "Reset passwords, disable people who leave"] },
  { id: "brand", tag: "Your brand", title: "It looks like your clinic", img: "branding", alt: "Organisation settings with logo and details",
    text: "Your clinic's name, logo, address and invoice details appear across the workspace and on every invoice.",
    points: ["Upload your logo", "Set address, phone and invoice details", "Clinic-specific sign-in link", "Export your data when you need it"] },
  { id: "docs", tag: "Documents and support", title: "Private files, and help when you need it", img: "support-desk", alt: "Help and support tickets",
    text: "Keep reports and documents in private storage within your plan's limit, and raise tickets to our team from inside the app.",
    points: ["Private document storage with upload, download and delete", "Support tickets with replies and status", "Subscription page with plan, limits and expiry", "Notifications for your team"] },
];

export const ROLE_DETAIL = [
  { id: "owner", name: "Owner", role: "The person who runs the organisation", img: "owner-dashboard", alt: "Owner dashboard",
    does: ["Sees all revenue, leads, patients and appointments", "Creates staff and sets branches, services and prices", "Switches modules on or off for each role", "Manages logo, address, subscription and documents"],
    limits: ["Cannot change plan limits (our team does that on request)", "Cannot edit or delete recorded payments"] },
  { id: "clinic", name: "Clinic Admin", role: "Runs day-to-day operations", img: "clinic-home", alt: "Clinic admin dashboard",
    does: ["Runs leads, patients, follow-ups, appointments, invoices and payments", "Adds and manages staff below Owner level", "Assigns tasks, manages branches and services", "Raises support tickets"],
    limits: ["Cannot create or change the Owner or other Clinic Admins", "Cannot change role permissions or branding"] },
  { id: "branch", name: "Branch Manager", role: "Looks after one branch", img: "branch-home", alt: "Branch manager dashboard",
    does: ["Sees the branch's leads, patients, follow-ups and appointments", "Tracks staff performance and branch revenue", "Creates tasks for the branch team", "Branch reports"],
    limits: ["Cannot see any other branch", "Sees invoices and payments, but cannot create them"] },
  { id: "reception", name: "Receptionist", role: "The front desk", img: "new-enquiry", alt: "New enquiry form",
    does: ["Creates new enquiries with duplicate-phone check", "Registers patients", "Books appointments and checks patients in", "Updates follow-up outcomes"],
    limits: ["Does not see invoices, payments or revenue", "Sees only their own branch"] },
  { id: "counsellor", name: "Counsellor", role: "Turns enquiries into treatment", img: "lead-details", alt: "Lead details screen",
    does: ["Works their assigned leads end to end", "Plans follow-ups and records outcomes", "Records quotes and moves leads to Converted or Lost", "Tracks pending decisions and personal performance"],
    limits: ["Sees only their own leads", "Can see invoice and payment status of their leads, not create them"] },
  { id: "doctor", name: "Doctor", role: "Consultation and treatment", img: "doctor-home", alt: "Doctor dashboard",
    does: ["Sees their own day and appointments", "Marks consultation done and updates treatment stage", "Views assigned patients and appointment history"],
    limits: ["Does not see leads, invoices, payments or revenue", "Cannot see other doctors' patients"] },
  { id: "billing", name: "Finance Staff", role: "Billing and collections", img: "finance-home", alt: "Finance dashboard",
    does: ["Creates invoices with discount and tax", "Records payments and refunds", "Follows up outstanding dues and prints receipts", "Financial reports and documents"],
    limits: ["Does not see leads, appointments or treatment plans", "Cannot edit or delete payments, or alter a paid invoice"] },
];

export const CLINIC_TYPES = [
  ["IVF and fertility centres", "Long decision cycles with many follow-ups. Pending Decisions and the follow-up calendar keep couples from slipping away."],
  ["Eye hospitals", "High enquiry volume across branches. Branch-level views and conversion pipelines show which branch converts."],
  ["Dental clinics", "Treatment plans are quoted, paid in parts and finished over weeks. Part payments and outstanding dues stay visible."],
  ["Skin and cosmetic clinics", "Enquiries from ads and social media need quick first response and clear source tracking."],
  ["Diagnostic centres", "Appointments, invoices and receipts at the front desk with simple, fast screens."],
  ["Multi-branch hospitals", "Hundreds of staff, many branches, strict role separation and one owner-level view."],
];

export const SECURITY_ITEMS = [
  ["Each organisation's data is separate", "Row Level Security in the database separates one clinic's records from another's. This does not depend on the screens: it holds even if someone calls the service directly."],
  ["Role and branch limits are enforced by the database", "A receptionist cannot read another branch's leads. A doctor cannot read invoices. The rules live in the database, not just the interface."],
  ["Our team does not get patient data", "Platform and support roles can manage organisations, plans, logins and tickets. They do not have unrestricted access to patient records."],
  ["Payments are an auditable ledger", "Payments and refunds can be added but not edited or deleted. Recovered revenue is calculated from recorded payments, never from a status change."],
  ["Sign-in cookies that scripts cannot read", "Session tokens are stored in httpOnly cookies, so page scripts cannot read them."],
  ["Secret keys stay on the server", "The database's service key is used only on the server for creating logins. It is never sent to the browser."],
  ["Private file storage", "Documents live in a private bucket, in a folder per organisation, within a storage limit that is enforced on upload."],
  ["Automatic sign-out", "Idle sessions on shared computers end after 30 minutes."],
  ["Change history", "Important changes are written to an audit log in the database."],
  ["Plan limits enforced in the database", "User, branch and storage limits and expiry are checked by the database, not only by the screens."],
];
