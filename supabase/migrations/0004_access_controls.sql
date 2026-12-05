-- Enforced module permissions, plan features, staff changes, patient edit safety and storage usage.

-- False when the owner switched the module off for this role, or the platform switched the feature off for the organisation.
create function app.allowed(org text, module text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.app_settings s where s.scope = org and s.value = 'false'::jsonb and s.key in (
      'perm:' || coalesce(app.org_role(org), '') || ':' || module,
      'feature:' || case when module in ('leads','followups','conversions') then 'Leads' when module = 'appointments' then 'Appointments' when module = 'invoices' then 'Invoicing' else '-' end)) $$;

-- Restrictive policies only narrow what the role policies already allow; a switch can never grant extra access.
do $$ declare r record; begin
  for r in select * from (values
    ('leads','leads'), ('followups','followups'), ('appointments','appointments'), ('patients','patients'), ('treatment_plans','conversions'),
    ('invoices','invoices'), ('payments','invoices'), ('revenue_recovery_events','invoices')) v(t, m)
  loop
    execute format('create policy module_on on public.%I as restrictive for all to authenticated using (app.allowed(organisation_id, %L))', r.t, r.m);
  end loop;
end $$;

-- Only the owner writes permission switches; only the platform team writes feature switches.
create function app.setting_write_ok(setting_scope text, setting_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when setting_key like 'perm:%' then coalesce(app.org_role(setting_scope) = 'owner', false)
    when setting_key like 'feature:%' then coalesce(app.platform_role() in ('super-owner','saas-admin'), false)
    else true end $$;
create policy guarded_insert on public.app_settings as restrictive for insert to authenticated with check (app.setting_write_ok(scope, key));
create policy guarded_update on public.app_settings as restrictive for update to authenticated using (app.setting_write_ok(scope, key)) with check (app.setting_write_ok(scope, key));
create policy guarded_delete on public.app_settings as restrictive for delete to authenticated using (app.setting_write_ok(scope, key));
create policy platform_features on public.app_settings for all to authenticated
  using (key like 'feature:%' and app.platform_role() in ('super-owner','saas-admin'))
  with check (key like 'feature:%' and app.platform_role() in ('super-owner','saas-admin'));

-- A clinic admin must not change the branch of an owner or another clinic admin.
create function app.may_manage_member(org text, member uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.org_role(org) = 'owner' or (app.org_role(org) = 'clinic' and not exists (
    select 1 from public.user_roles where organisation_id = org and user_id = member and role_key in ('owner','clinic'))), false) $$;
create policy senior_insert on public.user_branch_access as restrictive for insert to authenticated with check (app.may_manage_member(organisation_id, user_id));
create policy senior_update on public.user_branch_access as restrictive for update to authenticated using (app.may_manage_member(organisation_id, user_id));
create policy senior_delete on public.user_branch_access as restrictive for delete to authenticated using (app.may_manage_member(organisation_id, user_id));

-- Change a member's role and branch in one transaction.
create function public.set_member(org text, member uuid, new_role text, branch_name text) returns void language plpgsql security definer set search_path = '' as $$
declare me text := app.org_role(org); current_role_key text; branch text;
begin
  select role_key into current_role_key from public.user_roles where organisation_id = org and user_id = member for update;
  if me is null or me not in ('owner','clinic') or member = auth.uid() or current_role_key is null or current_role_key = 'owner'
     or new_role not in ('clinic','branch','reception','counsellor','doctor','billing')
     or (me = 'clinic' and (current_role_key = 'clinic' or new_role = 'clinic')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(branch_name, '') <> '' then
    select id into branch from public.branches where organisation_id = org and name = branch_name;
    if branch is null then raise exception 'Unknown branch' using errcode = 'P0001'; end if;
  end if;
  if new_role in ('branch','reception') and branch is null then raise exception 'Choose a branch for this role' using errcode = 'P0001'; end if;
  update public.user_roles set role_key = new_role where organisation_id = org and user_id = member;
  delete from public.user_branch_access where organisation_id = org and user_id = member;
  if branch is not null then insert into public.user_branch_access values (org, member, branch); end if;
end $$;

-- Appointments and invoices refer to patients by name, so a name in use is fixed.
create function app.guard_patient_name() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name and (
       exists (select 1 from public.appointments where organisation_id = old.organisation_id and patient = old.name)
    or exists (select 1 from public.invoices where organisation_id = old.organisation_id and patient = old.name)) then
    raise exception 'This name is used on appointments or invoices and cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger b_name before update of name on public.patients for each row execute function app.guard_patient_name();

-- Real file usage per organisation (empty outside Supabase).
create function public.storage_usage() returns table (organisation_id text, bytes bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  return query execute $q$
    select split_part(name, '/', 1), coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects
    where bucket_id = 'org-files' and (app.platform_role() is not null or app.org_role(split_part(name, '/', 1)) is not null)
    group by 1 $q$;
end $$;

revoke execute on all functions in schema app, public from anon, public;
grant execute on all functions in schema app, public to authenticated, service_role;
