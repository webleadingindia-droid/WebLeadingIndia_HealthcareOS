# Project status (5 December 2026)

## Phase
Phase 1 (frontend) and Phase 2 (Supabase backend) are **code complete**, built on the owner's modified Phase 1.
**Not yet done: running on real Next.js and a real Supabase project.** Both need the owner's computer and credentials.

## Architecture
Next.js App Router. One role-aware route `app/[panel]/[[...slug]]`. A single store interface: demo data in the browser,
or live data through server routes that call Supabase REST/Auth with the user's token (httpOnly cookies).
Database RLS decides access. No Supabase SDK, so no new npm packages.

## How it was verified (no Next.js or Supabase available in the build environment)
Next.js was replaced by small test stand-ins (link, navigation, cookies); the real screens and API route code ran in Chromium.
| Check | Result |
|---|---|
| Migrations 0001–0004 on PostgreSQL 16 with a stub `auth` schema | apply cleanly |
| Security, permission and money-rule tests | 65/65 pass |
| Live-mode end-to-end (Supabase, including file storage, replaced by a local stand-in) | 52/52 pass |
| Live pages across 11 roles | 134 render |
| Demo pages at 1440, 768, 390 px | 134 each, no console errors or page overflow |
| Demo click test | 22 table rows and 455 buttons, no errors |
| New feature checks in demo mode | 53/53 pass |
| TypeScript | no errors apart from those caused by React and react-dom types being unavailable |
| `npm install`, `next build`, lint, real Supabase connection and storage | **NOT RUN** |

## Added on 5 December
- Report builder with date filters (12 organisation reports), CSV and print.
- Revenue Intelligence views: leakage, pending, collections, lost, recovered, branches, staff.
- Separate dashboards for Owner, Clinic Admin and Branch Manager; separate platform analytics, SaaS overview, payment records and support reports.
- Staff role and branch change, patient editing, refunds, new plans, subscription charges.
- Enforced module permissions and feature switches (migration 0004).
- Manual WhatsApp, SMS and email reminders; Documents screen with private storage; invoice and receipt PDF download; idle sign-out.
- Fixed: a refunded late payment no longer counts as recovered revenue; payment totals are net of refunds.

## Fixed in this round
- Lead rows (Owner, Clinic Admin, Branch Manager) did not open the lead.
- Ticket search results for Super Owner and SaaS Admin did not open the ticket.

## Database and Supabase status
Migrations written and tested locally. **Not applied to any Supabase project. Connectivity not confirmed.**

## Known limits
- No automatic reminders (needs an SMS/WhatsApp/email provider and a scheduler). Staff send them with one click.
- No two-step verification and no payment gateway.
- Plan limits are enforced in the database (round 3); expiry is checked at request time, not by a scheduler.
- Permissions switch whole modules per role, not individual people or actions.
- Notifications are created only for new appointments and assigned tasks; "read" is shared for organisation-wide notices.
- PDF download covers Latin characters only; browser Print handles other scripts.
- Not used from the requested stack: shadcn/ui, Recharts, TanStack Table, React Hook Form, lucide-react (package installs were unavailable). No Edge Functions.
- Live mode: big lists are paged on the server; dashboards and reports use the recent window (see Round 4).
- The public website is now 7 pages (Home, Features, Solutions, How it works, Pricing, Security, Contact) with screenshots, built with Tailwind server components; it has no invented clients, testimonials or numbers, and no legal pages (privacy policy and terms need your own text). Pricing numbers are copied from the seed plans.
- The earlier note still applies: add your real contact details in the environment file.
- Login rate limiting relies on Supabase Auth.

## Next task
1. `npm install`, `npm run typecheck`, `npm run build` on your computer. Report any error text.
2. Create the Supabase project and follow README steps.
3. Test one user per role with fictional data before any real patient data.

## Commands
    npm install
    npm run dev

## Round 3 (2026-12-06)
Migration 0005; limits, expiry, plan modules, login ID + temporary password, clinic help desk, branding, website enquiries, new public website, hidden /demo. Tests: DB 94 checks, live e2e 71, demo 53, 138 routes at 3 widths. 

## Round 4 (2026-12-06): server-side pagination and scale
Migrations 0006 (invoice_view, working-set functions, listing and search indexes) and 0007 (fast, cache-safe permission checks). `/api/list` pages leads, patients, invoices, payments, appointments (history) with server search, filters, sort and totals. `/api/data` loads only the last 215 days plus open items; `extend()` loads earlier ranges for reports; `ensure()` loads old records for detail screens. Name pickers in the invoice and booking forms search the server.
Measured on a local PostgreSQL with 100,000 leads, patients, invoices and payments (row-level security on, owner role): one page of 10 about 4 ms, deep page (offset 5,000) about 40 ms, total count of all leads about 0.7 s, status count about 0.1 s, name search about 0.9 s. Opening the app loads the working set: about 4 s for the invoice and payment working set in this test, where 20% of all invoices were deliberately left unpaid, which is far higher than a normal clinic.
Still window-based, not paged: dashboards, calendar, follow-up screens, task lists, reports (they load earlier ranges on request). Duplicate-phone warnings in the browser look only at the window; the database still rejects true duplicates.
Not tested here: a real Supabase project (no credentials), numbers on Supabase's hosted hardware.
