-- =============================================================================
-- LOCAL VERIFICATION SHIM — do NOT run this on Supabase.
-- =============================================================================
-- Supabase provides the `auth` schema, `auth.uid()`, and the
-- anon/authenticated/service_role roles. A bare Postgres does not. This file
-- creates just-enough stand-ins so the real migration and seed run unchanged
-- against a local cluster, letting us prove the schema and — crucially — the
-- RLS policies behave.
--
-- auth.uid() here reads the GUC `app.current_user_id`, so a test can
-- impersonate a user with:  set app.current_user_id = '<uuid>'; set role authenticated;
-- =============================================================================

create schema if not exists auth;

create table if not exists auth.users (
  id    uuid primary key default gen_random_uuid(),
  email text unique
);

create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('app.current_user_id', true), '')::uuid;
$$;

-- Supabase's application roles.
do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;

grant usage on schema public to authenticated, anon;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
