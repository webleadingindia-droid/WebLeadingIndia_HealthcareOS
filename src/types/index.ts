export type LeadStatus = "New" | "Contacted" | "Consultation" | "Quoted" | "Pending Decision" | "Converted" | "Lost";
export type Priority = "High" | "Medium" | "Low";
export type ApptStatus = "Scheduled" | "Checked-in" | "Completed" | "Cancelled" | "No-show";
export type CaseStage = "Interested" | "Consultation" | "Proposed" | "Pending Decision" | "Started" | "Completed" | "Lost";

export interface Row { id: string }
export interface Org extends Row { name: string; type: string; city: string; plan: string; status: "Active" | "Trial" | "Expired" | "Suspended" | "Pending"; users: number; branches: number; mrr: number; storageGb: number; joined: string; owner: string; email: string; expiresOn?: string; maxUsers?: number | null; maxBranches?: number | null; maxStorageGb?: number | null; address?: string; phone?: string; loginCode?: string; logo?: string }
export interface Branch extends Row { name: string; city: string; phone: string; manager: string; status: "Active" | "Inactive" }
export interface Staff extends Row { name: string; email: string; role: string; branch: string; status: "Active" | "Invited" | "Disabled"; lastActive: string; org?: string }
export interface Lead extends Row { name: string; phone: string; email: string; source: string; service: string; counsellor: string; branch: string; status: LeadStatus; priority: Priority; value: number; nextFollowup: string; notes: string; created: string; lostReason?: string }
export interface Patient extends Row { name: string; phone: string; email: string; gender: string; age: number; city: string; branch: string; registered: string; leadId?: string }
export interface Followup extends Row { leadId: string; patient: string; staff: string; branch: string; date: string; time: string; channel: string; status: "Open" | "Done"; outcome: string; notes: string }
export interface Appointment extends Row { patient: string; doctor: string; department: string; branch: string; date: string; time: string; type: string; status: ApptStatus }
export interface Service extends Row { name: string; department: string; price: number; active: string }
export interface Case extends Row { leadId: string; patient: string; service: string; branch: string; counsellor: string; doctor: string; stage: CaseStage; consultation: "Pending" | "Done"; estimated: number; quoted: number; lostReason: string; updated: string }
export interface Invoice extends Row { patient: string; leadId?: string; service: string; branch: string; date: string; due: string; amount: number; discount: number; taxRate: number; cancelled?: boolean }
export interface Payment extends Row { invoiceId: string; date: string; amount: number; method: string; reference: string; kind: "Payment" | "Refund" }
export interface Task extends Row { title: string; assignee: string; branch: string; due: string; priority: Priority; status: "To do" | "In progress" | "Done" }
export interface Notice extends Row { title: string; body: string; type: "Follow-up" | "Appointment" | "Payment" | "System"; date: string; read: boolean }
export interface Ticket extends Row { subject: string; org: string; category: string; priority: Priority; status: "Open" | "In progress" | "Waiting" | "Resolved"; assignee: string; created: string; resolution: string; messages: { from: string; text: string; date: string }[] }
export interface Plan extends Row { name: string; price: number; users: number; branches: number; storageGb: number; features: string; modules?: string[] }
export interface Enquiry extends Row { name: string; clinic: string; phone: string; email: string; city: string; message: string; status: "New" | "Contacted" | "Closed"; created: string }
export interface SubPayment extends Row { org: string; plan: string; amount: number; date: string; due: string; status: "Paid" | "Due" | "Overdue" | "Refunded"; method: string }
export interface Audit extends Row { date: string; actor: string; action: string; entity: string; ip: string }

export interface DB {
  orgs: Org[]; branches: Branch[]; staff: Staff[]; leads: Lead[]; patients: Patient[]; followups: Followup[];
  appointments: Appointment[]; services: Service[]; cases: Case[]; invoices: Invoice[]; payments: Payment[];
  tasks: Task[]; notices: Notice[]; tickets: Ticket[]; plans: Plan[]; subPayments: SubPayment[]; audit: Audit[]; enquiries: Enquiry[];
  flags: Record<string, boolean>;
}
export type Collection = Exclude<keyof DB, "flags">;

export interface Session { userId: string; name: string; email: string; panel: string; orgId: string; orgName: string; orgs: { id: string; name: string }[]; branch: string; mustChange?: boolean; expiresOn?: string; logo?: string }
