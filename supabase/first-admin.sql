-- Run once, after creating your user in Supabase Dashboard > Authentication > Users.
-- Replace the email, then run in the SQL editor.
insert into public.platform_admins (user_id, role_key)
select id, 'super-owner' from public.profiles where email = 'you@yourdomain.com';
