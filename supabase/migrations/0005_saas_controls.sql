-- Plan limits, automatic expiry, plan modules, organisation branding, temporary passwords,
-- clinic support tickets and website enquiries. Safe to run on a project that already has 0001-0004.

alter table public.organisations
  add column expires_on date,
  add column max_users int check (max_users >= 1),
  add column max_branches int check (max_branches >= 1),
  add column max_storage_gb int check (max_storage_gb >= 1),
  add column login_code text unique,
  add column logo text not null default '' check (length(logo) <= 200000 and (logo = '' or logo like 'data:image/jpeg;base64,%')),
  add column address text not null default '' check (length(address) <= 300),
  add column phone text not null default '' check (length(phone) <= 40);
update public.organisations set login_code = 'c' || substr(md5(id || random()::text), 1, 7) where login_code is null;
alter table public.organisations alter column login_code set default 'c' || substr(md5(random()::text || clock_timestamp()::text), 1, 7);

alter table public.subscription_plans add column modules text[] not null default array['Leads','Appointments','Invoicing','Revenue Intelligence','Advanced Reports'];
update public.subscription_plans set modules = array['Leads','Appointments'] where id = 'starter';
update public.subscription_plans set modules = array['Leads','Appointments','Invoicing','Revenue Intelligence'] where id = 'growth';

alter table public.profiles add column must_change_password boolean not null default false;

---------- Expiry: checked on every request, so no scheduled job is needed ----------
create or replace function app.org_role(org text) returns text language sql stable security definer set search_path = '' as $$
  select u.role_key from public.user_roles u join public.organisations o on o.id = u.organisation_id
  where u.organisation_id = org and u.user_id = auth.uid() and u.status <> 'Disabled' and o.status in ('Active','Trial')
    and (o.expires_on is null or o.expires_on >= app.today()) $$;

-- A new trial gets an end date unless one was given.
create function app.default_expiry() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'Trial' and new.expires_on is null then new.expires_on := app.today() + 14; end if;
  return new;
end $$;
create trigger b_expiry before insert on public.organisations for each row execute function app.default_expiry();

-- A paid subscription charge extends access by one month.
create function app.extend_on_payment() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'Paid' and (tg_op = 'INSERT' or old.status <> 'Paid') then
    update public.organisations set
      expires_on = (greatest(coalesce(expires_on, app.today()), app.today()) + interval '1 month')::date,
      status = case when status = 'Suspended' then status else 'Active' end
    where id = new.organisation_id;
  end if;
  return new;
end $$;
create trigger extend_access after insert or update of status on public.subscriptions for each row execute function app.extend_on_payment();

---------- Plan limits, with an optional override per organisation ----------
create function app.org_limit(org text, what text) returns int language sql stable security definer set search_path = '' as $$
  select case what
    when 'users' then coalesce(o.max_users, p.users)
    when 'branches' then coalesce(o.max_branches, p.branches)
    else coalesce(o.max_storage_gb, p.storage_gb) end
  from public.organisations o join public.subscription_plans p on p.name = o.plan where o.id = org $$;

create function app.limit_users() returns trigger language plpgsql security definer set search_path = '' as $$
declare cap int; used int;
begin
  if new.status = 'Disabled' or (tg_op = 'UPDATE' and old.status <> 'Disabled') then return new; end if;
  perform 1 from public.organisations where id = new.organisation_id for update; -- one check at a time
  cap := app.org_limit(new.organisation_id, 'users');
  select count(*) into used from public.user_roles where organisation_id = new.organisation_id and status <> 'Disabled' and user_id <> new.user_id;
  if used >= cap then raise exception 'User limit reached (% users). Disable someone or upgrade the plan.', cap using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger b_limit before insert or update of status on public.user_roles for each row execute function app.limit_users();

create function app.limit_branches() returns trigger language plpgsql security definer set search_path = '' as $$
declare cap int; used int;
begin
  if new.status <> 'Active' or (tg_op = 'UPDATE' and old.status = 'Active') then return new; end if;
  perform 1 from public.organisations where id = new.organisation_id for update;
  cap := app.org_limit(new.organisation_id, 'branches');
  select count(*) into used from public.branches where organisation_id = new.organisation_id and status = 'Active' and id <> new.id;
  if used >= cap then raise exception 'Branch limit reached (% active branches). Upgrade the plan to add more.', cap using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger b_limit before insert or update of status on public.branches for each row execute function app.limit_branches();

-- Room left for files. The upload route also checks the size of the new file.
create function public.storage_room(org text) returns bigint language plpgsql stable security definer set search_path = '' as $$
declare used bigint := 0;
begin
  if app.org_role(org) is null then return 0; end if;
  if to_regclass('storage.objects') is not null then
    execute $q$ select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'org-files' and split_part(name, '/', 1) = $1 $q$ into used using org;
  end if;
  return app.org_limit(org, 'storage')::bigint * 1000000000 - used;
end $$;
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute $p$ create policy org_files_limit on storage.objects as restrictive for insert to authenticated
      with check (bucket_id <> 'org-files' or public.storage_room((storage.foldername(name))[1]) > 0) $p$;
  end if;
end $$;

---------- The plan decides which modules are switched on ----------
-- A module that is on has no row; a module that is off has a "false" row.
create function app.apply_plan(org text) returns void language plpgsql security definer set search_path = '' as $$
declare wanted text[];
begin
  select p.modules into wanted from public.organisations o join public.subscription_plans p on p.name = o.plan where o.id = org;
  delete from public.app_settings where scope = org and key like 'feature:%';
  insert into public.app_settings (scope, key, value)
    select org, 'feature:' || f, 'false'::jsonb from unnest(array['Leads','Appointments','Invoicing','Revenue Intelligence','Advanced Reports']) f
    where not (f = any(wanted));
end $$;
create function app.on_org_plan() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.plan is distinct from old.plan then perform app.apply_plan(new.id); end if;
  return new;
end $$;
create trigger apply_plan after insert or update of plan on public.organisations for each row execute function app.on_org_plan();
create function app.on_plan_modules() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.modules is distinct from old.modules then
    perform app.apply_plan(id) from public.organisations where plan = new.name;
  end if;
  return new;
end $$;
create trigger apply_modules after update of modules on public.subscription_plans for each row execute function app.on_plan_modules();

---------- Organisation list with effective status and limits ----------
drop function public.platform_organisations();
create function public.platform_organisations() returns table (id text, name text, type text, city text, plan text, status text, owner_name text, owner_email text, storage_gb numeric, joined date, users bigint, branches bigint, mrr numeric,
  expires_on date, max_users int, max_branches int, max_storage_gb int, login_code text, logo text, address text, phone text)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.type, o.city, o.plan,
    case when o.status in ('Active','Trial') and o.expires_on < app.today() then 'Expired' else o.status end,
    o.owner_name, o.owner_email, o.storage_gb, o.joined,
    (select count(*) from public.user_roles u where u.organisation_id = o.id and u.status <> 'Disabled'),
    (select count(*) from public.branches b where b.organisation_id = o.id and b.status = 'Active'),
    case when o.status = 'Active' and (o.expires_on is null or o.expires_on >= app.today()) then p.price else 0 end,
    o.expires_on, o.max_users, o.max_branches, o.max_storage_gb, o.login_code, o.logo, o.address, o.phone
  from public.organisations o join public.subscription_plans p on p.name = o.plan
  where app.platform_role() is not null or exists (select 1 from public.user_roles u where u.organisation_id = o.id and u.user_id = auth.uid() and u.status <> 'Disabled') $$;

---------- Branding ----------
create function public.set_branding(org text, new_logo text, new_address text, new_phone text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(app.org_role(org) = 'owner' or app.platform_role() in ('super-owner','saas-admin'), false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.organisations set logo = coalesce(new_logo, ''), address = coalesce(new_address, ''), phone = coalesce(new_phone, '') where id = org;
end $$;
-- Name and logo for a clinic's own sign-in page. Nothing else is public.
create function public.login_brand(code text) returns table (name text, logo text) language sql stable security definer set search_path = '' as $$
  select o.name, o.logo from public.organisations o where o.login_code = lower(code) $$;

---------- Temporary passwords ----------
create function public.password_changed() returns void language sql security definer set search_path = '' as $$
  update public.profiles set must_change_password = false where id = auth.uid() $$;

---------- Support tickets raised by the clinic ----------
drop policy read on public.support_tickets;
create policy read on public.support_tickets for select to authenticated using (app.platform_role() in ('super-owner','saas-admin','support') or app.org_role(organisation_id) in ('owner','clinic'));
drop policy add on public.support_tickets;
create policy add on public.support_tickets for insert to authenticated with check (app.platform_role() in ('super-owner','saas-admin','support') or app.org_role(organisation_id) in ('owner','clinic'));
create function app.new_ticket() returns trigger language plpgsql security definer set search_path = '' as $$
declare me text;
begin
  if auth.uid() is not null and app.platform_role() is null then
    select full_name into me from public.profiles where id = auth.uid();
    new.status := 'Open'; new.assignee := ''; new.resolution := ''; new.created := app.today();
    new.messages := case when coalesce(new.messages->0->>'text', '') = '' then '[]'::jsonb
      else jsonb_build_array(jsonb_build_object('from', me, 'text', left(new.messages->0->>'text', 4000), 'date', app.today()::text)) end;
  end if;
  return new;
end $$;
create trigger b_new before insert on public.support_tickets for each row execute function app.new_ticket();
create function public.reply_ticket(ticket text, body text) returns void language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; me text;
begin
  select * into t from public.support_tickets where id = ticket for update;
  if t.id is null or coalesce(app.org_role(t.organisation_id), '') not in ('owner','clinic') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if length(trim(body)) = 0 or length(body) > 4000 then raise exception 'Write a message of up to 4000 characters' using errcode = 'P0001'; end if;
  select full_name into me from public.profiles where id = auth.uid();
  update public.support_tickets set
    messages = messages || jsonb_build_object('from', me, 'text', trim(body), 'date', app.today()::text),
    status = case when status in ('Waiting','Resolved') then 'Open' else status end
  where id = ticket;
end $$;

---------- Enquiries from the public website ----------
create table public.website_enquiries (
  id text primary key default app.new_id(), name text not null, clinic text not null default '', phone text not null,
  email text not null default '', city text not null default '', message text not null default '',
  status text not null default 'New' check (status in ('New','Contacted','Closed')), created_at timestamptz not null default now());
alter table public.website_enquiries enable row level security;
revoke all on public.website_enquiries from anon, authenticated;
grant select, update on public.website_enquiries to authenticated;
grant all on public.website_enquiries to service_role;
create policy read on public.website_enquiries for select to authenticated using (app.platform_role() in ('super-owner','saas-admin'));
create policy follow on public.website_enquiries for update to authenticated using (app.platform_role() in ('super-owner','saas-admin')) with check (app.platform_role() in ('super-owner','saas-admin'));

create function public.website_enquiry(p_name text, p_clinic text, p_phone text, p_email text, p_city text, p_message text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(p_name, ''))) < 2 or length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 10
     or length(coalesce(p_name,'') || coalesce(p_clinic,'') || coalesce(p_phone,'') || coalesce(p_email,'') || coalesce(p_city,'')) > 500 or length(coalesce(p_message,'')) > 2000 then
    raise exception 'Enter your name and a valid phone number' using errcode = 'P0001';
  end if;
  -- Simple flood limits; add a CAPTCHA at the host if spam appears.
  if (select count(*) from public.website_enquiries where phone = p_phone and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.website_enquiries where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'We already have your request. Please try again later.' using errcode = 'P0001';
  end if;
  insert into public.website_enquiries (name, clinic, phone, email, city, message)
  values (trim(p_name), coalesce(p_clinic,''), p_phone, coalesce(p_email,''), coalesce(p_city,''), coalesce(p_message,''));
end $$;

revoke execute on all functions in schema app, public from anon, public;
grant execute on all functions in schema app, public to authenticated, service_role;
grant usage on schema public to anon;
grant execute on function public.login_brand(text), public.website_enquiry(text, text, text, text, text, text) to anon;
