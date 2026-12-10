-- Separate private schema. Run once as the provisioner. Grant this schema only to
-- the dedicated stock runtime role as documented; never expose through Data API.
begin;
create schema if not exists stock_forest;
revoke all on schema stock_forest from public;
create table if not exists stock_forest.settings(
  singleton boolean primary key default true check(singleton),
  login_open boolean not null default false,
  sales_open boolean not null default false,
  test_mode boolean not null default true
);
insert into stock_forest.settings default values on conflict do nothing;
create table if not exists stock_forest.members(
  sub text primary key, email text not null unique, created_at timestamptz not null default now()
);
create table if not exists stock_forest.sessions(
  hash text primary key, sub text not null references stock_forest.members(sub) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists stock_sessions_expiry on stock_forest.sessions(expires_at);
create table if not exists stock_forest.orders(
  id text primary key, email text not null,
  plan text not null check(plan in ('monthly','annual')),
  amount integer not null check ((plan='monthly' and amount=1000) or (plan='annual' and amount=3650)),
  status text not null check(status in ('paid','refunded','held')),
  paid_at timestamptz not null, checked_at timestamptz not null default now()
);
create index if not exists stock_orders_email on stock_forest.orders(email);
create table if not exists stock_forest.grants(
  id uuid primary key default gen_random_uuid(), email text not null,
  plan text not null check(plan in ('monthly','annual')),
  starts_at timestamptz not null, expires_at timestamptz not null check(expires_at>starts_at),
  source text not null check(source in ('manual','littly')),
  order_id text unique references stock_forest.orders(id),
  revoked_at timestamptz, created_at timestamptz not null default now(),
  check((source='littly')=(order_id is not null))
);
create index if not exists stock_grants_email on stock_forest.grants(email,expires_at) where revoked_at is null;
create table if not exists stock_forest.requests(
  id uuid primary key default gen_random_uuid(), email text not null,
  order_id text unique references stock_forest.orders(id),
  symbol text not null, animal text not null, reason text not null,
  status text not null default 'received' check(status in ('received','reviewing','planned','done','hold')),
  note text not null default '', created_at timestamptz not null default now()
);
create table if not exists stock_forest.notices(
  id uuid primary key default gen_random_uuid(),title text not null,body text not null,created_at timestamptz not null default now()
);
create table if not exists stock_forest.audit(
  id bigint generated always as identity primary key,
  actor text not null,action text not null, target text not null default '', created_at timestamptz not null default now()
);
alter table stock_forest.settings enable row level security;
alter table stock_forest.members enable row level security;
alter table stock_forest.sessions enable row level security;
alter table stock_forest.orders enable row level security;
alter table stock_forest.grants enable row level security;
alter table stock_forest.requests enable row level security;
alter table stock_forest.notices enable row level security;
alter table stock_forest.audit enable row level security;
commit;
