-- Healthcare Revenue OS: tables, constraints and indexes.
create schema if not exists app;

create function app.new_id() returns text language sql volatile as $$ select replace(gen_random_uuid()::text, '-', '') $$;
create function app.today() returns date language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create table public.roles (key text primary key, name text not null, area text not null check (area in ('platform','org')));
insert into public.roles values
 ('super-owner','Super Owner','platform'),('saas-admin','SaaS Admin','platform'),('support','Support Admin','platform'),('finance','Finance Admin','platform'),
 ('owner','Organisation Owner','org'),('clinic','Clinic Admin','org'),('branch','Branch Manager','org'),('reception','Receptionist','org'),
 ('counsellor','Counsellor','org'),('doctor','Doctor','org'),('billing','Finance Staff','org');

create table public.permissions (role_key text not null references public.roles, module text not null, primary key (role_key, module));
insert into public.permissions
select r, m from (values
 ('owner','{leads,patients,followups,appointments,conversions,invoices,payments,revenue,staff,reports}'::text[]),
 ('clinic','{leads,patients,followups,appointments,conversions,invoices,payments,revenue,staff,reports}'),
 ('branch','{leads,patients,followups,appointments,revenue,reports}'),
 ('reception','{leads,patients,followups,appointments}'),
 ('counsellor','{leads,followups,conversions}'),
 ('doctor','{patients,appointments,conversions}'),
 ('billing','{patients,invoices,payments,reports}')) v(r, ms), unnest(ms) m;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '', email text not null default '', phone text,
  last_active date, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.platform_admins (
  user_id uuid primary key references public.profiles on delete cascade,
  role_key text not null references public.roles check (role_key in ('super-owner','saas-admin','support','finance')),
  active boolean not null default true, created_at timestamptz not null default now());

create table public.subscription_plans (
  id text primary key default app.new_id(), name text not null unique, price numeric(12,2) not null check (price >= 0),
  users int not null check (users >= 0), branches int not null check (branches >= 0), storage_gb int not null check (storage_gb >= 0),
  features text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.organisations (
  id text primary key default app.new_id(), name text not null unique, type text not null, city text not null default '',
  plan text not null references public.subscription_plans(name) on update cascade,
  status text not null default 'Trial' check (status in ('Active','Trial','Expired','Suspended','Pending')),
  owner_name text not null default '', owner_email text not null default '', storage_gb numeric not null default 0 check (storage_gb >= 0),
  joined date not null default app.today(), created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.subscriptions (
  id text primary key default app.new_id(), organisation_id text not null references public.organisations on delete cascade,
  plan text not null, amount numeric(12,2) not null check (amount >= 0), date date not null default app.today(), due date not null,
  status text not null default 'Due' check (status in ('Paid','Due','Overdue','Refunded')), method text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.user_roles (
  organisation_id text not null references public.organisations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  role_key text not null references public.roles check (role_key in ('owner','clinic','branch','reception','counsellor','doctor','billing')),
  status text not null default 'Active' check (status in ('Active','Invited','Disabled')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, user_id));

create table public.branches (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  name text not null check (length(name) between 1 and 120), city text not null default '', phone text not null default '', manager text not null default '',
  status text not null default 'Active' check (status in ('Active','Inactive')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), unique (organisation_id, name));

create table public.user_branch_access (
  organisation_id text not null, user_id uuid not null, branch_id text not null,
  primary key (organisation_id, user_id, branch_id),
  foreign key (organisation_id, user_id) references public.user_roles on delete cascade,
  foreign key (organisation_id, branch_id) references public.branches on delete cascade);

create table public.lead_sources (name text primary key);
insert into public.lead_sources values ('Website'),('Google Ads'),('Facebook'),('Walk-in'),('Doctor Referral'),('Patient Referral'),('Phone Call'),('Health Camp');

create table public.services (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  name text not null, department text not null, price numeric(12,2) not null check (price >= 0), active text not null default 'Yes' check (active in ('Yes','No')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), unique (organisation_id, name));

-- Tenant tables keep the display names the screens use; triggers (0002) resolve them to checked ids.
create table public.leads (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  name text not null check (length(name) between 1 and 200), phone text not null check (phone ~ '^[6-9][0-9]{9}$'), email text not null default '',
  source text not null, service text not null, counsellor text not null default '', counsellor_id uuid references public.profiles,
  branch text not null, branch_id text not null,
  status text not null default 'New' check (status in ('New','Contacted','Consultation','Quoted','Pending Decision','Converted','Lost')),
  priority text not null default 'Medium' check (priority in ('High','Medium','Low')),
  value numeric(12,2) not null default 0 check (value >= 0), next_followup date, notes text not null default '', lost_reason text,
  created date not null default app.today(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), unique (organisation_id, phone),
  foreign key (organisation_id, branch_id) references public.branches);

create table public.lead_activities (
  organisation_id text not null, id text not null default app.new_id(), lead_id text not null, actor_id uuid, activity text not null,
  created_at timestamptz not null default now(), primary key (organisation_id, id),
  foreign key (organisation_id, lead_id) references public.leads on delete cascade);

create table public.patients (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  name text not null check (length(name) between 1 and 200), phone text not null, email text not null default '',
  gender text not null default '', age int not null default 0 check (age between 0 and 120), city text not null default '',
  branch text not null, branch_id text not null, lead_id text, registered date not null default app.today(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), unique (organisation_id, phone, name),
  foreign key (organisation_id, branch_id) references public.branches,
  foreign key (organisation_id, lead_id) references public.leads);

create table public.followups (
  organisation_id text not null, id text not null default app.new_id(), lead_id text not null,
  patient text not null, staff text not null default '', staff_id uuid references public.profiles, branch text not null, branch_id text not null,
  date date not null, time text not null default '10:00', channel text not null check (channel in ('Call','WhatsApp','Email','Visit')),
  status text not null default 'Open' check (status in ('Open','Done')), outcome text not null default '', notes text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id),
  foreign key (organisation_id, lead_id) references public.leads on delete cascade,
  foreign key (organisation_id, branch_id) references public.branches);

create table public.appointments (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  patient text not null, doctor text not null, doctor_id uuid references public.profiles, department text not null,
  branch text not null, branch_id text not null, date date not null, time text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]'),
  type text not null, status text not null default 'Scheduled' check (status in ('Scheduled','Checked-in','Completed','Cancelled','No-show')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), foreign key (organisation_id, branch_id) references public.branches);
create unique index appointments_no_double_booking on public.appointments (organisation_id, doctor, date, time) where status <> 'Cancelled';

create table public.treatment_plans (
  organisation_id text not null, id text not null default app.new_id(), lead_id text not null,
  patient text not null, service text not null, branch text not null, branch_id text not null,
  counsellor text not null default '', counsellor_id uuid references public.profiles, doctor text not null default '', doctor_id uuid references public.profiles,
  stage text not null default 'Interested' check (stage in ('Interested','Consultation','Proposed','Pending Decision','Started','Completed','Lost')),
  consultation text not null default 'Pending' check (consultation in ('Pending','Done')),
  estimated numeric(12,2) not null default 0 check (estimated >= 0), quoted numeric(12,2) not null default 0 check (quoted >= 0),
  lost_reason text not null default '', updated date not null default app.today(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), unique (organisation_id, lead_id),
  foreign key (organisation_id, lead_id) references public.leads on delete cascade,
  foreign key (organisation_id, branch_id) references public.branches);

create table public.invoices (
  organisation_id text not null references public.organisations on delete restrict, id text not null,
  patient text not null, lead_id text, service text not null, branch text not null, branch_id text not null,
  date date not null, due date not null, amount numeric(12,2) not null check (amount > 0),
  discount numeric(12,2) not null default 0 check (discount >= 0), tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 28),
  cancelled boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), check (discount <= amount), check (due >= date),
  foreign key (organisation_id, branch_id) references public.branches,
  foreign key (organisation_id, lead_id) references public.leads);

create table public.payments (
  organisation_id text not null, id text not null default app.new_id(), invoice_id text not null, date date not null,
  amount numeric(12,2) not null check (amount > 0), method text not null, reference text not null default '',
  kind text not null default 'Payment' check (kind in ('Payment','Refund')), recorded_by uuid default auth.uid(),
  created_at timestamptz not null default now(), primary key (organisation_id, id),
  foreign key (organisation_id, invoice_id) references public.invoices);

create table public.revenue_recovery_events (
  organisation_id text not null, payment_id text not null, invoice_id text not null, amount numeric(12,2) not null,
  due date not null, received date not null, created_at timestamptz not null default now(),
  primary key (organisation_id, payment_id),
  foreign key (organisation_id, payment_id) references public.payments,
  foreign key (organisation_id, invoice_id) references public.invoices);

create table public.staff_tasks (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  title text not null, assignee text not null, assignee_id uuid references public.profiles, branch text not null, branch_id text not null,
  due date not null, priority text not null default 'Medium' check (priority in ('High','Medium','Low')),
  status text not null default 'To do' check (status in ('To do','In progress','Done')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organisation_id, id), foreign key (organisation_id, branch_id) references public.branches);

create table public.notifications (
  organisation_id text not null references public.organisations on delete cascade, id text not null default app.new_id(),
  user_id uuid references public.profiles on delete cascade, title text not null, body text not null default '',
  type text not null check (type in ('Follow-up','Appointment','Payment','System')), date date not null default app.today(),
  read boolean not null default false, created_at timestamptz not null default now(), primary key (organisation_id, id));

create table public.support_tickets (
  id text primary key default app.new_id(), organisation_id text not null references public.organisations on delete cascade,
  subject text not null, category text not null, priority text not null check (priority in ('High','Medium','Low')),
  status text not null default 'Open' check (status in ('Open','In progress','Waiting','Resolved')),
  assignee text not null default '', created date not null default app.today(), resolution text not null default '',
  messages jsonb not null default '[]' check (jsonb_typeof(messages) = 'array'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (status <> 'Resolved' or resolution <> ''));

create table public.audit_logs (
  id bigint generated always as identity primary key, organisation_id text, actor_id uuid, actor text not null default '',
  action text not null, entity text not null, created_at timestamptz not null default now());

create table public.app_settings (
  scope text not null, key text not null, value jsonb not null, updated_at timestamptz not null default now(), primary key (scope, key));

create index on public.user_roles (user_id);
create index on public.leads (organisation_id, branch_id, status);
create index on public.leads (organisation_id, counsellor_id);
create index on public.followups (organisation_id, status, date);
create index on public.followups (organisation_id, lead_id);
create index on public.appointments (organisation_id, date);
create index on public.appointments (organisation_id, doctor_id);
create index on public.invoices (organisation_id, branch_id, due);
create index on public.payments (organisation_id, invoice_id);
create index on public.patients (organisation_id, lead_id);
create index on public.staff_tasks (organisation_id, assignee_id);
create index on public.subscriptions (organisation_id);
create index on public.support_tickets (organisation_id, status);
create index on public.audit_logs (organisation_id, created_at desc);
