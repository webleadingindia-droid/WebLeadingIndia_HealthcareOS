# Security and privacy

## Built in
- RLS on every public table; organisation and branch isolation; counsellors and doctors limited to their own work.
- Support and platform roles have no policy on patient, lead, appointment or billing tables.
- Tokens in httpOnly cookies; cross-site POSTs rejected; input whitelisted and validated on the server.
- Service role key used only in `/api/invite`, after checking the caller may grant that role.
- Owner permission switches and platform feature switches are enforced by restrictive database policies (patients, leads, follow-ups, appointments, conversions, invoices, payments).
- Organisation files are private, downloaded only as attachments, limited by type and size. Files are not virus-scanned.
- Signed-in sessions end after 30 minutes idle.
- Reminder links open WhatsApp, SMS or email with the patient's name and message; get consent before contacting people.
- Payments are append-only; no overpayment; recovery comes only from real late payments.
- Audit log written by database triggers; security headers; safe error messages.

## Your responsibility before real patient data (India DPDP Act, 2023 and DPDP Rules, 2025)
Check with a qualified lawyer; this is not legal advice, and obligations phase in over time.
- Who is Data Fiduciary (the healthcare business) and who is Data Processor (you), with a written agreement.
- Notice and consent wording, purpose limitation, and consent for marketing follow-ups.
- Processes for access, correction, erasure and grievance requests (no self-service screen exists).
- Retention periods, including financial record keeping.
- Breach notification procedure.
- Extra rules for children's data.
- Hosting location, backups, staff access reviews, two-factor sign-in on Supabase and hosting accounts.
- An independent security review.
- GST treatment and invoice format with your accountant.
