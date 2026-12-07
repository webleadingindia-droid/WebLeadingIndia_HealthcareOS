-- Plans only. No sample patients are ever seeded into a real project.
insert into public.subscription_plans (id, name, price, users, branches, storage_gb, features, modules) values
 ('starter','Starter',2999,5,1,5,'Leads, Follow-ups, Appointments', array['Leads','Appointments']),
 ('growth','Growth',7999,25,5,50,'Starter + Invoicing, Revenue Intelligence', array['Leads','Appointments','Invoicing','Revenue Intelligence']),
 ('enterprise','Enterprise',19999,200,50,500,'Growth + Advanced Reports, Priority Support', array['Leads','Appointments','Invoicing','Revenue Intelligence','Advanced Reports'])
on conflict do nothing;
