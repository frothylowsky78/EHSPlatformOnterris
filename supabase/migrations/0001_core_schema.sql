-- =============================================================================
-- Onterris EHS Platform — Core schema (v1)
-- =============================================================================
-- This migration defines the system of record for the EHS-manager workflow:
--   organization → sites → people (roles)
--   incident → investigation (root cause) → corrective actions (CAPA)
--   an append-only audit trail over every business table
--
-- Design principles (see docs/ARCHITECTURE.md):
--   * Multi-tenant isolation is enforced in the database via Row Level Security
--     (RLS), not in the application. A bug in the app cannot leak another
--     tenant's data.
--   * Every business table carries org_id so RLS is a single, uniform rule.
--   * The audit log is append-only: no UPDATE/DELETE policy exists for it, and
--     it is written by a SECURITY DEFINER trigger, not the application.
--
-- Written for Supabase (Postgres 15+). It assumes the Supabase-provided
-- `auth` schema, `auth.uid()`, and the `anon`/`authenticated`/`service_role`
-- roles already exist. For local verification without Supabase, run
-- supabase/_local/00_shim.sql first (it creates minimal stand-ins).
-- =============================================================================

create extension if not exists "pgcrypto";  -- gen_random_uuid()

-- -----------------------------------------------------------------------------
-- Helper schema for RLS predicates
-- -----------------------------------------------------------------------------
create schema if not exists app;

-- -----------------------------------------------------------------------------
-- Enumerated types (the vocabulary an EHS manager actually uses)
-- -----------------------------------------------------------------------------
create type ehs_role as enum (
  'admin',         -- org owner: manage users, sites, everything
  'ehs_manager',   -- primary persona: owns incidents, investigations, CAPA
  'supervisor',    -- can investigate and own corrective actions
  'worker',        -- can report incidents/near-misses
  'auditor',       -- read-only across the org (external or internal audit)
  'viewer'         -- read-only, limited (e.g. leadership dashboard)
);

create type incident_type as enum (
  'injury', 'illness', 'near_miss', 'property_damage',
  'environmental_spill', 'fire', 'vehicle', 'security', 'other'
);

-- Severity doubles as the Red/Yellow/Green risk signal in the UI.
create type incident_severity as enum ('low', 'medium', 'high', 'critical');

create type incident_status as enum (
  'reported',        -- captured, not yet triaged
  'investigating',   -- root-cause analysis underway
  'action_pending',  -- corrective actions open
  'closed'           -- verified complete
);

create type action_status as enum (
  'open', 'in_progress', 'completed', 'verified', 'cancelled'
);

create type action_priority as enum ('low', 'medium', 'high');

create type root_cause_method as enum ('5_whys', 'fishbone', 'fault_tree', 'other');

-- =============================================================================
-- Tables
-- =============================================================================

-- Tenant --------------------------------------------------------------------
create table organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  industry    text,
  created_at  timestamptz not null default now()
);

-- Physical locations within a tenant ----------------------------------------
create table sites (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations(id) on delete cascade,
  name        text not null,
  code        text,
  address     text,
  created_at  timestamptz not null default now()
);
create index sites_org_id_idx on sites(org_id);

-- People. id mirrors auth.users(id) so RLS can key off auth.uid(). ----------
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  org_id      uuid references organizations(id) on delete set null,
  full_name   text,
  title       text,
  role        ehs_role not null default 'worker',
  created_at  timestamptz not null default now()
);
create index profiles_org_id_idx on profiles(org_id);

-- Incidents: the heart of the system of record ------------------------------
create table incidents (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references organizations(id) on delete cascade,
  site_id          uuid references sites(id) on delete set null,
  reference        text unique,                    -- human ref, e.g. INC-2026-0001
  type             incident_type not null,
  severity         incident_severity not null default 'low',
  status           incident_status not null default 'reported',
  title            text not null,
  description      text,
  location_detail  text,
  occurred_at      timestamptz not null,
  reported_at      timestamptz not null default now(),
  reported_by      uuid references profiles(id) on delete set null,
  people_involved  text,
  immediate_action text,                           -- what was done on the spot
  osha_recordable  boolean not null default false, -- 29 CFR 1904 recordability flag
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index incidents_org_id_idx on incidents(org_id);
create index incidents_status_idx on incidents(org_id, status);
create index incidents_occurred_at_idx on incidents(org_id, occurred_at desc);

-- Root-cause investigation, one per incident --------------------------------
create table incident_investigations (
  id                    uuid primary key default gen_random_uuid(),
  incident_id           uuid not null unique references incidents(id) on delete cascade,
  org_id                uuid not null references organizations(id) on delete cascade,
  investigator_id       uuid references profiles(id) on delete set null,
  method                root_cause_method not null default '5_whys',
  root_cause            text,
  contributing_factors  text,
  findings              text,
  completed_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index investigations_org_id_idx on incident_investigations(org_id);

-- Corrective / preventive actions (CAPA) ------------------------------------
create table corrective_actions (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references organizations(id) on delete cascade,
  incident_id        uuid references incidents(id) on delete cascade,
  title              text not null,
  description        text,
  assigned_to        uuid references profiles(id) on delete set null,
  priority           action_priority not null default 'medium',
  status             action_status not null default 'open',
  due_date           date,
  completed_at       timestamptz,
  verification_note  text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index actions_org_id_idx on corrective_actions(org_id);
create index actions_status_idx on corrective_actions(org_id, status);
create index actions_due_date_idx on corrective_actions(org_id, due_date);

-- Regulatory reference data for the AI advisor (global, not tenant-scoped).
-- source_url + source_verified back the "citations must be real" rule in
-- docs/AI_SAFETY.md — the advisor may only cite rows marked verified.
create table regulatory_citations (
  id               uuid primary key default gen_random_uuid(),
  code             text not null,          -- e.g. '29 CFR 1910.147'
  agency           text not null,          -- OSHA, EPA, ...
  title            text not null,
  summary          text,
  source_url       text,
  source_verified  boolean not null default false,
  created_at       timestamptz not null default now()
);
create index citations_code_idx on regulatory_citations(code);

-- Append-only audit trail ----------------------------------------------------
create table audit_log (
  id          bigint generated always as identity primary key,
  org_id      uuid,
  table_name  text not null,
  record_id   text,
  action      text not null,              -- INSERT | UPDATE | DELETE
  actor_id    uuid,
  changed_at  timestamptz not null default now(),
  old_data    jsonb,
  new_data    jsonb
);
create index audit_log_org_idx on audit_log(org_id, changed_at desc);
create index audit_log_record_idx on audit_log(table_name, record_id);

-- =============================================================================
-- RLS helper functions (SECURITY DEFINER so they bypass RLS on profiles and
-- cannot cause recursive policy evaluation).
-- =============================================================================
create or replace function app.current_org_id()
returns uuid language sql stable security definer set search_path = public, pg_temp as $$
  select org_id from public.profiles where id = auth.uid();
$$;

create or replace function app.current_ehs_role()
returns ehs_role language sql stable security definer set search_path = public, pg_temp as $$
  select role from public.profiles where id = auth.uid();
$$;

-- True if the current user holds any of the given roles.
create or replace function app.has_role(variadic roles ehs_role[])
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select app.current_ehs_role() = any(roles);
$$;

-- =============================================================================
-- Shared triggers
-- =============================================================================

-- Keep updated_at honest.
create or replace function app.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Assign a human-friendly incident reference on insert (INC-YYYY-####).
create sequence if not exists incident_reference_seq;
-- SECURITY DEFINER: the sequence is not granted to application roles, so the
-- trigger must run with owner privileges to advance it on the user's behalf.
create or replace function app.set_incident_reference()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.reference is null then
    new.reference := 'INC-' || to_char(now(), 'YYYY') || '-' ||
                     lpad(nextval('incident_reference_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

-- Append-only audit writer. SECURITY DEFINER so it can write audit_log even
-- though no INSERT policy is granted to application roles.
create or replace function app.log_audit()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_record text := coalesce(v_new->>'id', v_old->>'id');
  v_org uuid := coalesce(
    (v_new->>'org_id')::uuid,
    (v_old->>'org_id')::uuid,
    -- organizations has no org_id column; its own id is the tenant.
    case when tg_table_name = 'organizations' then v_record::uuid end
  );
begin
  insert into audit_log(org_id, table_name, record_id, action, actor_id, old_data, new_data)
  values (v_org, tg_table_name, v_record, tg_op, auth.uid(), v_old, v_new);
  return null;  -- AFTER trigger; return value ignored
end;
$$;

-- Attach triggers ------------------------------------------------------------
create trigger trg_incidents_updated       before update on incidents               for each row execute function app.touch_updated_at();
create trigger trg_investigations_updated   before update on incident_investigations for each row execute function app.touch_updated_at();
create trigger trg_actions_updated          before update on corrective_actions      for each row execute function app.touch_updated_at();
create trigger trg_incident_reference       before insert on incidents               for each row execute function app.set_incident_reference();

create trigger trg_audit_organizations  after insert or update or delete on organizations         for each row execute function app.log_audit();
create trigger trg_audit_sites          after insert or update or delete on sites                 for each row execute function app.log_audit();
create trigger trg_audit_profiles       after insert or update or delete on profiles              for each row execute function app.log_audit();
create trigger trg_audit_incidents      after insert or update or delete on incidents             for each row execute function app.log_audit();
create trigger trg_audit_investigations after insert or update or delete on incident_investigations for each row execute function app.log_audit();
create trigger trg_audit_actions        after insert or update or delete on corrective_actions    for each row execute function app.log_audit();

-- =============================================================================
-- Convenience view: corrective actions with a live is_overdue flag.
-- Computed at read time so it can never go stale.
-- =============================================================================
create view v_corrective_actions as
  select
    ca.*,
    (ca.due_date is not null
      and ca.due_date < current_date
      and ca.status not in ('completed', 'verified', 'cancelled')) as is_overdue
  from corrective_actions ca;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table organizations          enable row level security;
alter table sites                   enable row level security;
alter table profiles                enable row level security;
alter table incidents               enable row level security;
alter table incident_investigations enable row level security;
alter table corrective_actions      enable row level security;
alter table regulatory_citations    enable row level security;
alter table audit_log               enable row level security;

-- Application roles need base privileges; RLS then narrows the rows.
grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;
grant select, insert, update, delete on
  organizations, sites, profiles, incidents,
  incident_investigations, corrective_actions
  to authenticated;
grant select on regulatory_citations, audit_log, v_corrective_actions to authenticated;

-- organizations: members read; only admins mutate ---------------------------
create policy org_select on organizations for select to authenticated
  using (id = app.current_org_id());
create policy org_update on organizations for update to authenticated
  using (id = app.current_org_id() and app.has_role('admin'));

-- sites: members read; admins/EHS managers mutate ---------------------------
create policy sites_select on sites for select to authenticated
  using (org_id = app.current_org_id());
create policy sites_write on sites for all to authenticated
  using (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager'))
  with check (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager'));

-- profiles: see self and org peers; edit self, admins edit anyone -----------
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or org_id = app.current_org_id());
create policy profiles_insert on profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on profiles for update to authenticated
  using (id = auth.uid() or (org_id = app.current_org_id() and app.has_role('admin')))
  with check (id = auth.uid() or (org_id = app.current_org_id() and app.has_role('admin')));

-- incidents: any org member may report; EHS/supervisor/admin may edit -------
create policy incidents_select on incidents for select to authenticated
  using (org_id = app.current_org_id());
create policy incidents_insert on incidents for insert to authenticated
  with check (org_id = app.current_org_id());
create policy incidents_update on incidents for update to authenticated
  using (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager', 'supervisor'))
  with check (org_id = app.current_org_id());
create policy incidents_delete on incidents for delete to authenticated
  using (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager'));

-- investigations: read by org; write by EHS/supervisor/admin ----------------
create policy investigations_select on incident_investigations for select to authenticated
  using (org_id = app.current_org_id());
create policy investigations_write on incident_investigations for all to authenticated
  using (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager', 'supervisor'))
  with check (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager', 'supervisor'));

-- corrective actions: read by org; write by EHS/supervisor/admin ------------
create policy actions_select on corrective_actions for select to authenticated
  using (org_id = app.current_org_id());
create policy actions_write on corrective_actions for all to authenticated
  using (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager', 'supervisor'))
  with check (org_id = app.current_org_id() and app.has_role('admin', 'ehs_manager', 'supervisor'));

-- regulatory citations: readable by any authenticated user ------------------
create policy citations_select on regulatory_citations for select to authenticated
  using (true);

-- audit_log: read within your org only; NO write/update/delete policy exists,
-- so the table is append-only from the application's perspective. Rows are
-- written solely by the SECURITY DEFINER trigger above.
create policy audit_select on audit_log for select to authenticated
  using (org_id = app.current_org_id());
