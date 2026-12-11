begin;
create table if not exists stock_forest.page_views(
  event_id uuid primary key,
  visitor text not null check (length(visitor)=43),
  world text not null check (world in ('safari','santa')),
  device text not null check (device in ('desktop','mobile','unknown')),
  referrer_host text not null default '' check (length(referrer_host)<=160),
  occurred_at timestamptz not null default now()
);
create index if not exists stock_forest_page_views_time on stock_forest.page_views(occurred_at desc);
create index if not exists stock_forest_page_views_visitor_time on stock_forest.page_views(visitor,occurred_at desc);
alter table stock_forest.page_views enable row level security;
revoke all on stock_forest.page_views from public, anon, authenticated;
grant select,insert,delete on stock_forest.page_views to stock_forest_app;
drop policy if exists stock_forest_private_page_views on stock_forest.page_views;
create policy stock_forest_private_page_views on stock_forest.page_views to stock_forest_app using (true) with check (true);
commit;
