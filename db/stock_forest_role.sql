-- Provision stock_forest_app as LOGIN NOINHERIT with a unique secret before this script.
-- Use a stock-only role, not the project owner or a shared PlayHanja key.
begin;
grant usage on schema stock_forest to stock_forest_app;
grant select on all tables in schema stock_forest to stock_forest_app;
grant insert,update on stock_forest.members, stock_forest.grants, stock_forest.orders, stock_forest.requests to stock_forest_app;
grant insert,delete on stock_forest.sessions, stock_forest.notices to stock_forest_app;
grant update on stock_forest.settings to stock_forest_app;
grant insert on stock_forest.audit to stock_forest_app;
grant usage on sequence stock_forest.audit_id_seq to stock_forest_app;
create policy stock_settings_access on stock_forest.settings to stock_forest_app using (true) with check (true);
create policy stock_members_access on stock_forest.members to stock_forest_app using (true) with check (true);
create policy stock_sessions_access on stock_forest.sessions to stock_forest_app using (true) with check (true);
create policy stock_orders_access on stock_forest.orders to stock_forest_app using (true) with check (true);
create policy stock_grants_access on stock_forest.grants to stock_forest_app using (true) with check (true);
create policy stock_requests_access on stock_forest.requests to stock_forest_app using (true) with check (true);
create policy stock_notices_access on stock_forest.notices to stock_forest_app using (true) with check (true);
create policy stock_audit_access on stock_forest.audit to stock_forest_app using (true) with check (true);
alter role stock_forest_app set statement_timeout='5s';
commit;
