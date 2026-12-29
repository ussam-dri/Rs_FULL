alter table public.drivers
  add column last_latitude double precision,
  add column last_longitude double precision,
  add column location_updated_at timestamptz;

create index if not exists orders_driver_created_idx on public.orders (driver_id, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);

create or replace function public.set_driver_location(p_latitude double precision, p_longitude double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'driver') then raise exception 'NOT_ALLOWED'; end if;
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'INVALID_LOCATION';
  end if;
  update public.drivers set last_latitude = p_latitude, last_longitude = p_longitude, location_updated_at = now()
    where user_id = auth.uid() and is_active;
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;
revoke all on function public.set_driver_location(double precision, double precision) from public, anon;
grant execute on function public.set_driver_location(double precision, double precision) to authenticated;

create or replace function public.order_driver_location(p_order_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  select jsonb_build_object('latitude', d.last_latitude, 'longitude', d.last_longitude, 'updated_at', d.location_updated_at, 'name', d.display_name)
    into v_result
    from public.orders o join public.drivers d on d.id = o.driver_id
    where o.id = p_order_id
      and o.status in ('picked_up', 'on_the_way')
      and d.last_latitude is not null
      and (o.user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
  return v_result;
end $$;
revoke all on function public.order_driver_location(uuid) from public, anon;
grant execute on function public.order_driver_location(uuid) to authenticated;

-- Runs with the caller's own access: managers see every order, a delivery person only their deliveries.
create or replace function public.order_stats(p_from timestamptz, p_driver_id uuid default null)
returns jsonb language sql stable security invoker set search_path = public as $$
  with o as (
    select * from public.orders
    where created_at >= p_from and (p_driver_id is null or driver_id = p_driver_id)
  )
  select jsonb_build_object(
    'total', (select count(*) from o),
    'delivered', (select count(*) from o where status = 'delivered'),
    'cancelled', (select count(*) from o where status = 'cancelled'),
    'failed', (select count(*) from o where status = 'failed'),
    'revenue', (select coalesce(sum(total), 0) from o where status = 'delivered'),
    'cash', (select coalesce(sum(cash_collected), 0) from o where status = 'delivered'),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'orders', n, 'revenue', revenue) order by day), '[]'::jsonb) from (
      select to_char(created_at at time zone 'Africa/Casablanca', 'YYYY-MM-DD') as day, count(*) as n,
             coalesce(sum(total) filter (where status = 'delivered'), 0) as revenue
      from o group by 1 order by 1 desc limit 31) t),
    'top_items', (select coalesce(jsonb_agg(jsonb_build_object('name_fr', name_fr, 'name_ar', name_ar, 'name_en', name_en, 'quantity', qty) order by qty desc, name_fr), '[]'::jsonb) from (
      select oi.name_fr, oi.name_ar, oi.name_en, sum(oi.quantity) as qty
      from public.order_items oi join o on o.id = oi.order_id
      where o.status = 'delivered' group by 1, 2, 3 order by qty desc, oi.name_fr limit 5) t),
    'drivers', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', display_name, 'delivered', delivered, 'failed', failed, 'cash', cash) order by delivered desc, display_name), '[]'::jsonb) from (
      select d.id, d.display_name,
             count(*) filter (where o.status = 'delivered') as delivered,
             count(*) filter (where o.status = 'failed') as failed,
             coalesce(sum(o.cash_collected) filter (where o.status = 'delivered'), 0) as cash
      from o join public.drivers d on d.id = o.driver_id
      where o.status in ('delivered', 'failed') group by d.id, d.display_name) t)
  );
$$;
revoke all on function public.order_stats(timestamptz, uuid) from public, anon;
grant execute on function public.order_stats(timestamptz, uuid) to authenticated;