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
   `supabase/migrations/0001_schema.sql`, `0002_functions.sql`, `0003_rls.sql`, `0004_access_controls.sql`, then `supabase/seed.sql` (plans only).
   If you already ran the first three on an earlier version, run only `0004_access_controls.sql`.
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
