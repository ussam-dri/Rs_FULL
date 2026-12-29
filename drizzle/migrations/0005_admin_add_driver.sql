create or replace function public.admin_add_driver(p_phone text, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_phone text := public.normalize_ma_phone(p_phone);
  v_name text := left(trim(coalesce(p_name, '')), 80);
  v_user uuid; v_id uuid;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  if v_phone is null then raise exception 'INVALID_PHONE'; end if;
  if length(v_name) < 2 then raise exception 'INVALID_NAME'; end if;
  select id into v_user from public.profiles where phone = v_phone order by created_at limit 1;
  if v_user is null then raise exception 'DRIVER_NOT_FOUND'; end if;
  insert into public.user_roles (user_id, role)
    select v_user, 'driver' where not exists (select 1 from public.user_roles where user_id = v_user and role = 'driver');
  select id into v_id from public.drivers where user_id = v_user;
  if v_id is null then
    insert into public.drivers (user_id, display_name, phone) values (v_user, v_name, v_phone) returning id into v_id;
  else
    update public.drivers set is_active = true, display_name = v_name, phone = v_phone where id = v_id;
  end if;
  return v_id;
end $$;
revoke all on function public.admin_add_driver(text, text) from public, anon;
grant execute on function public.admin_add_driver(text, text) to authenticated;