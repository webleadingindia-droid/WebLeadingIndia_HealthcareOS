# WEB LEADING INDIA · Healthcare Revenue OS
Recover More. Grow Smarter. Multi-tenant healthcare revenue SaaS (web only). Next.js App Router, TypeScript, Tailwind, Supabase.

## Run on Windows (demo mode, no setup)
Needs Node.js 20.9 or newer. In PowerShell or Command Prompt, inside the project folder:

    npm install
    npm run dev

Open http://localhost:3000. Pick any of the 11 panels. Data is fictional and stays in your browser.

Before deploying, run `npm run typecheck` and `npm run build`.

## Connect Supabase (live mode)
1. Create a project at supabase.com. Choose a region suited to your data (for example Mumbai).
2. SQL Editor: run these files in order, one at a time:
   `supabase/migrations/0001_schema.sql`, `0002_functions.sql`, `0003_rls.sql`, `0004_access_controls.sql`, `0005_saas_controls.sql`, `0006_scale.sql`, `0007_fast_policies.sql`, then `supabase/seed.sql` (plans only).
   If you already ran an earlier version, run only the files newer than the last one you ran (for example 0006 and 0007 after the previous ZIP).
3. Authentication settings:
   - Turn **off** public sign-ups (people join by invitation).
   - URL Configuration: Site URL `http://localhost:3000`, and add `http://localhost:3000/reset-password` to Redirect URLs.
   - Minimum password length 8 or more.
   - Set up your own SMTP before real use; the built-in email sender is heavily limited.
4. Create your own user: Authentication > Users > Add user (with a password, auto-confirmed).
5. Edit the email in `supabase/first-admin.sql` and run it. You are now Super Owner.
6. Copy `.env.example` to `.env.local` and fill in the values (`copy .env.example .env.local`).
   Never share or commit the service role key.
7. `npm run dev`, then open http://localhost:3000/login. After changing env values, restart (and rebuild for production).

## First-time order in live mode
1. Super Owner: add an organisation, set its status to Active or Trial.
2. Super Owner > User Management: invite the organisation owner.
3. Owner: add branches, then services, then invite staff (branch managers and receptionists need a branch).
4. Add counsellors and doctors before assigning leads and appointments to them.

Names must be unique within an organisation, because records are assigned by name.

## Database tests
`supabase/tests/run.sh <connection-string>` runs 65 isolation, role, permission and money-rule checks.
It needs plain PostgreSQL 15+ and an **empty throwaway database**. Never point it at your Supabase project.

## Layout
- `src/app` routes, login, API (`/api/auth`, `/api/data`, `/api/invite`, `/api/files`)
- `src/features` screens, `src/components` shared UI, `src/layouts` shell
- `src/server` Supabase access (server only), `src/lib` store, scope, revenue rules
- `src/data` role navigation and demo data
- `supabase` migrations, seed, tests

See `PROJECT_STATUS.md`, `FRONTEND_COMPLETION_REPORT.md` and `SECURITY_PRIVACY.md`.

## Round 3 additions (run `supabase/migrations/0005_saas_controls.sql`)
- Plan limits (users, branches, storage) enforced by the database; per-organisation overrides in Organisation details → Edit.
- Trial and subscriptions end automatically on "Valid till"; a paid subscription charge extends access by one month.
- Plans decide which modules are on (Subscription Plans → modules).
- Admin and owners can create a login ID + temporary password (shown once; the person must choose their own at first sign-in) or send an email invitation. Needs SUPABASE_SERVICE_ROLE_KEY on the server.
- Clinic sign-in page `/login?org=<code>` with clinic name and logo; logo and address on invoices.
- Help and Support for clinics; Website Enquiries for the platform team.
- Public website (round 5, 7 pages with screenshots): `/` Home, `/features`, `/solutions` (by role and clinic type), `/how-it-works`, `/pricing` (3 plans, comparison table, FAQ), `/security`, `/contact` (enquiry form). Content lives in `src/data/marketing.ts`; screenshots in `public/site/` (from the sample-data view, no real patient data). Plan prices there mirror `supabase/seed.sql`: if you change a plan in the platform panel, update `PLANS` in `marketing.ts` too. Sample-data app at the unlinked `/demo`. Optional env: NEXT_PUBLIC_CONTACT_EMAIL, NEXT_PUBLIC_CONTACT_PHONE.
- Known limits: lists still load fully into the browser (no server pagination yet); the PDF does not include the logo (screen and print do); no online payments, 2FA or automatic WhatsApp/SMS.

## Big data: how lists load (run `0006_scale.sql` and `0007_fast_policies.sql`)
- **Paged on the server, one page at a time:** Leads, Patients, Invoices, Outstanding, Payments, Appointment history, and name search (lead search, patient pickers in the invoice and booking forms). Search, filters, sorting, totals and CSV export all run on the server (`/api/list`), so the browser never holds the whole table.
- **Recent window:** dashboards, calendar, follow-ups, tasks and the report screens work on the last 215 days plus every open item (unpaid invoices, open follow-ups, unfinished cases, enquiries still in progress). Reports show "Last 30 days" first; choosing an earlier range (or All time) loads the earlier records from the server at that moment.
- **Older records** open by id on their detail screens (lead, patient, invoice, appointment) and load on demand.
- Invoice totals, paid amounts, balances and statuses are computed in the database (`invoice_view`), never typed in; money is still only counted from recorded payments.
- Migration 0007 makes the row-level security checks remember their answer within a transaction (cleared automatically whenever roles, organisations, branch access, platform admins or settings change). Without it, counting 100,000 rows took about 15 seconds; with it, about 0.7 second. Access rules themselves are unchanged and are covered by the database tests.
- Demo mode keeps its in-browser sample data and tables.
