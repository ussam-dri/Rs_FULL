-- ===== Enums =====
create type public.app_role as enum ('admin', 'driver', 'client');
create type public.order_status as enum ('new','accepted','preparing','ready','picked_up','on_the_way','delivered','cancelled','failed');
create type public.discount_kind as enum ('percent','fixed');
create type public.offer_scope as enum ('item','category','cart','delivery');

-- ===== Profiles & roles =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  preferred_language text not null default 'fr' check (preferred_language in ('fr','ar','en')),
  is_blocked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

create policy "Read own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Update own profile or admin" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  with check (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Read own roles or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create index user_roles_user_id_idx on public.user_roles (user_id);

-- Non-admins cannot change their blocked flag
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_blocked is distinct from old.is_blocked
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED';
  end if;
  if new.phone is not null then
    new.phone := regexp_replace(new.phone, '[\s\-\.]', '', 'g');
    if new.phone ~ '^0[5-7][0-9]{8}$' then new.phone := '+212' || substr(new.phone, 2); end if;
    if new.phone ~ '^212[5-7][0-9]{8}$' then new.phone := '+' || new.phone; end if;
    if new.phone !~ '^\+212[5-7][0-9]{8}$' then raise exception 'INVALID_PHONE'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Signup creates profile + client role
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_phone text;
begin
  v_phone := nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'phone',''), '[\s\-\.]', '', 'g'), '');
  if v_phone ~ '^0[5-7][0-9]{8}$' then v_phone := '+212' || substr(v_phone, 2); end if;
  if v_phone ~ '^212[5-7][0-9]{8}$' then v_phone := '+' || v_phone; end if;
  if v_phone is not null and v_phone !~ '^\+212[5-7][0-9]{8}$' then v_phone := null; end if;
  insert into public.profiles (id, full_name, phone, preferred_language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    v_phone,
    case when new.raw_user_meta_data->>'language' in ('fr','ar','en') then new.raw_user_meta_data->>'language' else 'fr' end
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'client') on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Addresses =====
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text,
  address text not null,
  neighbourhood text,
  landmark text,
  delivery_note text,
  latitude double precision,
  longitude double precision,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_id_idx on public.addresses (user_id, created_at desc);
grant select, insert, update, delete on public.addresses to authenticated;
grant all on public.addresses to service_role;
alter table public.addresses enable row level security;
create policy "Read own addresses or admin" on public.addresses for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Insert own addresses" on public.addresses for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Update own addresses" on public.addresses for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own addresses" on public.addresses for delete to authenticated
  using (user_id = (select auth.uid()));

-- ===== Menu =====
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name_fr text not null,
  name_ar text,
  name_en text,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_sort_idx on public.categories (sort_order);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name_fr text not null,
  name_ar text,
  name_en text,
  description_fr text,
  description_ar text,
  description_en text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  is_archived boolean not null default false,
  is_available boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_category_idx on public.items (category_id, sort_order);

create table public.item_variants (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  name_fr text not null,
  name_ar text,
  name_en text,
  price numeric(10,2) not null check (price >= 0),
  sort_order integer not null default 0,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);
create index item_variants_item_idx on public.item_variants (item_id, sort_order);

create table public.additive_groups (
  id uuid primary key default gen_random_uuid(),
  name_fr text not null,
  name_ar text,
  name_en text,
  min_select integer not null default 0 check (min_select >= 0),
  max_select integer not null default 1 check (max_select >= 1),
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  check (max_select >= min_select)
);

create table public.additives (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.additive_groups(id) on delete cascade,
  name_fr text not null,
  name_ar text,
  name_en text,
  price numeric(10,2) not null default 0 check (price >= 0),
  sort_order integer not null default 0,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);
create index additives_group_idx on public.additives (group_id, sort_order);

create table public.item_additive_groups (
  item_id uuid not null references public.items(id) on delete cascade,
  group_id uuid not null references public.additive_groups(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (item_id, group_id)
);
create index item_additive_groups_group_idx on public.item_additive_groups (group_id);

grant select on public.categories, public.items, public.item_variants, public.additive_groups, public.additives, public.item_additive_groups to anon, authenticated;
grant insert, update, delete on public.categories, public.items, public.item_variants, public.additive_groups, public.additives, public.item_additive_groups to authenticated;
grant all on public.categories, public.items, public.item_variants, public.additive_groups, public.additives, public.item_additive_groups to service_role;

alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_variants enable row level security;
alter table public.additive_groups enable row level security;
alter table public.additives enable row level security;
alter table public.item_additive_groups enable row level security;

-- categories
create policy "Public reads published categories" on public.categories for select to anon
  using (is_visible and not is_archived);
create policy "Users read published categories, admin all" on public.categories for select to authenticated
  using ((is_visible and not is_archived) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts categories" on public.categories for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates categories" on public.categories for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes categories" on public.categories for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- items (published = visible, not archived, in a readable category)
create policy "Public reads published items" on public.items for select to anon
  using (is_visible and not is_archived and category_id in (select id from public.categories));
create policy "Users read published items, admin all" on public.items for select to authenticated
  using ((is_visible and not is_archived and category_id in (select id from public.categories)) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts items" on public.items for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates items" on public.items for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes items" on public.items for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- variants
create policy "Public reads variants of published items" on public.item_variants for select to anon
  using (item_id in (select id from public.items));
create policy "Users read variants, admin all" on public.item_variants for select to authenticated
  using (item_id in (select id from public.items) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts variants" on public.item_variants for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates variants" on public.item_variants for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes variants" on public.item_variants for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- additive groups
create policy "Public reads additive groups" on public.additive_groups for select to anon
  using (not is_archived);
create policy "Users read additive groups, admin all" on public.additive_groups for select to authenticated
  using (not is_archived or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts additive groups" on public.additive_groups for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates additive groups" on public.additive_groups for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes additive groups" on public.additive_groups for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- additives
create policy "Public reads additives" on public.additives for select to anon
  using (group_id in (select id from public.additive_groups));
create policy "Users read additives, admin all" on public.additives for select to authenticated
  using (group_id in (select id from public.additive_groups) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts additives" on public.additives for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates additives" on public.additives for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes additives" on public.additives for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- item <-> group links
create policy "Public reads item groups" on public.item_additive_groups for select to anon
  using (item_id in (select id from public.items));
create policy "Users read item groups, admin all" on public.item_additive_groups for select to authenticated
  using (item_id in (select id from public.items) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts item groups" on public.item_additive_groups for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates item groups" on public.item_additive_groups for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes item groups" on public.item_additive_groups for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Favorites =====
create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index favorites_item_idx on public.favorites (item_id);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "Read own favorites" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "Add own favorites" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Remove own favorites" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

-- ===== Offers, promo codes, banners =====
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  title_fr text not null,
  title_ar text,
  title_en text,
  description_fr text,
  description_ar text,
  description_en text,
  scope public.offer_scope not null,
  kind public.discount_kind not null default 'percent',
  value numeric(10,2) not null default 0 check (value >= 0),
  item_id uuid references public.items(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  min_order numeric(10,2) not null default 0 check (min_order >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (scope <> 'item' or item_id is not null),
  check (scope <> 'category' or category_id is not null),
  check (kind <> 'percent' or value <= 100)
);
create index offers_item_idx on public.offers (item_id);
create index offers_category_idx on public.offers (category_id);

create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and length(code) between 3 and 32),
  kind public.discount_kind not null default 'percent',
  value numeric(10,2) not null default 0 check (value >= 0),
  free_delivery boolean not null default false,
  min_order numeric(10,2) not null default 0 check (min_order >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  used_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  title_fr text,
  title_ar text,
  title_en text,
  link text,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

grant select on public.offers, public.banners to anon, authenticated;
grant insert, update, delete on public.offers, public.banners to authenticated;
grant select, insert, update, delete on public.promo_codes to authenticated;
grant all on public.offers, public.banners, public.promo_codes to service_role;
alter table public.offers enable row level security;
alter table public.promo_codes enable row level security;
alter table public.banners enable row level security;

create policy "Public reads active offers" on public.offers for select to anon
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "Users read active offers, admin all" on public.offers for select to authenticated
  using ((is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts offers" on public.offers for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates offers" on public.offers for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes offers" on public.offers for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admin reads promo codes" on public.promo_codes for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts promo codes" on public.promo_codes for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates promo codes" on public.promo_codes for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes promo codes" on public.promo_codes for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public reads active banners" on public.banners for select to anon
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "Users read active banners, admin all" on public.banners for select to authenticated
  using ((is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts banners" on public.banners for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates banners" on public.banners for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes banners" on public.banners for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Drivers =====
create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  display_name text not null,
  phone text,
  is_active boolean not null default true,
  is_online boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.drivers to authenticated;
grant insert, update, delete on public.drivers to authenticated;
grant all on public.drivers to service_role;
alter table public.drivers enable row level security;
create policy "Driver reads self, admin all" on public.drivers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts drivers" on public.drivers for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates drivers" on public.drivers for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes drivers" on public.drivers for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Orders =====
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  status public.order_status not null default 'new',
  driver_id uuid references public.drivers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  address text not null,
  neighbourhood text,
  landmark text,
  delivery_note text,
  latitude double precision,
  longitude double precision,
  distance_km numeric(10,2),
  subtotal numeric(10,2) not null,
  item_discount numeric(10,2) not null default 0,
  offer_discount numeric(10,2) not null default 0,
  promo_discount numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  promo_code_id uuid references public.promo_codes(id) on delete set null,
  promo_code text,
  pay_with numeric(10,2),
  change_due numeric(10,2),
  cash_collected numeric(10,2),
  cancel_reason text,
  failure_reason text,
  idempotency_key uuid not null,
  language text not null default 'fr',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delivered_at timestamptz,
  unique (user_id, idempotency_key)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_driver_idx on public.orders (driver_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_promo_idx on public.orders (promo_code_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  variant_id uuid references public.item_variants(id) on delete set null,
  name_fr text not null,
  name_ar text,
  name_en text,
  variant_name text,
  unit_price numeric(10,2) not null,
  unit_discount numeric(10,2) not null default 0,
  additives_unit_total numeric(10,2) not null default 0,
  quantity integer not null check (quantity between 1 and 50),
  line_total numeric(10,2) not null,
  note text,
  sort_order integer not null default 0
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_item_idx on public.order_items (item_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_item_additives (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  additive_id uuid references public.additives(id) on delete set null,
  group_name text not null,
  name_fr text not null,
  name_ar text,
  name_en text,
  price numeric(10,2) not null default 0
);
create index order_item_additives_item_idx on public.order_item_additives (order_item_id);
create index order_item_additives_additive_idx on public.order_item_additives (additive_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid,
  note text,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

-- Orders are read-only through the API; all writes go through functions
grant select on public.orders, public.order_items, public.order_item_additives, public.order_status_history to authenticated;
grant all on public.orders, public.order_items, public.order_item_additives, public.order_status_history to service_role;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_additives enable row level security;
alter table public.order_status_history enable row level security;

create policy "Client own, driver assigned, admin all" on public.orders for select to authenticated
  using (
    user_id = (select auth.uid())
    or driver_id in (select d.id from public.drivers d where d.user_id = (select auth.uid()))
    or (select public.has_role((select auth.uid()), 'admin'))
  );
create policy "Order lines follow order access" on public.order_items for select to authenticated
  using (order_id in (select id from public.orders));
create policy "Line additives follow order access" on public.order_item_additives for select to authenticated
  using (order_item_id in (select id from public.order_items));
create policy "History follows order access" on public.order_status_history for select to authenticated
  using (order_id in (select id from public.orders));

-- ===== Cash handovers =====
create table public.cash_handovers (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  note text,
  recorded_by uuid,
  created_at timestamptz not null default now()
);
create index cash_handovers_driver_idx on public.cash_handovers (driver_id, created_at desc);
grant select, insert, update, delete on public.cash_handovers to authenticated;
grant all on public.cash_handovers to service_role;
alter table public.cash_handovers enable row level security;
create policy "Driver reads own handovers, admin all" on public.cash_handovers for select to authenticated
  using (driver_id in (select d.id from public.drivers d where d.user_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts handovers" on public.cash_handovers for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates handovers" on public.cash_handovers for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes handovers" on public.cash_handovers for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Settings (single row) =====
create table public.settings (
  id integer primary key default 1 check (id = 1),
  restaurant_name text not null default 'Dar Idtnaine - Café & Restaurant',
  phone text,
  logo_url text,
  opening_hours jsonb not null default '{}'::jsonb,
  accepting_orders boolean not null default false,
  delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  free_delivery_threshold numeric(10,2) check (free_delivery_threshold is null or free_delivery_threshold >= 0),
  min_order numeric(10,2) not null default 0 check (min_order >= 0),
  max_distance_km numeric(10,2) check (max_distance_km is null or max_distance_km > 0),
  restaurant_latitude double precision not null default 30.3830625,
  restaurant_longitude double precision not null default -9.5674375,
  updated_at timestamptz not null default now()
);
grant select on public.settings to anon, authenticated;
grant update on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "Public reads settings" on public.settings for select to anon using (true);
create policy "Users read settings" on public.settings for select to authenticated using (true);
create policy "Admin updates settings" on public.settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.settings (id) values (1);

-- has_role lockdown (all policies calling it are TO authenticated)
do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
