-- Replace YOUR_ACCOUNT_EMAIL with the email you used to sign up.
-- Run only from the trusted SQL editor, never from browser code.
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role from auth.users
where lower(email) = lower('YOUR_ACCOUNT_EMAIL')
on conflict (user_id, role) do nothing;
