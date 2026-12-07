-- Large-data support: indexes for paged lists and searches, an invoice view with balances, and "working set" loaders.
-- Safe to run on a project that already has 0001-0005.

-- Invoice totals, paid amount, balance and status, computed once in the database. Runs with the caller's access (row level security applies).
create view public.invoice_view with (security_invoker = true) as
select i.*, t.total, coalesce(p.paid, 0) as paid,
  case when i.cancelled then 0 else t.total - coalesce(p.paid, 0) end as balance,
  case when i.cancelled then 'Cancelled'
       when t.total - coalesce(p.paid, 0) <= 0 then 'Paid'
       when i.due < app.today() then 'Overdue'
       when coalesce(p.paid, 0) > 0 then 'Partial' else 'Unpaid' end as status
from public.invoices i
cross join lateral (select round((i.amount - i.discount) * (1 + i.tax_rate / 100)) as total) t
left join lateral (select sum(case when x.kind = 'Refund' then -x.amount else x.amount end) as paid
                   from public.payments x where x.organisation_id = i.organisation_id and x.invoice_id = i.id) p on true;
grant select on public.invoice_view to authenticated, service_role;

-- Invoices a screen needs: recent ones, anything still unpaid, and any invoice that took a payment since the cutoff.
create function public.working_invoices(org text, cutoff date) returns setof public.invoice_view language sql stable set search_path = '' as $$
  select v.* from public.invoice_view v where v.organisation_id = org and (v.date >= cutoff or v.balance > 0 or exists (
    select 1 from public.payments p where p.organisation_id = v.organisation_id and p.invoice_id = v.id and p.date >= cutoff)) $$;
-- Every payment of those invoices, so balances computed in the browser are complete.
create function public.working_payments(org text, cutoff date) returns setof public.payments language sql stable set search_path = '' as $$
  select p.* from public.payments p join public.working_invoices(org, cutoff) w on w.id = p.invoice_id and w.organisation_id = p.organisation_id where p.organisation_id = org $$;

create index leads_by_created on public.leads (organisation_id, created desc);
create index leads_by_listing on public.leads (organisation_id, created_at desc, id);
create index leads_by_status on public.leads (organisation_id, status);
create index patients_by_registered on public.patients (organisation_id, registered desc, id);
create index appointments_by_date on public.appointments (organisation_id, date desc, time desc, id);
create index invoices_by_date on public.invoices (organisation_id, date desc, id);
create index payments_by_date on public.payments (organisation_id, date desc, id);
create index payments_by_invoice on public.payments (organisation_id, invoice_id);
create index followups_by_date on public.followups (organisation_id, date desc, id);
create index tasks_by_due on public.staff_tasks (organisation_id, due);
create index cases_by_updated on public.treatment_plans (organisation_id, updated desc, id);

-- Fast "contains" search on names and phone numbers.
do $$ declare ns text; begin
  begin create extension if not exists pg_trgm; exception when others then null; end;
  select n.nspname into ns from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm';
  if ns is not null then
    execute format('create index leads_search on public.leads using gin (name %1$I.gin_trgm_ops, phone %1$I.gin_trgm_ops)', ns);
    execute format('create index patients_search on public.patients using gin (name %1$I.gin_trgm_ops, phone %1$I.gin_trgm_ops)', ns);
    execute format('create index invoices_search on public.invoices using gin (patient %1$I.gin_trgm_ops, id %1$I.gin_trgm_ops)', ns);
  end if;
end $$;

grant execute on function public.working_invoices(text, date), public.working_payments(text, date) to authenticated, service_role;
