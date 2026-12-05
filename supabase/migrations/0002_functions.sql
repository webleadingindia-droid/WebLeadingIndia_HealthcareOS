-- Identity helpers, integrity triggers and audit trail.
create function app.platform_role() returns text language sql stable security definer set search_path = '' as $$
  select role_key from public.platform_admins where user_id = auth.uid() and active $$;

-- Null when the user is not an active member, or the organisation is not allowed to operate.
create function app.org_role(org text) returns text language sql stable security definer set search_path = '' as $$
  select u.role_key from public.user_roles u join public.organisations o on o.id = u.organisation_id
  where u.organisation_id = org and u.user_id = auth.uid() and u.status <> 'Disabled' and o.status in ('Active','Trial') $$;

create function app.branch_ok(org text, branch text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_branch_access where organisation_id = org and user_id = auth.uid() and branch_id = branch) $$;

-- org-wide roles see every branch; branch roles only theirs.
create function app.can(org text, branch text, wide text[], local text[]) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.org_role(org) = any(wide) or (app.org_role(org) = any(local) and app.branch_ok(org, branch)), false) $$;

create function app.member_id(org text, person text, only_role text default null) returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.user_roles u join public.profiles p on p.id = u.user_id
  where u.organisation_id = org and p.full_name = person and u.status <> 'Disabled' and (only_role is null or u.role_key = only_role)
  order by u.created_at limit 1 $$;

create function app.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.handle_new_user();

-- Resolve branch / person names to ids inside the same organisation. Unknown names are rejected.
create function app.resolve_refs() returns trigger language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  col text; person_role text; found uuid; patch jsonb := '{}';
begin
  if j ? 'branch' and (tg_op = 'INSERT' or j->>'branch' is distinct from o->>'branch') then
    select id into new.branch_id from public.branches where organisation_id = new.organisation_id and name = j->>'branch';
    if new.branch_id is null then raise exception 'Unknown branch' using errcode = '23503'; end if;
  elsif j ? 'branch' then
    new.branch_id := old.branch_id;  -- the id can never be set directly
  end if;
  foreach col in array array['counsellor','staff','doctor','assignee'] loop
    continue when not j ? col;
    if tg_op = 'UPDATE' and j->>col is not distinct from o->>col then
      patch := patch || jsonb_build_object(col || '_id', o->(col || '_id'));
      continue;
    end if;
    person_role := case col when 'counsellor' then 'counsellor' when 'doctor' then 'doctor' end;
    found := null;
    if coalesce(j->>col, '') <> '' then
      found := app.member_id(new.organisation_id, j->>col, person_role);
      if found is null and col <> 'staff' then raise exception 'Unknown %: %', col, j->>col using errcode = '23503'; end if;
      if found is null then found := app.member_id(new.organisation_id, j->>col); end if;
    end if;
    patch := patch || jsonb_build_object(col || '_id', found);
  end loop;
  return jsonb_populate_record(new, patch);
end $$;

create function app.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- A lead always has one treatment plan whose stage agrees with the lead status.
create function app.sync_case() returns trigger language plpgsql security definer set search_path = '' as $$
declare target text := case new.status when 'New' then 'Interested' when 'Contacted' then 'Interested' when 'Consultation' then 'Consultation'
  when 'Quoted' then 'Proposed' when 'Pending Decision' then 'Pending Decision' when 'Converted' then 'Started' else 'Lost' end;
begin
  insert into public.treatment_plans (organisation_id, lead_id, patient, service, branch, counsellor, stage, estimated, lost_reason)
  values (new.organisation_id, new.id, new.name, new.service, new.branch, new.counsellor, target, new.value, coalesce(new.lost_reason, ''))
  on conflict (organisation_id, lead_id) do update set
    patient = excluded.patient, service = excluded.service, branch = excluded.branch, counsellor = excluded.counsellor,
    estimated = excluded.estimated, lost_reason = excluded.lost_reason, updated = app.today(),
    stage = case when new.status = 'Converted' and public.treatment_plans.stage = 'Completed' then 'Completed' else excluded.stage end;
  if tg_op = 'INSERT' then
    insert into public.lead_activities (organisation_id, lead_id, actor_id, activity) values (new.organisation_id, new.id, auth.uid(), 'Enquiry received via ' || new.source);
  elsif new.status is distinct from old.status then
    insert into public.lead_activities (organisation_id, lead_id, actor_id, activity) values (new.organisation_id, new.id, auth.uid(), 'Status: ' || old.status || ' to ' || new.status);
  end if;
  return new;
end $$;

-- Doctors may only move workflow fields; they cannot reassign or re-price.
create function app.limit_doctor() returns trigger language plpgsql security definer set search_path = '' as $$
declare allowed text[] := case tg_table_name when 'appointments' then array['status','updated_at'] else array['stage','consultation','updated','updated_at'] end;
begin
  if app.org_role(old.organisation_id) = 'doctor' and (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'Doctors can only update the workflow status' using errcode = '42501';
  end if;
  return new;
end $$;

create function app.invoice_number() returns trigger language plpgsql security definer set search_path = '' as $$
declare yr text := to_char(new.date, 'YYYY');
begin
  perform pg_advisory_xact_lock(hashtext('invoice:' || new.organisation_id));
  select 'INV-' || yr || '-' || (coalesce(max(split_part(id, '-', 3)::int), 100) + 1) into new.id
  from public.invoices where organisation_id = new.organisation_id and id like 'INV-' || yr || '-%';
  new.cancelled := false;
  return new;
end $$;

create function app.guard_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.amount, new.discount, new.tax_rate, new.id, new.organisation_id, new.cancelled) is distinct from (old.amount, old.discount, old.tax_rate, old.id, old.organisation_id, old.cancelled)
     and exists (select 1 from public.payments where organisation_id = old.organisation_id and invoice_id = old.id) then
    raise exception 'An invoice with payments cannot be changed or cancelled' using errcode = '23514';
  end if;
  return new;
end $$;

-- Money rules: no overpayment, no over-refund, no future or back-dated entries.
create function app.guard_payment() returns trigger language plpgsql security definer set search_path = '' as $$
declare inv public.invoices; paid numeric; total numeric;
begin
  select * into inv from public.invoices where organisation_id = new.organisation_id and id = new.invoice_id for update;
  if inv.id is null or inv.cancelled then raise exception 'Invoice is not open' using errcode = '23514'; end if;
  if new.date > app.today() or new.date < inv.date then raise exception 'Payment date is outside the allowed range' using errcode = '23514'; end if;
  select coalesce(sum(case when kind = 'Refund' then -amount else amount end), 0) into paid from public.payments where organisation_id = new.organisation_id and invoice_id = new.invoice_id;
  total := round((inv.amount - inv.discount) * (1 + inv.tax_rate / 100));
  if new.kind = 'Payment' and paid + new.amount > total then raise exception 'Payment exceeds the outstanding balance' using errcode = '23514'; end if;
  if new.kind = 'Refund' and new.amount > paid then raise exception 'Refund exceeds the amount paid' using errcode = '23514'; end if;
  new.recorded_by := auth.uid();
  return new;
end $$;

-- Recovery is recorded only from a real payment received after the due date.
create function app.record_recovery() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'Payment' then
    insert into public.revenue_recovery_events (organisation_id, payment_id, invoice_id, amount, due, received)
    select new.organisation_id, new.id, new.invoice_id, new.amount, i.due, new.date
    from public.invoices i where i.organisation_id = new.organisation_id and i.id = new.invoice_id and new.date > i.due;
  end if;
  return new;
end $$;

create function app.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into public.audit_logs (organisation_id, actor_id, actor, action, entity)
  values (coalesce(j->>'organisation_id', case when tg_table_name = 'organisations' then j->>'id' end), auth.uid(),
    coalesce((select full_name from public.profiles where id = auth.uid()), 'system'),
    initcap(tg_op) || ' ' || tg_table_name, coalesce(j->>'id', j->>'user_id', j->>'key', ''));
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['leads','patients','followups','appointments','treatment_plans','invoices','staff_tasks'] loop
    execute format('create trigger a_resolve before insert or update on public.%I for each row execute function app.resolve_refs()', t);
  end loop;
  foreach t in array array['profiles','organisations','subscription_plans','subscriptions','user_roles','branches','services','leads','patients','followups','appointments','treatment_plans','invoices','staff_tasks','support_tickets'] loop
    execute format('create trigger z_touch before update on public.%I for each row execute function app.touch()', t);
  end loop;
  foreach t in array array['organisations','subscription_plans','subscriptions','platform_admins','user_roles','branches','services','leads','patients','followups','appointments','treatment_plans','invoices','payments','staff_tasks','support_tickets','app_settings'] loop
    execute format('create trigger z_audit after insert or update or delete on public.%I for each row execute function app.audit()', t);
  end loop;
end $$;
create trigger sync_case after insert or update of status, name, service, branch, counsellor, value, lost_reason on public.leads for each row execute function app.sync_case();
create trigger b_doctor before update on public.appointments for each row execute function app.limit_doctor();
create trigger b_doctor before update on public.treatment_plans for each row execute function app.limit_doctor();
create trigger b_number before insert on public.invoices for each row execute function app.invoice_number();
create trigger b_guard before update on public.invoices for each row execute function app.guard_invoice();
create trigger b_guard before insert on public.payments for each row execute function app.guard_payment();
create trigger recovery after insert on public.payments for each row execute function app.record_recovery();

-- Organisation list with counts for the platform team: account data only.
create function public.platform_organisations() returns table (id text, name text, type text, city text, plan text, status text, owner_name text, owner_email text, storage_gb numeric, joined date, users bigint, branches bigint, mrr numeric)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.type, o.city, o.plan, o.status, o.owner_name, o.owner_email, o.storage_gb, o.joined,
    (select count(*) from public.user_roles u where u.organisation_id = o.id),
    (select count(*) from public.branches b where b.organisation_id = o.id),
    case when o.status = 'Active' then p.price else 0 end
  from public.organisations o join public.subscription_plans p on p.name = o.plan
  where app.platform_role() is not null or exists (select 1 from public.user_roles u where u.organisation_id = o.id and u.user_id = auth.uid() and u.status <> 'Disabled') $$;

-- Called on each app load: records activity and turns an accepted invitation into an active membership.
create function public.touch_session() returns void language sql security definer set search_path = '' as $$
  update public.profiles set last_active = app.today() where id = auth.uid() and last_active is distinct from app.today();
  update public.user_roles set status = 'Active' where user_id = auth.uid() and status = 'Invited' $$;

create function app.on_appointment() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- A booking tells the service workflow which doctor is involved.
  update public.treatment_plans set doctor = new.doctor where organisation_id = new.organisation_id and patient = new.patient and doctor = '';
  if new.doctor_id is not null then
    insert into public.notifications (organisation_id, user_id, title, body, type)
    values (new.organisation_id, new.doctor_id, 'New appointment', new.date || ' at ' || new.time, 'Appointment');
  end if;
  return new;
end $$;
create trigger after_book after insert on public.appointments for each row execute function app.on_appointment();

create function app.on_task() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and new.assignee_id is distinct from auth.uid() then
    insert into public.notifications (organisation_id, user_id, title, body, type)
    values (new.organisation_id, new.assignee_id, 'Task assigned to you', new.title, 'System');
  end if;
  return new;
end $$;
create trigger after_assign after insert on public.staff_tasks for each row execute function app.on_task();

-- A stage change in the service workflow (including by a doctor) is reflected on the lead.
create function app.sync_lead() returns trigger language plpgsql security definer set search_path = '' as $$
declare target text := case new.stage when 'Interested' then 'Contacted' when 'Consultation' then 'Consultation' when 'Proposed' then 'Quoted'
  when 'Pending Decision' then 'Pending Decision' when 'Lost' then 'Lost' else 'Converted' end;
begin
  if pg_trigger_depth() = 1 and new.stage is distinct from old.stage then
    update public.leads set status = target, lost_reason = case when target = 'Lost' then nullif(new.lost_reason, '') end
    where organisation_id = new.organisation_id and id = new.lead_id and status is distinct from target;
  end if;
  return new;
end $$;
create trigger sync_lead after update of stage on public.treatment_plans for each row execute function app.sync_lead();
