alter table public.items add column available_weekdays integer[];
update public.items set available_weekdays = array[5] where category_id = '30000000-0000-0000-0000-000000000005';

do $$ declare f text; begin
  select pg_get_functiondef('public._compute_order(jsonb,text,double precision,double precision)'::regprocedure) into f;
  f := replace(f, 'if p_items is null or', 'if (p_latitude is null) <> (p_longitude is null) or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception ''INVALID_LOCATION''; end if; if p_items is null or');
  f := replace(f, 'and i.is_visible and not i.is_archived and i.is_available', 'and i.is_visible and not i.is_archived and i.is_available and (i.available_weekdays is null or extract(dow from now() at time zone ''Africa/Casablanca'')::integer = any(i.available_weekdays))');
  execute f;
end $$;

create or replace function public.guard_status_actor() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = old.status then raise exception 'INVALID_TRANSITION'; end if;
  if new.status in ('picked_up','on_the_way','delivered','failed') and (not public.has_role(auth.uid(),'driver') or not exists (select 1 from public.drivers where id=old.driver_id and user_id=auth.uid() and is_active)) then raise exception 'NOT_ALLOWED'; end if;
  return new;
end $$;
create trigger orders_guard_actor before update of status on public.orders for each row execute function public.guard_status_actor();
revoke all on function public.guard_status_actor() from public,anon,authenticated;

drop policy "Client own, driver assigned, admin all" on public.orders;
create policy "Client own, active driver assigned, admin all" on public.orders for select to authenticated using (
  user_id = (select auth.uid())
  or ((select public.has_role((select auth.uid()),'driver')) and driver_id in (select id from public.drivers where user_id=(select auth.uid()) and is_active))
  or (select public.has_role((select auth.uid()),'admin'))
);