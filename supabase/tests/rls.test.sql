-- Tenant isolation, role limits and money rules. Run after stub + migrations + seed on an empty database.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
create function public.expect(label text, ok boolean) returns void language plpgsql as $$ begin
  if ok is not true then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;
create function public.denied(label text, q text) returns void language plpgsql as $$ declare n bigint; begin
  begin execute q; get diagnostics n = row_count; exception when others then raise notice 'PASS: % (%)', label, sqlerrm; return; end;
  if n > 0 then raise exception 'FAIL: %, % row(s) affected', label, n; end if; raise notice 'PASS: % (no rows)', label; end $$;
create function public.act(email_in text) returns void language sql security definer as $$
  select set_config('request.jwt.claim.sub', (select id::text from auth.users where email = email_in), false) $$;
grant execute on function public.expect, public.denied, public.act to authenticated, anon;

insert into auth.users (email, raw_user_meta_data) select e || '@t.test', jsonb_build_object('full_name', n) from (values
 ('super','Root'),('support','Helper'),('ownerA','Owner A'),('recA','Reception A'),('couA','Counsellor A'),('cou2A','Counsellor Two'),('docA','Dr A'),('billA','Billing A'),('mgrA','Manager A'),('ownerB','Owner B')) v(e,n);
insert into platform_admins (user_id, role_key) select id, case email when 'super@t.test' then 'super-owner' else 'support' end from profiles where email in ('super@t.test','support@t.test');
insert into organisations (id, name, type, plan, status) values ('orgA','Org A','Hospital','Growth','Active'),('orgB','Org B','Hospital','Growth','Active');
insert into user_roles (organisation_id, user_id, role_key)
 select case when email = 'ownerB@t.test' then 'orgB' else 'orgA' end, id,
   case split_part(email,'@',1) when 'ownerA' then 'owner' when 'ownerB' then 'owner' when 'recA' then 'reception' when 'couA' then 'counsellor' when 'cou2A' then 'counsellor' when 'docA' then 'doctor' when 'billA' then 'billing' else 'branch' end
 from profiles where email not in ('super@t.test','support@t.test');
insert into branches (organisation_id, id, name) values ('orgA','b1','North'),('orgA','b2','South'),('orgB','b9','North');
insert into user_branch_access select 'orgA', id, 'b1' from profiles where email in ('recA@t.test','mgrA@t.test');

set role authenticated;
select act('ownerA@t.test');
insert into leads (organisation_id,id,name,phone,source,service,counsellor,branch,value) values
 ('orgA','L1','Test One','9000000001','Website','IVF','Counsellor A','North',100000),
 ('orgA','L2','Test Two','9000000002','Website','IVF','Counsellor Two','South',50000);
insert into patients (organisation_id,id,name,phone,branch,lead_id) values ('orgA','P1','Test One','9000000001','North','L1'),('orgA','P2','Test Two','9000000002','South','L2');
insert into appointments (organisation_id,id,patient,doctor,department,branch,date,time,type) values ('orgA','A1','Test One','Dr A','Fertility','North',app.today(),'10:00','Consultation');
insert into invoices (organisation_id,id,patient,lead_id,service,branch,date,due,amount) values ('orgA','x','Test One','L1','IVF','North',app.today()-30,app.today()-15,1000);
select expect('invoice number assigned by database', (select id from invoices) like 'INV-%-101');
select expect('lead creates a treatment plan', (select count(*) from treatment_plans) = 2);
select denied('duplicate phone in one organisation', $q$insert into leads (organisation_id,name,phone,source,service,branch) values ('orgA','Dup','9000000001','Website','IVF','North')$q$);
select denied('unknown branch name', $q$insert into leads (organisation_id,name,phone,source,service,branch) values ('orgA','X','9000000009','Website','IVF','Nowhere')$q$);
select denied('double booking a doctor', $q$insert into appointments (organisation_id,patient,doctor,department,branch,date,time,type) values ('orgA','Test Two','Dr A','F','North',app.today(),'10:00','Review')$q$);

select act('ownerB@t.test');
select expect('other tenant sees no leads, invoices, patients', (select count(*) from leads) + (select count(*) from invoices) + (select count(*) from patients) = 0);
select denied('other tenant cannot insert into org A', $q$insert into leads (organisation_id,name,phone,source,service,branch) values ('orgA','Evil','9000000003','Website','IVF','North')$q$);
select denied('other tenant cannot update org A', $q$update leads set name='hacked' where organisation_id='orgA'$q$);
select denied('cannot reference another tenant''s lead', $q$insert into followups (organisation_id,lead_id,patient,branch,date,channel) values ('orgB','L1','x','North',app.today(),'Call')$q$);

select act('support@t.test');
select expect('support sees no patient, lead or billing data', (select count(*) from patients) + (select count(*) from leads) + (select count(*) from invoices) + (select count(*) from appointments) = 0);
select expect('support sees organisation accounts', (select count(*) from platform_organisations()) = 2);
select act('super@t.test');
select expect('super owner sees no patient data either', (select count(*) from patients) = 0);
select expect('super owner reads audit log', (select count(*) from audit_logs) > 0);

select act('recA@t.test');
select expect('reception limited to own branch', (select string_agg(id, ',') from leads) = 'L1');
select expect('reception sees no invoices', (select count(*) from invoices) = 0);
select denied('reception cannot add to another branch', $q$insert into leads (organisation_id,name,phone,source,service,branch) values ('orgA','Y','9000000004','Website','IVF','South')$q$);
select denied('reception cannot move a lead out of the branch', $q$update leads set branch='South' where id='L1'$q$);
select denied('reception cannot spoof branch_id', $q$update leads set branch_id='b2' where id='L2'$q$);
select denied('reception cannot promote itself', $q$update user_roles set role_key='owner' where user_id=auth.uid()$q$);

select act('couA@t.test');
select expect('counsellor sees only assigned leads', (select string_agg(id, ',') from leads) = 'L1');
select expect('counsellor sees invoices of own leads only', (select count(*) from invoices) = 1);
select act('cou2A@t.test');
select expect('second counsellor cannot see that invoice', (select count(*) from invoices) = 0);

select act('docA@t.test');
select expect('doctor sees own appointment and that patient only', (select count(*) from appointments) = 1 and (select string_agg(id, ',') from patients) = 'P1');
select expect('doctor sees no leads or invoices', (select count(*) from leads) + (select count(*) from invoices) = 0);
select denied('doctor cannot reschedule', $q$update appointments set time='12:00' where id='A1'$q$);
update appointments set status = 'Completed' where id = 'A1';
select expect('doctor can complete a visit', (select status from appointments) = 'Completed');

select act('billA@t.test');
select denied('overpayment', $q$insert into payments (organisation_id,invoice_id,date,amount,method) select 'orgA', id, app.today(), 1001, 'UPI' from invoices$q$);
select denied('future-dated payment', $q$insert into payments (organisation_id,invoice_id,date,amount,method) select 'orgA', id, app.today()+1, 1, 'UPI' from invoices$q$);
insert into payments (organisation_id,id,invoice_id,date,amount,method) select 'orgA','PAY1', id, app.today(), 400, 'UPI' from invoices;
select expect('late payment creates a recovery event', (select sum(amount) from revenue_recovery_events) = 400);
select denied('payments cannot be edited', $q$update payments set amount = 1$q$);
select denied('payments cannot be deleted', $q$delete from payments$q$);
select denied('paid invoice cannot be cancelled', $q$update invoices set cancelled = true$q$);
select denied('audit log cannot be written', $q$insert into audit_logs (action, entity) values ('x','y')$q$);

select act('mgrA@t.test');
select expect('branch manager sees own branch only', (select count(*) from leads) = 1);

select act('ownerA@t.test');
update leads set status = 'Converted' where id = 'L1';
update treatment_plans set stage = 'Completed' where lead_id = 'L1';
update leads set status = 'Converted' where id = 'L1';
select expect('completed stage survives lead sync', (select stage from treatment_plans where lead_id = 'L1') = 'Completed');
select expect('status change adds no money', (select sum(amount) from payments) = 400);
select act('docA@t.test');
update treatment_plans set doctor = doctor where false;
select act('ownerA@t.test');
update treatment_plans set doctor = 'Dr A' where lead_id = 'L1';
select act('docA@t.test');
update treatment_plans set stage = 'Consultation' where lead_id = 'L1';
select act('ownerA@t.test');
select expect('doctor stage change reaches the lead', (select status from leads where id = 'L1') = 'Consultation');
select denied('owner cannot change own role', $q$update user_roles set role_key='doctor' where user_id=auth.uid()$q$);

-- 0004: permissions, features, staff changes, patient names
select act('ownerA@t.test');
select expect('storage usage is empty without Supabase storage', (select count(*) from storage_usage()) = 0);
insert into app_settings values ('orgA','perm:reception:appointments','false');
select act('recA@t.test');
select expect('switched-off module is hidden from that role', (select count(*) from appointments) = 0);
select expect('other modules stay available', (select count(*) from leads) = 1);
select denied('switched-off module refuses inserts', $q$insert into appointments (organisation_id,patient,doctor,department,branch,date,time,type) values ('orgA','Test One','Dr A','F','North',app.today(),'11:00','Review')$q$);
select act('docA@t.test');
select expect('another role is unaffected', (select count(*) from appointments) = 1);

reset role;
insert into auth.users (email, raw_user_meta_data) values ('clinicA@t.test', '{"full_name":"Clinic A"}');
insert into user_roles (organisation_id, user_id, role_key) select 'orgA', id, 'clinic' from profiles where email = 'clinicA@t.test';
set role authenticated;
select act('clinicA@t.test');
select denied('clinic admin cannot write permission switches', $q$insert into app_settings values ('orgA','perm:billing:invoices','false')$q$);
select denied('clinic admin cannot re-enable a switched-off permission', $q$update app_settings set value='true' where key='perm:reception:appointments'$q$);
select denied('clinic admin cannot delete a permission switch', $q$delete from app_settings where key='perm:reception:appointments'$q$);
select denied('clinic admin cannot write feature switches', $q$insert into app_settings values ('orgA','feature:Invoicing','true')$q$);
select denied('clinic admin cannot change the owner''s branch', $q$insert into user_branch_access select 'orgA', user_id, 'b1' from user_roles where organisation_id='orgA' and role_key='owner'$q$);
select denied('clinic admin cannot promote someone to clinic admin', $q$select set_member('orgA', (select id from profiles where email='recA@t.test'), 'clinic', 'North')$q$);

select act('recA@t.test');
select denied('reception cannot change staff', $q$select set_member('orgA', (select id from profiles where email='couA@t.test'), 'doctor', '')$q$);
select act('ownerB@t.test');
select denied('another organisation cannot change staff', $q$select set_member('orgA', (select user_id from user_roles limit 1), 'doctor', '')$q$);

select act('ownerA@t.test');
select denied('branch role needs a branch', $q$select set_member('orgA', (select id from profiles where email='billA@t.test'), 'reception', '')$q$);
select denied('nobody can be made owner', $q$select set_member('orgA', (select id from profiles where email='billA@t.test'), 'owner', '')$q$);
select set_member('orgA', (select id from profiles where email='recA@t.test'), 'reception', 'South');
select act('recA@t.test');
select expect('branch reassignment moves data access', (select string_agg(id, ',') from leads) = 'L2');

select act('super@t.test');
insert into app_settings values ('orgA','feature:Invoicing','false');
select act('ownerA@t.test');
select expect('switched-off feature hides invoices and payments', (select count(*) from invoices) + (select count(*) from payments) = 0);
select denied('owner cannot switch the feature back on', $q$update app_settings set value='true' where key='feature:Invoicing'$q$);
select act('super@t.test');
update app_settings set value='true' where key='feature:Invoicing';
select act('ownerA@t.test');
select expect('feature restored', (select count(*) from invoices) = 1);

insert into patients (organisation_id,id,name,phone,branch) values ('orgA','P3','No Records','9000000005','North');
update patients set name = 'No Records Yet', city = 'Pune' where id = 'P3';
select expect('unused patient name can be corrected', (select name from patients where id='P3') = 'No Records Yet');
select denied('patient name in use is fixed', $q$update patients set name='Renamed' where id='P1'$q$);
update patients set phone = '9000000006' where id = 'P1';
select expect('other patient details can be edited', (select phone from patients where id='P1') = '9000000006');
insert into payments (organisation_id,id,invoice_id,date,amount,method,kind,reference) select 'orgA','RF1', id, app.today(), 100, 'UPI', 'Refund', 'test' from invoices;
select expect('refund recorded', (select count(*) from payments where kind='Refund') = 1);
select denied('refund above amount paid', $q$insert into payments (organisation_id,invoice_id,date,amount,method,kind) select 'orgA', id, app.today(), 301, 'UPI', 'Refund' from invoices$q$);

select act('super@t.test');
update organisations set status = 'Suspended' where id = 'orgA';
select act('ownerA@t.test');
select expect('suspended organisation is locked out', (select count(*) from leads) = 0);

reset role; set role anon;
select denied('anonymous cannot read', $q$select * from leads$q$);
reset role;

-- 0005: limits, expiry, plan modules, branding, tickets, website enquiries
reset role;
update organisations set status = 'Active' where id = 'orgA';
select expect('plan switches off modules it does not include', (select count(*) from app_settings where scope='orgA' and key='feature:Advanced Reports' and value='false') = 1);
update organisations set max_branches = 2, max_users = 8 where id = 'orgA';
set role authenticated;
select act('ownerA@t.test');
select denied('branch limit', $q$insert into branches (organisation_id,id,name) values ('orgA','b3','East')$q$);
insert into branches (organisation_id,id,name,status) values ('orgA','b3','East','Inactive');
select denied('branch limit on re-activation', $q$update branches set status='Active' where id='b3'$q$);
select denied('owner cannot raise own limit', $q$update organisations set max_branches = 99 where id='orgA'$q$);
reset role;
insert into auth.users (email) values ('extra@t.test');
select denied('user limit applies even to the server key', $q$insert into user_roles (organisation_id,user_id,role_key) select 'orgA', id, 'billing' from profiles where email='extra@t.test'$q$);
update user_roles set status='Disabled' where user_id = (select id from profiles where email='billA@t.test');
insert into user_roles (organisation_id,user_id,role_key) select 'orgA', id, 'billing' from profiles where email='extra@t.test';
select denied('re-enabling over the limit', $q$update user_roles set status='Active' where user_id = (select id from profiles where email='billA@t.test')$q$);

update organisations set expires_on = app.today() - 1 where id = 'orgA';
set role authenticated;
select act('ownerA@t.test');
select expect('expired organisation is locked out', (select count(*) from leads) = 0);
select expect('expired shows as Expired', (select status from platform_organisations() where id='orgA') = 'Expired');
reset role;
insert into subscriptions (organisation_id,plan,amount,due) values ('orgA','Growth',7999,app.today());
update subscriptions set status='Paid' where organisation_id='orgA';
select expect('paid charge extends access by a month', (select expires_on from organisations where id='orgA') = (app.today() + interval '1 month')::date);
set role authenticated;
select act('ownerA@t.test');
select expect('access returns after payment', (select count(*) from leads) > 0);

reset role;
insert into organisations (id,name,type,plan,status) values ('orgT','Trial Org','Hospital','Starter','Trial');
select expect('trial gets an end date', (select expires_on from organisations where id='orgT') = app.today() + 14);
select expect('starter has no invoicing', (select count(*) from app_settings where scope='orgT' and key='feature:Invoicing') = 1);
update organisations set plan='Enterprise' where id='orgT';
select expect('upgrade switches everything on', (select count(*) from app_settings where scope='orgT' and key like 'feature:%') = 0);
update subscription_plans set modules = array['Leads'] where name='Enterprise';
select expect('editing a plan updates its organisations', (select count(*) from app_settings where scope='orgT' and key like 'feature:%') = 4);

set role authenticated;
select act('ownerA@t.test');
select set_branding('orgA', 'data:image/jpeg;base64,AAAA', 'Road 1', '9000000000');
select expect('owner saves branding', (select logo from organisations where id='orgA') like 'data:image/jpeg%');
select denied('owner cannot brand another organisation', $q$select set_branding('orgB','', 'x','y')$q$);
insert into support_tickets (organisation_id,id,subject,category,priority,status,assignee,messages) values ('orgA','T1','Help','Access','Low','Resolved','Someone','[{"from":"Fake","text":"Cannot open"}]');
select expect('clinic ticket starts open and unassigned', (select status || '/' || assignee from support_tickets where id='T1') = 'Open/');
select expect('sender name comes from the account', (select messages->0->>'from' from support_tickets where id='T1') = 'Owner A');
select reply_ticket('T1', 'Any update?');
select expect('reply added', (select jsonb_array_length(messages) from support_tickets where id='T1') = 2);
select denied('clinic cannot change ticket status', $q$update support_tickets set status='In progress' where id='T1'$q$);
select act('ownerB@t.test');
select denied('other tenant cannot reply', $q$select reply_ticket('T1','x')$q$);
select expect('other tenant sees no ticket', (select count(*) from support_tickets) = 0);
select act('recA@t.test');
select expect('reception sees no tickets', (select count(*) from support_tickets) = 0);

reset role; set role anon;
select website_enquiry('Visitor','Clinic','9000000010','','Pune','Call me');
select denied('anonymous cannot read enquiries', $q$select * from website_enquiries$q$);
select denied('anonymous cannot read organisations', $q$select * from organisations$q$);
select expect('login brand exposes name only for a known code', (select count(*) from login_brand('nope')) = 0);
select denied('anonymous cannot call other functions', $q$select * from platform_organisations()$q$);
reset role; set role authenticated;
select act('super@t.test');
select expect('platform reads website enquiries', (select count(*) from website_enquiries) = 1);
select act('ownerA@t.test');
select expect('organisations cannot read website enquiries', (select count(*) from website_enquiries) = 0);
reset role;

-- 0006: invoice view and working sets
reset role;
update organisations set status='Active', expires_on=null where id='orgA';
set role authenticated;
select act('ownerA@t.test');
insert into invoices (organisation_id,id,patient,lead_id,service,branch,date,due,amount,discount,tax_rate) values
  ('orgA','x','Test One','L1','IVF','North',app.today()-400,app.today()-390,7000,100,18),
  ('orgA','x','Test One','L1','IVF','North',app.today()-400,app.today()-390,7001,0,0),
  ('orgA','x','Test One','L1','IVF','North',app.today()-400,app.today()-390,7002,0,0);
select (select id from invoices where amount=7000) as o1, (select id from invoices where amount=7001) as o2, (select id from invoices where amount=7002) as o3 \gset
insert into payments (organisation_id,id,invoice_id,date,amount,method,kind) values
  ('orgA','PO1',:'o1',app.today()-399,500,'UPI','Payment'),
  ('orgA','PO2',:'o2',app.today()-399,7001,'UPI','Payment'),
  ('orgA','PO3',:'o3',app.today()-399,7002,'UPI','Payment');
insert into payments (organisation_id,id,invoice_id,date,amount,method,kind) values ('orgA','PO4',:'o3',app.today()-1,100,'UPI','Refund');
select expect('view total matches the app rule', (select total from invoice_view where id=:'o1') = 8142);
select expect('view balance and status', (select balance::int||'/'||status from invoice_view where id=:'o1') = '7642/Overdue');
select expect('refund reduces paid', (select paid from invoice_view where id=:'o3') = 6902);
select expect('working set keeps open invoice', (select count(*) from working_invoices('orgA', app.today()-190) where id=:'o1') = 1);
select expect('working set keeps old invoice that had a recent refund', (select count(*) from working_invoices('orgA', app.today()-190) where id=:'o3') = 1);
select expect('working set drops old closed invoice', (select count(*) from working_invoices('orgA', app.today()-190) where id=:'o2') = 0);
select expect('working payments are complete for kept invoices', (select count(*) from working_payments('orgA', app.today()-190) where invoice_id=:'o3') = 2);
select act('ownerB@t.test');
select expect('other tenant cannot read invoice view rows', (select count(*) from invoice_view) = 0);

-- Permission memory inside one transaction must never be stale.
select act('ownerA@t.test');
begin;
select expect('owner sees leads inside the transaction', (select count(*) from leads where organisation_id='orgA') > 0);
reset role;
update organisations set status='Suspended' where id='orgA';
set role authenticated;
select act('ownerA@t.test');
select expect('suspension is seen at once, same transaction', (select count(*) from leads where organisation_id='orgA') = 0);
reset role;
update organisations set status='Active' where id='orgA';
set role authenticated;
select act('ownerA@t.test');
select expect('reactivation is seen at once, same transaction', (select count(*) from leads where organisation_id='orgA') > 0);
select act('ownerB@t.test');
select expect('another user in the same transaction gets their own answer', (select count(*) from leads where organisation_id='orgA') = 0);
commit;
reset role;
\echo 'ALL TESTS PASSED'
