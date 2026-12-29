-- ===== updated_at + sample guards =====
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
create trigger categories_touch before update on public.categories for each row execute function public.touch_updated_at();

create or replace function public.guard_items()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.is_sample and new.is_visible and not new.is_archived
     and (select accepting_orders from public.settings where id = 1) then
    raise exception 'SAMPLE_ITEMS_PUBLISHED';
  end if;
  return new;
end $$;
create trigger items_guard before insert or update on public.items for each row execute function public.guard_items();

create or replace function public.guard_settings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if jsonb_typeof(new.opening_hours) <> 'object' then raise exception 'INVALID_OPENING_HOURS'; end if;
  if new.accepting_orders and exists (
    select 1 from public.items where is_sample and is_visible and not is_archived
  ) then
    raise exception 'SAMPLE_ITEMS_PUBLISHED';
  end if;
  return new;
end $$;
create trigger settings_guard before update on public.settings for each row execute function public.guard_settings();

-- ===== Helpers =====
create or replace function public.normalize_ma_phone(p text)
returns text language plpgsql immutable set search_path = public as $$
declare v text;
begin
  v := regexp_replace(coalesce(p, ''), '[\s\-\.\(\)]', '', 'g');
  if v ~ '^00212' then v := '+' || substr(v, 3); end if;
  if v ~ '^0[5-7][0-9]{8}$' then v := '+212' || substr(v, 2); end if;
  if v ~ '^212[5-7][0-9]{8}$' then v := '+' || v; end if;
  if v ~ '^\+212[5-7][0-9]{8}$' then return v; end if;
  return null;
end $$;

-- opening_hours: {"0":[{"open":"08:00","close":"23:00"}], ...} keys are weekday numbers, 0 = Sunday.
-- A slot whose close time is not after its open time runs past midnight. No hours set = closed.
create or replace function public.is_open_now()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_hours jsonb;
  v_local timestamp := now() at time zone 'Africa/Casablanca';
  v_dow int := extract(dow from v_local)::int;
  v_prev int := (extract(dow from v_local)::int + 6) % 7;
  v_t time := v_local::time;
  v_slot jsonb; v_o time; v_c time;
begin
  select opening_hours into v_hours from public.settings where id = 1;
  for v_slot in select * from jsonb_array_elements(coalesce(v_hours -> v_dow::text, '[]'::jsonb)) loop
    v_o := (v_slot ->> 'open')::time; v_c := (v_slot ->> 'close')::time;
    if v_c > v_o and v_t >= v_o and v_t < v_c then return true; end if;
    if v_c <= v_o and v_t >= v_o then return true; end if;
  end loop;
  for v_slot in select * from jsonb_array_elements(coalesce(v_hours -> v_prev::text, '[]'::jsonb)) loop
    v_o := (v_slot ->> 'open')::time; v_c := (v_slot ->> 'close')::time;
    if v_c <= v_o and v_t < v_c then return true; end if;
  end loop;
  return false;
end $$;

-- ===== Pricing engine (server-side only) =====
create or replace function public._compute_order(p_items jsonb, p_promo_code text, p_latitude double precision, p_longitude double precision)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  s public.settings%rowtype;
  v_line jsonb;
  v_item public.items%rowtype;
  v_variant public.item_variants%rowtype;
  v_group public.additive_groups%rowtype;
  v_promo public.promo_codes%rowtype;
  v_qty int; v_unit numeric(10,2); v_udisc numeric(10,2); v_add_total numeric(10,2);
  v_add_json jsonb; v_add_ids uuid[]; v_cnt int; v_variant_id uuid; v_variant_name text;
  v_lines jsonb := '[]'::jsonb;
  v_subtotal numeric(10,2) := 0; v_item_disc numeric(10,2) := 0;
  v_after_items numeric(10,2); v_offer_disc numeric(10,2) := 0; v_after_offer numeric(10,2);
  v_promo_disc numeric(10,2) := 0; v_promo_free boolean := false; v_promo_id uuid; v_promo_code text; v_promo_error text;
  v_fee numeric(10,2); v_dist numeric(10,2); v_distance_error text; v_total numeric(10,2);
  v_note text; v_idx int := 0;
begin
  select * into s from public.settings where id = 1;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'CART_TOO_LARGE'; end if;

  for v_line in select * from jsonb_array_elements(p_items) loop
    v_idx := v_idx + 1;
    begin
      v_qty := (v_line ->> 'quantity')::int;
    exception when others then raise exception 'INVALID_QUANTITY';
    end;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'INVALID_QUANTITY'; end if;

    select i.* into v_item from public.items i join public.categories c on c.id = i.category_id
     where i.id = nullif(v_line ->> 'item_id', '')::uuid
       and i.is_visible and not i.is_archived and i.is_available
       and c.is_visible and not c.is_archived;
    if not found then raise exception 'ITEM_UNAVAILABLE:%', v_line ->> 'item_id'; end if;

    v_unit := v_item.price; v_variant_id := null; v_variant_name := null;
    if exists (select 1 from public.item_variants where item_id = v_item.id) then
      select * into v_variant from public.item_variants
       where id = nullif(v_line ->> 'variant_id', '')::uuid and item_id = v_item.id and is_available;
      if not found then raise exception 'VARIANT_UNAVAILABLE:%', v_item.id; end if;
      v_unit := v_variant.price; v_variant_id := v_variant.id; v_variant_name := v_variant.name_fr;
    end if;

    v_add_ids := array(select distinct x::uuid from jsonb_array_elements_text(coalesce(v_line -> 'additive_ids', '[]'::jsonb)) x);
    if exists (
      select 1 from unnest(v_add_ids) aid
       where not exists (
         select 1 from public.additives a
           join public.item_additive_groups iag on iag.group_id = a.group_id and iag.item_id = v_item.id
           join public.additive_groups g on g.id = a.group_id and not g.is_archived
          where a.id = aid and a.is_available)
    ) then
      raise exception 'ADDITIVE_UNAVAILABLE:%', v_item.id;
    end if;

    for v_group in select g.* from public.additive_groups g
        join public.item_additive_groups iag on iag.group_id = g.id
       where iag.item_id = v_item.id and not g.is_archived loop
      select count(*) into v_cnt from public.additives a where a.group_id = v_group.id and a.id = any(v_add_ids);
      if v_cnt < v_group.min_select or v_cnt > v_group.max_select then
        raise exception 'ADDITIVE_RULE:%', v_group.id;
      end if;
    end loop;

    select coalesce(sum(a.price), 0),
           coalesce(jsonb_agg(jsonb_build_object(
             'additive_id', a.id, 'group_name', g.name_fr,
             'name_fr', a.name_fr, 'name_ar', a.name_ar, 'name_en', a.name_en, 'price', a.price
           ) order by g.sort_order, a.sort_order), '[]'::jsonb)
      into v_add_total, v_add_json
      from public.additives a join public.additive_groups g on g.id = a.group_id
     where a.id = any(v_add_ids);

    -- best single item/category offer, applied to the base price
    select coalesce(max(case when o.kind = 'percent' then round(v_unit * o.value / 100, 2) else least(o.value, v_unit) end), 0)
      into v_udisc
      from public.offers o
     where o.is_active
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())
       and ((o.scope = 'item' and o.item_id = v_item.id) or (o.scope = 'category' and o.category_id = v_item.category_id));

    v_note := left(nullif(trim(coalesce(v_line ->> 'note', '')), ''), 300);
    v_subtotal := v_subtotal + (v_unit + v_add_total) * v_qty;
    v_item_disc := v_item_disc + v_udisc * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'item_id', v_item.id, 'variant_id', v_variant_id,
      'name_fr', v_item.name_fr, 'name_ar', v_item.name_ar, 'name_en', v_item.name_en,
      'variant_name', v_variant_name, 'unit_price', v_unit, 'unit_discount', v_udisc,
      'additives_unit_total', v_add_total, 'quantity', v_qty,
      'line_total', (v_unit - v_udisc + v_add_total) * v_qty,
      'note', v_note, 'additives', v_add_json, 'sort_order', v_idx
    ));
  end loop;

  v_after_items := v_subtotal - v_item_disc;

  select coalesce(max(case when o.kind = 'percent' then round(v_after_items * o.value / 100, 2) else least(o.value, v_after_items) end), 0)
    into v_offer_disc
    from public.offers o
   where o.is_active and o.scope = 'cart' and o.min_order <= v_after_items
     and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now());
  v_after_offer := v_after_items - v_offer_disc;

  if nullif(trim(coalesce(p_promo_code, '')), '') is not null then
    select * into v_promo from public.promo_codes where code = upper(trim(p_promo_code));
    if not found or not v_promo.is_active
       or (v_promo.starts_at is not null and v_promo.starts_at > now())
       or (v_promo.ends_at is not null and v_promo.ends_at <= now()) then
      v_promo_error := 'PROMO_INVALID';
    elsif v_promo.usage_limit is not null and v_promo.used_count >= v_promo.usage_limit then
      v_promo_error := 'PROMO_EXHAUSTED';
    elsif v_after_items < v_promo.min_order then
      v_promo_error := 'PROMO_MIN_ORDER';
    else
      v_promo_id := v_promo.id; v_promo_code := v_promo.code; v_promo_free := v_promo.free_delivery;
      v_promo_disc := case when v_promo.kind = 'percent' then round(v_after_offer * v_promo.value / 100, 2)
                           else least(v_promo.value, v_after_offer) end;
    end if;
  end if;

  v_fee := s.delivery_fee;
  if v_promo_free
     or (s.free_delivery_threshold is not null and v_after_items >= s.free_delivery_threshold)
     or exists (select 1 from public.offers o where o.is_active and o.scope = 'delivery' and o.min_order <= v_after_items
                  and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())) then
    v_fee := 0;
  end if;

  if p_latitude is not null and p_longitude is not null then
    v_dist := round((6371 * 2 * asin(sqrt(
      power(sin(radians(p_latitude - s.restaurant_latitude) / 2), 2)
      + cos(radians(s.restaurant_latitude)) * cos(radians(p_latitude))
        * power(sin(radians(p_longitude - s.restaurant_longitude) / 2), 2)
    )))::numeric, 2);
    if s.max_distance_km is not null and v_dist > s.max_distance_km then v_distance_error := 'TOO_FAR'; end if;
  end if;

  v_total := greatest(v_after_offer - v_promo_disc, 0) + v_fee;

  return jsonb_build_object(
    'lines', v_lines, 'subtotal', v_subtotal, 'item_discount', v_item_disc,
    'offer_discount', v_offer_disc, 'promo_discount', v_promo_disc, 'delivery_fee', v_fee,
    'total', v_total, 'distance_km', v_dist, 'promo_code_id', v_promo_id, 'promo_code', v_promo_code,
    'promo_error', v_promo_error, 'distance_error', v_distance_error,
    'min_order', s.min_order, 'below_min_order', v_after_items < s.min_order
  );
end $$;

create or replace function public.quote_order(p_items jsonb, p_promo_code text default null, p_latitude double precision default null, p_longitude double precision default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  -- promo codes are checked only for signed-in users
  return public._compute_order(p_items, case when auth.uid() is null then null else p_promo_code end, p_latitude, p_longitude);
end $$;

-- ===== Status change validation + logging =====
create or replace function public.validate_order_transition()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'new' and new.status in ('accepted','cancelled')) or
      (old.status = 'accepted' and new.status in ('preparing','cancelled')) or
      (old.status = 'preparing' and new.status in ('ready','cancelled')) or
      (old.status = 'ready' and new.status in ('picked_up','cancelled')) or
      (old.status = 'picked_up' and new.status in ('on_the_way','failed')) or
      (old.status = 'on_the_way' and new.status in ('delivered','failed'))
    ) then
      raise exception 'INVALID_TRANSITION';
    end if;
    if new.status = 'delivered' then new.delivered_at := now(); end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger orders_validate_transition before update on public.orders for each row execute function public.validate_order_transition();

create or replace function public.log_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
    values (new.id, null, new.status, auth.uid(), null);
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
    values (new.id, old.status, new.status, auth.uid(), nullif(current_setting('app.status_note', true), ''));
  end if;
  return new;
end $$;
create trigger orders_log_status after insert or update on public.orders for each row execute function public.log_order_status();

-- ===== Place order =====
create or replace function public.place_order(
  p_items jsonb,
  p_customer jsonb,
  p_idempotency_key uuid,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_promo_code text default null,
  p_pay_with numeric default null,
  p_language text default 'fr'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.orders%rowtype;
  v_profile public.profiles%rowtype;
  s public.settings%rowtype;
  q jsonb; v_line jsonb; v_add jsonb;
  v_name text; v_phone text; v_address text;
  v_order_id uuid; v_order_number bigint; v_item_row_id uuid;
  v_total numeric(10,2); v_promo public.promo_codes%rowtype;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_idempotency_key is null then raise exception 'INVALID_REQUEST'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  select * into v_existing from public.orders where user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'duplicate', true);
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then raise exception 'AUTH_REQUIRED'; end if;
  if v_profile.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;
  if v_profile.phone is null then raise exception 'PHONE_REQUIRED'; end if;

  select * into s from public.settings where id = 1;
  if not s.accepting_orders then raise exception 'NOT_ACCEPTING'; end if;
  if exists (select 1 from public.items where is_sample and is_visible and not is_archived) then raise exception 'NOT_ACCEPTING'; end if;
  if not public.is_open_now() then raise exception 'CLOSED'; end if;

  if (select count(*) from public.orders where user_id = v_uid and status not in ('delivered','cancelled','failed')) >= 3 then
    raise exception 'TOO_MANY_OPEN_ORDERS';
  end if;

  v_name := left(trim(coalesce(p_customer ->> 'full_name', '')), 100);
  v_phone := public.normalize_ma_phone(p_customer ->> 'phone');
  v_address := left(trim(coalesce(p_customer ->> 'address', '')), 300);
  if length(v_name) < 2 then raise exception 'INVALID_NAME'; end if;
  if v_phone is null then raise exception 'INVALID_PHONE'; end if;
  if length(v_address) < 5 then raise exception 'INVALID_ADDRESS'; end if;
  if p_latitude is not null and (p_latitude not between -90 and 90 or p_longitude is null or p_longitude not between -180 and 180) then
    raise exception 'INVALID_LOCATION';
  end if;

  q := public._compute_order(p_items, p_promo_code, p_latitude, p_longitude);
  if q ->> 'promo_error' is not null then raise exception '%', q ->> 'promo_error'; end if;
  if q ->> 'distance_error' is not null then raise exception '%', q ->> 'distance_error'; end if;
  if (q ->> 'below_min_order')::boolean then raise exception 'MIN_ORDER'; end if;

  v_total := (q ->> 'total')::numeric;
  if p_pay_with is not null and p_pay_with < v_total then raise exception 'PAY_WITH_TOO_LOW'; end if;

  if q ->> 'promo_code_id' is not null then
    select * into v_promo from public.promo_codes where id = (q ->> 'promo_code_id')::uuid for update;
    if v_promo.usage_limit is not null and v_promo.used_count >= v_promo.usage_limit then raise exception 'PROMO_EXHAUSTED'; end if;
    update public.promo_codes set used_count = used_count + 1 where id = v_promo.id;
  end if;

  insert into public.orders (
    user_id, customer_name, customer_phone, address, neighbourhood, landmark, delivery_note,
    latitude, longitude, distance_km, subtotal, item_discount, offer_discount, promo_discount,
    delivery_fee, total, promo_code_id, promo_code, pay_with, change_due, idempotency_key, language
  ) values (
    v_uid, v_name, v_phone, v_address,
    left(nullif(trim(coalesce(p_customer ->> 'neighbourhood', '')), ''), 120),
    left(nullif(trim(coalesce(p_customer ->> 'landmark', '')), ''), 200),
    left(nullif(trim(coalesce(p_customer ->> 'delivery_note', '')), ''), 300),
    p_latitude, p_longitude, nullif(q ->> 'distance_km', '')::numeric,
    (q ->> 'subtotal')::numeric, (q ->> 'item_discount')::numeric, (q ->> 'offer_discount')::numeric,
    (q ->> 'promo_discount')::numeric, (q ->> 'delivery_fee')::numeric, v_total,
    nullif(q ->> 'promo_code_id', '')::uuid, q ->> 'promo_code',
    p_pay_with, case when p_pay_with is not null then p_pay_with - v_total end,
    p_idempotency_key, case when p_language in ('fr','ar','en') then p_language else 'fr' end
  ) returning id, order_number into v_order_id, v_order_number;

  for v_line in select * from jsonb_array_elements(q -> 'lines') loop
    insert into public.order_items (order_id, item_id, variant_id, name_fr, name_ar, name_en, variant_name,
      unit_price, unit_discount, additives_unit_total, quantity, line_total, note, sort_order)
    values (v_order_id, (v_line ->> 'item_id')::uuid, nullif(v_line ->> 'variant_id', '')::uuid,
      v_line ->> 'name_fr', v_line ->> 'name_ar', v_line ->> 'name_en', v_line ->> 'variant_name',
      (v_line ->> 'unit_price')::numeric, (v_line ->> 'unit_discount')::numeric,
      (v_line ->> 'additives_unit_total')::numeric, (v_line ->> 'quantity')::int,
      (v_line ->> 'line_total')::numeric, v_line ->> 'note', (v_line ->> 'sort_order')::int)
    returning id into v_item_row_id;
    for v_add in select * from jsonb_array_elements(v_line -> 'additives') loop
      insert into public.order_item_additives (order_item_id, additive_id, group_name, name_fr, name_ar, name_en, price)
      values (v_item_row_id, (v_add ->> 'additive_id')::uuid, v_add ->> 'group_name',
        v_add ->> 'name_fr', v_add ->> 'name_ar', v_add ->> 'name_en', (v_add ->> 'price')::numeric);
    end loop;
  end loop;

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number, 'total', v_total, 'duplicate', false);
end $$;

-- ===== Status changes =====
create or replace function public.set_order_status(
  p_order_id uuid, p_status public.order_status, p_note text default null, p_cash_collected numeric default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  o public.orders%rowtype;
  v_is_admin boolean;
  v_driver_id uuid;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_is_admin := public.has_role(v_uid, 'admin');
  select id into v_driver_id from public.drivers where user_id = v_uid and is_active;

  if p_status in ('accepted','preparing','ready') then
    if not v_is_admin then raise exception 'NOT_ALLOWED'; end if;
  elsif p_status = 'cancelled' then
    if v_is_admin then
      if v_note is null then raise exception 'REASON_REQUIRED'; end if;
    elsif o.user_id = v_uid then
      if o.status <> 'new' then raise exception 'CANNOT_CANCEL'; end if;
    else
      raise exception 'NOT_ALLOWED';
    end if;
  elsif p_status in ('picked_up','on_the_way','delivered','failed') then
    if v_driver_id is null or o.driver_id is distinct from v_driver_id then raise exception 'NOT_ALLOWED'; end if;
    if p_status = 'delivered' and (p_cash_collected is null or p_cash_collected < 0) then raise exception 'CASH_REQUIRED'; end if;
    if p_status = 'failed' and v_note is null then raise exception 'REASON_REQUIRED'; end if;
  else
    raise exception 'NOT_ALLOWED';
  end if;

  perform set_config('app.status_note', coalesce(v_note, ''), true);
  update public.orders set
    status = p_status,
    cancel_reason = case when p_status = 'cancelled' then coalesce(v_note, 'client') else cancel_reason end,
    failure_reason = case when p_status = 'failed' then v_note else failure_reason end,
    cash_collected = case when p_status = 'delivered' then p_cash_collected else cash_collected end
  where id = p_order_id;

  if p_status = 'cancelled' and o.promo_code_id is not null then
    update public.promo_codes set used_count = greatest(used_count - 1, 0) where id = o.promo_code_id;
  end if;
end $$;

create or replace function public.assign_driver(p_order_id uuid, p_driver_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; v_name text;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status not in ('new','accepted','preparing','ready') then raise exception 'CANNOT_ASSIGN'; end if;
  if p_driver_id is not null then
    select display_name into v_name from public.drivers where id = p_driver_id and is_active;
    if not found then raise exception 'DRIVER_INACTIVE'; end if;
  end if;
  update public.orders set driver_id = p_driver_id where id = p_order_id;
  insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
  values (p_order_id, o.status, o.status, auth.uid(), case when p_driver_id is null then 'driver_unassigned' else 'driver_assigned:' || v_name end);
end $$;

create or replace function public.set_driver_online(p_online boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.drivers set is_online = p_online where user_id = auth.uid() and is_active;
  if not found then raise exception 'NOT_DRIVER'; end if;
end $$;

-- ===== Function permissions =====
revoke all on function public._compute_order(jsonb, text, double precision, double precision) from public, anon, authenticated;
revoke all on function public.quote_order(jsonb, text, double precision, double precision) from public;
grant execute on function public.quote_order(jsonb, text, double precision, double precision) to anon, authenticated;
revoke all on function public.is_open_now() from public;
grant execute on function public.is_open_now() to anon, authenticated;
revoke all on function public.place_order(jsonb, jsonb, uuid, double precision, double precision, text, numeric, text) from public, anon;
grant execute on function public.place_order(jsonb, jsonb, uuid, double precision, double precision, text, numeric, text) to authenticated;
revoke all on function public.set_order_status(uuid, public.order_status, text, numeric) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, text, numeric) to authenticated;
revoke all on function public.assign_driver(uuid, uuid) from public, anon;
grant execute on function public.assign_driver(uuid, uuid) to authenticated;
revoke all on function public.set_driver_online(boolean) from public, anon;
grant execute on function public.set_driver_online(boolean) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.guard_profile_update() from public, anon;
revoke all on function public.guard_items() from public, anon;
revoke all on function public.guard_settings() from public, anon;
revoke all on function public.log_order_status() from public, anon, authenticated;

-- ===== Sample data (flagged is_sample, labelled "Exemple") =====
insert into public.categories (id, name_fr, name_ar, name_en, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'Petit-déjeuner', 'الفطور', 'Breakfast', 1),
  ('10000000-0000-0000-0000-000000000002', 'Entrées et salades', 'المقبلات والسلطات', 'Starters and salads', 2),
  ('10000000-0000-0000-0000-000000000003', 'Tajines', 'الطواجن', 'Tagines', 3),
  ('10000000-0000-0000-0000-000000000004', 'Couscous', 'الكسكس', 'Couscous', 4),
  ('10000000-0000-0000-0000-000000000005', 'Grillades', 'المشويات', 'Grills', 5),
  ('10000000-0000-0000-0000-000000000006', 'Pizzas', 'البيتزا', 'Pizzas', 6),
  ('10000000-0000-0000-0000-000000000007', 'Desserts', 'الحلويات', 'Desserts', 7),
  ('10000000-0000-0000-0000-000000000008', 'Boissons chaudes', 'المشروبات الساخنة', 'Hot drinks', 8),
  ('10000000-0000-0000-0000-000000000009', 'Boissons fraîches', 'المشروبات الباردة', 'Cold drinks', 9);

insert into public.items (category_id, name_fr, name_ar, name_en, description_fr, description_ar, description_en, price, sort_order, is_sample)
select c.id,
       'Exemple ' || n || ' - ' || c.name_fr,
       'مثال ' || n || ' - ' || c.name_ar,
       'Sample ' || n || ' - ' || c.name_en,
       'Article d''exemple. Remplacez-le par un vrai plat dans le gestionnaire de menu.',
       'عنصر تجريبي. استبدله بطبق حقيقي من مدير القائمة.',
       'Sample item. Replace it with a real dish in the menu manager.',
       (n * 10)::numeric(10,2), n, true
  from public.categories c cross join generate_series(1, 2) n;

insert into public.additive_groups (id, name_fr, name_ar, name_en, min_select, max_select, sort_order) values
  ('20000000-0000-0000-0000-000000000001', 'Suppléments (exemple)', 'إضافات (مثال)', 'Extras (sample)', 0, 2, 1);
insert into public.additives (group_id, name_fr, name_ar, name_en, price, sort_order) values
  ('20000000-0000-0000-0000-000000000001', 'Option exemple A', 'خيار تجريبي أ', 'Sample option A', 5, 1),
  ('20000000-0000-0000-0000-000000000001', 'Option exemple B', 'خيار تجريبي ب', 'Sample option B', 0, 2);
insert into public.item_additive_groups (item_id, group_id)
select i.id, '20000000-0000-0000-0000-000000000001' from public.items i
 where i.category_id = '10000000-0000-0000-0000-000000000006';
