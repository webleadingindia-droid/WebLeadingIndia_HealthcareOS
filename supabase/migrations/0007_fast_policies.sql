-- Row-level security calls app.org_role / app.platform_role / app.branch_ok / app.allowed for every row it checks.
-- On a table with a hundred thousand rows that made even a simple count take many seconds. These helpers now remember
-- their last answer for the rest of the transaction. The memory is thrown away whenever roles, organisations, branch access,
-- platform admins or settings change, and it is keyed on the signed-in user, so a changed permission is never served stale.
-- Run after 0006_scale.sql. Safe to run once; the logic of every check is unchanged.

create function app.memo_gen() returns text language sql stable as $$ select coalesce(current_setting('app.gen', true), '') $$;

create function app.memo_bump() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.gen', (coalesce(nullif(current_setting('app.gen', true), ''), '0')::bigint + 1)::text, true);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['user_roles','organisations','platform_admins','user_branch_access','app_settings'] loop
    execute format('create trigger memo_bump after insert or update or delete on public.%I for each statement execute function app.memo_bump()', t);
  end loop;
end $$;

-- The original checks, kept as they were (org_role is the expiry-aware version from 0005).
create function app.org_role_raw(org text) returns text language sql stable security definer set search_path = '' as $$
  select u.role_key from public.user_roles u join public.organisations o on o.id = u.organisation_id
  where u.organisation_id = org and u.user_id = auth.uid() and u.status <> 'Disabled' and o.status in ('Active','Trial')
    and (o.expires_on is null or o.expires_on >= app.today()) $$;
create function app.platform_role_raw() returns text language sql stable security definer set search_path = '' as $$
  select role_key from public.platform_admins where user_id = auth.uid() and active $$;
create function app.branch_ok_raw(org text, branch text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_branch_access where organisation_id = org and user_id = auth.uid() and branch_id = branch) $$;
create function app.allowed_raw(org text, module text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.app_settings s where s.scope = org and s.value = 'false'::jsonb and s.key in (
      'perm:' || coalesce(app.org_role_raw(org), '') || ':' || module,
      'feature:' || case when module in ('leads','followups','conversions') then 'Leads' when module = 'appointments' then 'Appointments' when module = 'invoices' then 'Invoicing' else '-' end)) $$;

-- Same names as before, so every policy keeps pointing at them.
create or replace function app.org_role(org text) returns text language plpgsql stable security definer set search_path = '' as $$
declare k text := coalesce(auth.uid()::text, '') || '|' || app.memo_gen() || '|' || coalesce(org, '') || '~'; c text := current_setting('app.m_role', true); r text;
begin
  if c is not null and left(c, length(k)) = k then return nullif(substr(c, length(k) + 1), '<null>'); end if;
  r := app.org_role_raw(org);
  perform set_config('app.m_role', k || coalesce(r, '<null>'), true);
  return r;
end $$;
create or replace function app.platform_role() returns text language plpgsql stable security definer set search_path = '' as $$
declare k text := coalesce(auth.uid()::text, '') || '|' || app.memo_gen() || '~'; c text := current_setting('app.m_plat', true); r text;
begin
  if c is not null and left(c, length(k)) = k then return nullif(substr(c, length(k) + 1), '<null>'); end if;
  r := app.platform_role_raw();
  perform set_config('app.m_plat', k || coalesce(r, '<null>'), true);
  return r;
end $$;
create or replace function app.branch_ok(org text, branch text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare k text := coalesce(auth.uid()::text, '') || '|' || app.memo_gen() || '|' || coalesce(org, '') || '|' || coalesce(branch, '') || '~'; c text := current_setting('app.m_branch', true); r boolean;
begin
  if c is not null and left(c, length(k)) = k then return substr(c, length(k) + 1) = 't'; end if;
  r := app.branch_ok_raw(org, branch);
  perform set_config('app.m_branch', k || case when r then 't' else 'f' end, true);
  return r;
end $$;
create or replace function app.allowed(org text, module text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare k text := coalesce(auth.uid()::text, '') || '|' || app.memo_gen() || '|' || coalesce(org, '') || '|' || coalesce(module, '') || '~'; c text := current_setting('app.m_allowed', true); r boolean;
begin
  if c is not null and left(c, length(k)) = k then return substr(c, length(k) + 1) = 't'; end if;
  r := app.allowed_raw(org, module);
  perform set_config('app.m_allowed', k || case when r then 't' else 'f' end, true);
  return r;
end $$;
