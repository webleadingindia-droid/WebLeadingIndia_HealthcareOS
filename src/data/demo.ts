// Centralised, deterministic, entirely fictional demo data. No real patient information.
import type { DB, Lead, Case, Invoice, Payment, LeadStatus, ApptStatus } from "@/types";
import { addDays, TODAY } from "@/utils/format";

const pick = <T,>(a: readonly T[], i: number): T => a[((i % a.length) + a.length) % a.length];
const day = (n: number) => addDays(TODAY, n);

export const BRANCHES = ["Andheri", "Pune Central", "Baner", "Nashik"];
export const SOURCES = ["Website", "Google Ads", "Facebook", "Walk-in", "Doctor Referral", "Patient Referral", "Phone Call", "Health Camp"];
export const SERVICES = [
  ["IVF Cycle", "Fertility", 165000], ["IUI Procedure", "Fertility", 18000], ["Cataract Surgery", "Ophthalmology", 42000],
  ["LASIK", "Ophthalmology", 68000], ["Dental Implant", "Dental", 38000], ["Root Canal", "Dental", 9000],
  ["Laser Skin Treatment", "Dermatology", 24000], ["Full Body Check-up", "Diagnostics", 6500],
] as const;
export const DOCTORS = ["Dr. Meera Kulkarni", "Dr. Arjun Rao", "Dr. Sana Sheikh", "Dr. Vivek Menon"];
export const COUNSELLORS = ["Priya Nair", "Rohit Deshmukh", "Farah Khan", "Karan Joshi"];
export const LOST_REASONS = ["Price concern", "Chose another provider", "No response", "Postponed", "Distance"];
const FIRST = ["Aarav", "Isha", "Kabir", "Diya", "Vihaan", "Anaya", "Reyansh", "Myra", "Advait", "Saanvi", "Ishaan", "Kiara", "Dhruv", "Tara", "Nikhil", "Pooja"];
const LAST = ["Demo", "Sample", "Testwala", "Example", "Mock"];

export function seed(): DB {
  const statuses: LeadStatus[] = ["New", "Contacted", "Consultation", "Quoted", "Pending Decision", "Converted", "Converted", "Lost", "Contacted", "New", "Converted"];
  const leads: Lead[] = Array.from({ length: 64 }, (_, i) => {
    const s = pick(SERVICES, i * 3 + Math.floor(i / 8));
    const status = pick(statuses, i);
    const name = `${pick(FIRST, i)} ${pick(LAST, Math.floor(i / 3))}`;
    return {
      id: `LD-${1001 + i}`, name, phone: `90000${String(10000 + i * 37).slice(-5)}`, email: `${name.split(" ")[0].toLowerCase()}${i}@example.com`,
      source: pick(SOURCES, i * 5 + 1), service: s[0], counsellor: pick(COUNSELLORS, i), branch: pick(BRANCHES, i + Math.floor(i / 5)),
      status, priority: pick(["High", "Medium", "Low", "Medium"] as const, i), value: s[2],
      nextFollowup: status === "Converted" || status === "Lost" ? "" : day((i % 11) - 4),
      notes: "Demo enquiry.", created: day(-((i * 17) % 175)), lostReason: status === "Lost" ? pick(LOST_REASONS, i) : undefined,
    };
  });

  const stageOf: Partial<Record<LeadStatus, Case["stage"]>> = { Contacted: "Interested", Consultation: "Consultation", Quoted: "Proposed", "Pending Decision": "Pending Decision", Converted: "Started", Lost: "Lost" };
  const cases: Case[] = leads.filter((l) => stageOf[l.status]).map((l, i) => {
    const stage = l.status === "Converted" && i % 2 ? "Completed" : stageOf[l.status]!;
    return {
      id: `TC-${501 + i}`, leadId: l.id, patient: l.name, service: l.service, branch: l.branch, counsellor: l.counsellor,
      doctor: pick(DOCTORS, i), stage, consultation: stage === "Interested" ? "Pending" : "Done", estimated: l.value,
      quoted: ["Interested", "Consultation"].includes(stage) ? 0 : Math.round(l.value * 0.95), lostReason: l.lostReason ?? "", updated: day(-(i % 20)),
    };
  });

  const invoices: Invoice[] = []; const payments: Payment[] = [];
  leads.filter((l) => l.status === "Converted").forEach((l, i) => {
    const date = day(-((i * 11) % 160) - 2);
    const inv: Invoice = { id: `INV-2026-${String(101 + i)}`, patient: l.name, leadId: l.id, service: l.service, branch: l.branch, date, due: addDays(date, 15), amount: l.value, discount: i % 4 === 0 ? Math.round(l.value * 0.05) : 0, taxRate: 0 };
    invoices.push(inv);
    const total = inv.amount - inv.discount;
    const share = [1, 0.5, 1, 0.3, 0, 1][i % 6];
    if (share) {
      const late = i % 3 === 1;
      const paid = addDays(date, late ? 24 : 3);
      payments.push({ id: `PAY-${9001 + payments.length}`, invoiceId: inv.id, date: paid > TODAY ? TODAY : paid, amount: Math.round(total * share), method: pick(["UPI", "Card", "Cash", "Bank Transfer"], i), reference: `DEMO${4400 + i}`, kind: "Payment" });
    }
  });

  const apptStatus: ApptStatus[] = ["Completed", "Completed", "No-show", "Completed", "Cancelled"];
  const appointments = Array.from({ length: 90 }, (_, i) => {
    const offset = (i % 30) - 14;
    const l = leads[(i * 7) % leads.length];
    return {
      id: `AP-${3001 + i}`, patient: l.name, doctor: pick(DOCTORS, i + Math.floor(i / 7)), department: SERVICES.find((s) => s[0] === l.service)![1] as string,
      branch: l.branch, date: day(offset), time: `${String(9 + ((i * 3) % 9)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
      type: pick(["Consultation", "Review", "Procedure"], i), status: offset < 0 ? pick(apptStatus, i) : offset === 0 && i % 2 ? ("Checked-in" as const) : ("Scheduled" as const),
    };
  });

  const followups = leads.filter((l) => l.nextFollowup).map((l, i) => ({
    id: `FU-${7001 + i}`, leadId: l.id, patient: l.name, staff: l.counsellor, branch: l.branch, date: l.nextFollowup,
    time: `${10 + (i % 8)}:00`, channel: pick(["Call", "WhatsApp", "Email", "Visit"], i), status: "Open" as const, outcome: "", notes: "Discuss next step.",
  }));
  const history = leads.slice(0, 24).map((l, i) => ({
    id: `FU-${6001 + i}`, leadId: l.id, patient: l.name, staff: l.counsellor, branch: l.branch, date: day(-3 - (i % 20)), time: "11:00",
    channel: "Call", status: "Done" as const, outcome: pick(["Interested", "Call back later", "No answer", "Appointment booked"], i), notes: "",
  }));

  const orgNames = [["Nova Fertility Demo", "IVF Centre", "Mumbai"], ["Sunrise Eye Demo", "Eye Hospital", "Pune"], ["SmileCraft Demo", "Dental Clinic", "Nagpur"], ["DermaGlow Demo", "Skin Clinic", "Surat"], ["Lifeline Demo Hospital", "Hospital", "Indore"], ["PrecisionLab Demo", "Diagnostic Centre", "Jaipur"], ["Aarogya Demo Care", "Hospital", "Nashik"], ["Vision Plus Demo", "Eye Hospital", "Kochi"], ["Cradle IVF Demo", "IVF Centre", "Hyderabad"], ["PearlDent Demo", "Dental Clinic", "Bhopal"], ["ClearSkin Demo", "Skin Clinic", "Delhi"], ["ScanPoint Demo", "Diagnostic Centre", "Chennai"]];
  const plans = [
    { id: "PL-1", name: "Starter", price: 2999, users: 5, branches: 1, storageGb: 5, features: "Leads, Follow-ups, Appointments", modules: ["Leads", "Appointments"] },
    { id: "PL-2", name: "Growth", price: 7999, users: 25, branches: 5, storageGb: 50, features: "Starter + Invoicing, Revenue Intelligence", modules: ["Leads", "Appointments", "Invoicing", "Revenue Intelligence"] },
    { id: "PL-3", name: "Enterprise", price: 19999, users: 200, branches: 50, storageGb: 500, features: "Growth + Advanced Reports, Priority Support", modules: ["Leads", "Appointments", "Invoicing", "Revenue Intelligence", "Advanced Reports"] },
  ];
  const orgs = orgNames.map(([name, type, city], i) => {
    const plan = pick(plans, i * 2 + 1);
    const status = pick(["Active", "Active", "Active", "Trial", "Active", "Expired"] as const, i);
    return { id: `ORG-${101 + i}`, name, type, city, plan: plan.name, status, users: 4 + ((i * 7) % 30), branches: 1 + (i % 4), mrr: status === "Active" ? plan.price : 0, expiresOn: day(status === "Expired" ? -4 : status === "Trial" ? 5 : 30 + i), loginCode: `demo${101 + i}`, storageGb: Math.round(plan.storageGb * (0.2 + (i % 5) * 0.17)), joined: day(-((i * 29) % 330) - 3), owner: `Owner ${i + 1}`, email: `owner${i + 1}@example.com` };
  });
  const subPayments = orgs.flatMap((o, i) => [0, 1, 2].map((m) => ({
    id: `SP-${2001 + i * 3 + m}`, org: o.name, plan: o.plan, amount: plans.find((p) => p.name === o.plan)!.price, date: day(-m * 30 - (i % 9) - 1), due: day(-m * 30 + 6 - (i % 9)),
    status: m === 0 && o.status === "Expired" ? ("Overdue" as const) : m === 0 && o.status === "Trial" ? ("Due" as const) : m === 2 && i === 4 ? ("Refunded" as const) : ("Paid" as const), method: pick(["UPI", "Card", "Bank Transfer"], i),
  })));

  const staffRoles = ["Organisation Owner", "Clinic Admin", "Branch Manager", "Receptionist", "Doctor", "Finance Staff"];
  const staff = [...staffRoles.map((role, i) => ({ role, name: ["Anil Mehta", "Sunita Iyer", "Deepak Shah", "Neha Patil", DOCTORS[0], "Manoj Gupta"][i] })), ...COUNSELLORS.map((name) => ({ name, role: "Counsellor" })), ...DOCTORS.slice(1).map((name) => ({ name, role: "Doctor" }))].map((s, i) => ({
    id: `ST-${i + 1}`, ...s, email: `staff${i + 1}@example.com`, branch: pick(BRANCHES, i), status: i === 11 ? ("Invited" as const) : ("Active" as const), lastActive: day(-(i % 4)),
  }));

  return {
    orgs, plans, subPayments, leads, cases, invoices, payments, appointments, followups: [...followups, ...history], staff,
    branches: BRANCHES.map((name, i) => ({ id: `BR-${i + 1}`, name, city: ["Mumbai", "Pune", "Pune", "Nashik"][i], phone: `80000000${i}0`, manager: ["Deepak Shah", "Sunita Iyer", "Anil Mehta", "Neha Patil"][i], status: "Active" as const })),
    patients: leads.filter((l) => ["Consultation", "Quoted", "Pending Decision", "Converted"].includes(l.status)).map((l, i) => ({ id: `PT-${4001 + i}`, name: l.name, phone: l.phone, email: l.email, gender: i % 2 ? "Female" : "Male", age: 24 + ((i * 7) % 40), city: "Pune", branch: l.branch, registered: l.created, leadId: l.id })),
    services: SERVICES.map(([name, department, price], i) => ({ id: `SV-${i + 1}`, name, department, price, active: "Yes" })),
    tasks: ["Call back pending quotes", "Verify yesterday's collections", "Prepare camp enquiry list", "Confirm tomorrow's appointments", "Review lost enquiries", "Update service price list", "Follow up overdue invoices", "Onboard new receptionist"].map((title, i) => ({ id: `TK-${i + 1}`, title, assignee: pick(staff, i + 1).name, branch: pick(BRANCHES, i), due: day(i - 2), priority: pick(["High", "Medium", "Low"] as const, i), status: pick(["To do", "In progress", "To do", "Done"] as const, i) })),
    notices: [["Follow-ups overdue", "Several enquiries are waiting past their follow-up date.", "Follow-up"], ["Today's appointments", "Check the day view before the first slot.", "Appointment"], ["Collections pending", "Some invoices have crossed the due date.", "Payment"], ["Welcome to Revenue OS", "This workspace contains demo data only.", "System"]].map(([title, body, type], i) => ({ id: `NT-${i + 1}`, title, body, type: type as "System", date: day(-i), read: i > 2 })),
    tickets: ["Unable to invite a new user", "Invoice PDF layout question", "Need an extra branch", "Report export is slow", "Plan upgrade query", "Password reset email delay", "Calendar view feedback", "CSV import column mismatch"].map((subject, i) => ({
      id: `SUP-${801 + i}`, subject, org: orgs[i].name, category: pick(["Access", "Billing", "Account", "Performance"], i), priority: pick(["High", "Medium", "Low"] as const, i), status: pick(["Open", "In progress", "Waiting", "Resolved"] as const, i), assignee: pick(["Support Agent A", "Support Agent B"], i), created: day(-i * 2), resolution: i % 4 === 3 ? "Guided the user through the steps." : "", messages: [{ from: orgs[i].owner, text: `${subject}. Could you help?`, date: day(-i * 2) }],
    })),
    audit: Array.from({ length: 30 }, (_, i) => ({ id: `AU-${i + 1}`, date: day(-Math.floor(i / 3)), actor: pick(["Platform Owner", "SaaS Admin", "Support Agent A", "Finance Admin"], i), action: pick(["Signed in", "Updated plan", "Changed role", "Exported report", "Suspended user"], i), entity: pick(orgs, i).name, ip: `192.0.2.${i + 10}` })),
    flags: {}, enquiries: [],
  };
}
