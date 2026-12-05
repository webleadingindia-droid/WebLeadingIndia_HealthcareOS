# Frontend completion report (5 December 2026)

Each page below opens and renders in Chromium with a Next.js stand-in at 1440, 768 and 390 px without console errors. A real `next build` has **not** been run.
"Working" means its main actions work in testing; a note names what is limited. Some pages are shared by several roles (for example Leads or Appointments).

An earlier version of this report marked every page "Complete" although several were duplicates or partial. Those have been rebuilt or are noted here.

## Super Owner
| Page | Status | Limits |
|---|---|---|
| Platform Overview | Working |  |
| Platform Analytics | Working |  |
| Usage Analytics | Working | Shows use against plan limits; limits are not enforced |
| Organisations | Working |  |
| Add Organisation | Working |  |
| Organisation Details | Working |  |
| Registrations | Working |  |
| Subscriptions | Working |  |
| Subscription Plans | Working | Create and edit; no delete |
| Platform Revenue | Working |  |
| Payment Records | Working | Charges are recorded by hand; no payment gateway |
| Admin Management | Working |  |
| User Management | Working |  |
| Support Tickets | Working |  |
| Storage Monitoring | Working | Real file usage when live; plan storage limit is not enforced |
| Feature Access | Working | Per organisation; Revenue Intelligence and Reports are hidden in the app, other features also blocked by the database |
| Audit Logs | Working |  |
| Security Settings | Working | Information and setup checklist only; no two-step verification |
| Platform Configuration | Working |  |
| Profile Settings | Working |  |

## SaaS Admin
| Page | Status | Limits |
|---|---|---|
| SaaS Overview | Working |  |
| Organisations | Working |  |
| Onboarding | Working |  |
| Subscriptions | Working |  |
| Plan Management | Working | Create and edit; no delete |
| Feature Management | Working | Per organisation; Revenue Intelligence and Reports are hidden in the app, other features also blocked by the database |
| User Management | Working |  |
| Usage Monitoring | Working | Shows use against plan limits; limits are not enforced |
| Support Management | Working |  |
| Reports | Working |  |
| Profile Settings | Working |  |

## Support Admin
| Page | Status | Limits |
|---|---|---|
| Support Dashboard | Working |  |
| Support Tickets | Working |  |
| Ticket Details | Working |  |
| Organisation Support | Working |  |
| Issue Categories | Working |  |
| Ticket Priorities | Working |  |
| Ticket Status | Working |  |
| Resolution History | Working |  |
| Support Reports | Working |  |
| Profile Settings | Working |  |

## Finance Admin
| Page | Status | Limits |
|---|---|---|
| Finance Dashboard | Working |  |
| Platform Payments | Working | Charges are recorded by hand; no payment gateway |
| Subscription Payments | Working | Charges are recorded by hand; no payment gateway |
| Outstanding | Working |  |
| Payment History | Working |  |
| Refund Records | Working |  |
| Revenue Reports | Working |  |
| Invoice Records | Working |  |
| Finance Settings | Working |  |

## Organisation Owner
| Page | Status | Limits |
|---|---|---|
| Dashboard | Working |  |
| Revenue Intelligence | Working |  |
| Reports | Working |  |
| Leads | Working |  |
| Patients | Working |  |
| Follow-ups | Working |  |
| Appointments | Working |  |
| Services | Working |  |
| Treatment Conversions | Working |  |
| Invoices | Working | PDF download covers Latin text only; use Print for other scripts |
| Payments | Working |  |
| Staff | Working |  |
| Branches | Working |  |
| Tasks | Working |  |
| Notifications | Working | Reminders are sent by staff from their own apps; none are sent automatically |
| Subscription | Working |  |
| Organisation Settings | Working |  |
| User Management | Working |  |
| Permissions | Working | Module on/off per role; not per person or per action |
| Documents | Working | Organisation files up to 5 MB; not linked to individual patients |
| Profile Settings | Working |  |

## Clinic Admin
| Page | Status | Limits |
|---|---|---|
| Clinic Dashboard | Working |  |
| Lead Management | Working |  |
| Patient Management | Working |  |
| Follow-up Management | Working |  |
| Appointments | Working |  |
| Service Conversion | Working |  |
| Invoices | Working | PDF download covers Latin text only; use Print for other scripts |
| Payments | Working |  |
| Revenue Reports | Working |  |
| Staff Management | Working |  |
| Branch Management | Working |  |
| Task Management | Working |  |
| Notifications | Working | Reminders are sent by staff from their own apps; none are sent automatically |
| Documents | Working | Organisation files up to 5 MB; not linked to individual patients |
| Clinic Settings | Working |  |

## Branch Manager
| Page | Status | Limits |
|---|---|---|
| Branch Dashboard | Working |  |
| Branch Leads | Working |  |
| Patient Overview | Working |  |
| Follow-ups | Working |  |
| Appointments | Working |  |
| Staff Performance | Working |  |
| Revenue Performance | Working |  |
| Tasks | Working |  |
| Branch Reports | Working |  |
| Profile Settings | Working |  |

## Receptionist
| Page | Status | Limits |
|---|---|---|
| Reception Dashboard | Working |  |
| New Enquiry | Working |  |
| Patient Registration | Working |  |
| Lead Search | Working |  |
| Appointment Booking | Working |  |
| Appointment Calendar | Working |  |
| Check-in | Working |  |
| Follow-up Updates | Working |  |
| Profile Settings | Working |  |

## Counsellor
| Page | Status | Limits |
|---|---|---|
| Counsellor Dashboard | Working |  |
| Assigned Leads | Working |  |
| Lead Details | Working |  |
| Follow-ups | Working |  |
| Follow-up Calendar | Working |  |
| Counselling Activities | Working |  |
| Service Conversion | Working |  |
| Pending Decisions | Working |  |
| Tasks | Working |  |
| Performance | Working |  |
| Profile Settings | Working |  |

## Doctor
| Page | Status | Limits |
|---|---|---|
| Doctor Dashboard | Working |  |
| My Appointments | Working |  |
| Appointment Details | Working |  |
| Assigned Patients | Working |  |
| Service Workflow | Working |  |
| Appointment History | Working |  |
| Profile Settings | Working |  |

## Finance Staff
| Page | Status | Limits |
|---|---|---|
| Finance Dashboard | Working |  |
| Invoices | Working | PDF download covers Latin text only; use Print for other scripts |
| Create Invoice | Working |  |
| Payments | Working |  |
| Record Payment | Working |  |
| Outstanding | Working | Reminders are sent by staff from their own apps |
| Payment History | Working |  |
| Receipts | Working | Shows the latest 40; PDF covers Latin text only |
| Financial Reports | Working |  |
| Documents | Working | Organisation files up to 5 MB; not linked to individual patients |
| Profile Settings | Working |  |

Total: 134 pages across 11 roles.
