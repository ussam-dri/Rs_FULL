create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant all on public.push_subscriptions to service_role;
comment on table public.push_subscriptions is 'Browser notification subscriptions. Written and read only by server code; no client policies on purpose.';

create table public.notification_broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  url text not null default '/',
  sent_by uuid references public.profiles(id) on delete set null,
  recipients integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index notification_broadcasts_created_idx on public.notification_broadcasts (created_at desc);
create index notification_broadcasts_sent_by_idx on public.notification_broadcasts (sent_by);
alter table public.notification_broadcasts enable row level security;
revoke all on public.notification_broadcasts from anon, authenticated;
grant select on public.notification_broadcasts to authenticated;
grant all on public.notification_broadcasts to service_role;
create policy "Admin reads broadcasts" on public.notification_broadcasts for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));