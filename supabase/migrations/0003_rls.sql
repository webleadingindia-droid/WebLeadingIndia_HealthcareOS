-- Row level security on every table. Anything not granted here is denied.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy read on public.roles for select to authenticated using (true);
create policy read on public.permissions for select to authenticated using (true);
create policy read on public.lead_sources for select to authenticated using (true);

create policy read on public.profiles for select to authenticated using (
  id = auth.uid() or app.platform_role() in ('super-owner','saas-admin')
  or exists (select 1 from public.user_roles u where u.user_id = profiles.id and app.org_role(u.organisation_id) is not null));
create policy self on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy read on public.platform_admins for select to authenticated using (user_id = auth.uid() or app.platform_role() = 'super-owner');
create policy manage on public.platform_admins for update to authenticated using (app.platform_role() = 'super-owner' and user_id <> auth.uid()) with check (app.platform_role() = 'super-owner');

create policy read on public.subscription_plans for select to authenticated using (true);
create policy manage on public.subscription_plans for all to authenticated using (app.platform_role() in ('super-owner','saas-admin')) with check (app.platform_role() in ('super-owner','saas-admin'));

create policy read on public.organisations for select to authenticated using (app.platform_role() is not null or app.org_role(id) is not null);
create policy create_org on public.organisations for insert to authenticated with check (app.platform_role() in ('super-owner','saas-admin'));
create policy update_org on public.organisations for update to authenticated using (app.platform_role() in ('super-owner','saas-admin')) with check (app.platform_role() in ('super-owner','saas-admin'));
create policy delete_pending on public.organisations for delete to authenticated using (app.platform_role() = 'super-owner' and status = 'Pending');

create policy read on public.subscriptions for select to authenticated using (app.platform_role() in ('super-owner','saas-admin','finance') or app.org_role(organisation_id) = 'owner');
create policy manage on public.subscriptions for all to authenticated using (app.platform_role() in ('super-owner','finance')) with check (app.platform_role() in ('super-owner','finance'));

create policy read on public.user_roles for select to authenticated using (user_id = auth.uid() or app.org_role(organisation_id) is not null or app.platform_role() in ('super-owner','saas-admin'));
-- Owners manage everyone but themselves; clinic admins cannot touch or create owners and admins.
create policy manage on public.user_roles for update to authenticated
  using (user_id <> auth.uid() and (app.org_role(organisation_id) = 'owner' or (app.org_role(organisation_id) = 'clinic' and role_key not in ('owner','clinic'))
         or (app.platform_role() in ('super-owner','saas-admin') and role_key = 'owner')))
  with check (app.org_role(organisation_id) = 'owner' or (app.org_role(organisation_id) = 'clinic' and role_key not in ('owner','clinic'))
         or (app.platform_role() in ('super-owner','saas-admin') and role_key = 'owner'));

create policy read on public.user_branch_access for select to authenticated using (app.org_role(organisation_id) is not null);
create policy manage on public.user_branch_access for all to authenticated using (app.org_role(organisation_id) in ('owner','clinic') and user_id <> auth.uid()) with check (app.org_role(organisation_id) in ('owner','clinic') and user_id <> auth.uid());

create policy read on public.branches for select to authenticated using (app.org_role(organisation_id) is not null);
create policy manage on public.branches for all to authenticated using (app.org_role(organisation_id) in ('owner','clinic')) with check (app.org_role(organisation_id) in ('owner','clinic'));
create policy read on public.services for select to authenticated using (app.org_role(organisation_id) is not null);
create policy manage on public.services for all to authenticated using (app.org_role(organisation_id) in ('owner','clinic')) with check (app.org_role(organisation_id) in ('owner','clinic'));

create policy read on public.leads for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'));
create policy add on public.leads for insert to authenticated with check (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'));
create policy edit on public.leads for update to authenticated
  using (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'))
  with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'));
create policy remove on public.leads for delete to authenticated using (app.org_role(organisation_id) in ('owner','clinic'));

create policy read on public.lead_activities for select to authenticated using (
  exists (select 1 from public.leads l where l.organisation_id = lead_activities.organisation_id and l.id = lead_id));

create policy read on public.patients for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic,billing}', '{branch,reception}')
  or (app.org_role(organisation_id) = 'counsellor' and exists (select 1 from public.leads l where l.organisation_id = patients.organisation_id and l.id = patients.lead_id))
  or (app.org_role(organisation_id) = 'doctor' and exists (select 1 from public.appointments a where a.organisation_id = patients.organisation_id and a.patient = patients.name and a.doctor_id = auth.uid())));
create policy add on public.patients for insert to authenticated with check (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}')
  or (app.org_role(organisation_id) = 'counsellor' and exists (select 1 from public.leads l where l.organisation_id = patients.organisation_id and l.id = patients.lead_id)));
create policy edit on public.patients for update to authenticated using (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}')) with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}'));

create policy read on public.followups for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (staff_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'));
create policy add on public.followups for insert to authenticated with check (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (staff_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'));
create policy edit on public.followups for update to authenticated
  using (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (staff_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'))
  with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (staff_id = auth.uid() and app.org_role(organisation_id) = 'counsellor'));

create policy read on public.appointments for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (doctor_id = auth.uid() and app.org_role(organisation_id) = 'doctor'));
create policy add on public.appointments for insert to authenticated with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}'));
create policy edit on public.appointments for update to authenticated
  using (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (doctor_id = auth.uid() and app.org_role(organisation_id) = 'doctor'))
  with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch,reception}') or (doctor_id = auth.uid() and app.org_role(organisation_id) = 'doctor'));

-- Treatment plans are created by the lead trigger only.
create policy read on public.treatment_plans for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}')
  or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor') or (doctor_id = auth.uid() and app.org_role(organisation_id) = 'doctor'));
create policy edit on public.treatment_plans for update to authenticated
  using (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}') or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor') or (doctor_id = auth.uid() and app.org_role(organisation_id) = 'doctor'))
  with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}') or (counsellor_id = auth.uid() and app.org_role(organisation_id) = 'counsellor') or (doctor_id = auth.uid() and app.org_role(organisation_id) = 'doctor'));

create policy read on public.invoices for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic,billing}', '{branch}')
  or (app.org_role(organisation_id) = 'counsellor' and exists (select 1 from public.leads l where l.organisation_id = invoices.organisation_id and l.id = invoices.lead_id)));
create policy add on public.invoices for insert to authenticated with check (app.org_role(organisation_id) in ('owner','clinic','billing'));
create policy edit on public.invoices for update to authenticated using (app.org_role(organisation_id) in ('owner','clinic','billing')) with check (app.org_role(organisation_id) in ('owner','clinic','billing'));

-- Payments are an append-only ledger: no update or delete policy exists.
create policy read on public.payments for select to authenticated using (
  exists (select 1 from public.invoices i where i.organisation_id = payments.organisation_id and i.id = invoice_id));
create policy add on public.payments for insert to authenticated with check (app.org_role(organisation_id) in ('owner','clinic','billing'));
create policy read on public.revenue_recovery_events for select to authenticated using (
  exists (select 1 from public.invoices i where i.organisation_id = revenue_recovery_events.organisation_id and i.id = invoice_id));

create policy read on public.staff_tasks for select to authenticated using (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}') or (assignee_id = auth.uid() and app.org_role(organisation_id) is not null));
create policy add on public.staff_tasks for insert to authenticated with check (
  app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}') or (assignee_id = auth.uid() and app.org_role(organisation_id) is not null));
create policy edit on public.staff_tasks for update to authenticated
  using (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}') or (assignee_id = auth.uid() and app.org_role(organisation_id) is not null))
  with check (app.can(organisation_id, branch_id, '{owner,clinic}', '{branch}') or (assignee_id = auth.uid() and app.org_role(organisation_id) is not null));

create policy read on public.notifications for select to authenticated using (app.org_role(organisation_id) is not null and (user_id is null or user_id = auth.uid()));
create policy mark on public.notifications for update to authenticated using (app.org_role(organisation_id) is not null and (user_id is null or user_id = auth.uid())) with check (app.org_role(organisation_id) is not null);

create policy read on public.support_tickets for select to authenticated using (app.platform_role() in ('super-owner','saas-admin','support') or app.org_role(organisation_id) = 'owner');
create policy add on public.support_tickets for insert to authenticated with check (app.platform_role() in ('super-owner','saas-admin','support') or app.org_role(organisation_id) = 'owner');
create policy edit on public.support_tickets for update to authenticated using (app.platform_role() in ('super-owner','saas-admin','support')) with check (app.platform_role() in ('super-owner','saas-admin','support'));

create policy read on public.audit_logs for select to authenticated using (app.platform_role() = 'super-owner' or app.org_role(organisation_id) = 'owner');

-- Settings scope is 'platform', 'user:<uid>' or an organisation id.
create policy read on public.app_settings for select to authenticated using (
  (scope = 'platform' and app.platform_role() is not null) or scope = 'user:' || auth.uid() or app.org_role(scope) is not null);
create policy manage on public.app_settings for all to authenticated
  using ((scope = 'platform' and app.platform_role() in ('super-owner','saas-admin','finance')) or scope = 'user:' || auth.uid() or app.org_role(scope) in ('owner','clinic'))
  with check ((scope = 'platform' and app.platform_role() in ('super-owner','saas-admin','finance')) or scope = 'user:' || auth.uid() or app.org_role(scope) in ('owner','clinic'));

revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant usage on schema public, app to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema app, public to authenticated, service_role;
-- Users may edit only these columns of their own profile.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, last_active) on public.profiles to authenticated;

-- Private file storage, one folder per organisation (skipped outside Supabase).
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('org-files', 'org-files', false) on conflict (id) do nothing;
    execute $p$ create policy org_files on storage.objects for all to authenticated
      using (bucket_id = 'org-files' and app.org_role((storage.foldername(name))[1]) in ('owner','clinic','billing'))
      with check (bucket_id = 'org-files' and app.org_role((storage.foldername(name))[1]) in ('owner','clinic','billing')) $p$;
  end if;
end $$;
