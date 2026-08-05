-- LOCAL VERIFICATION SEED — two tenants, used to prove RLS isolation.
-- Not for Supabase. Real demo data is created by scripts/seed.mjs.
set session app.current_user_id = '';
set role postgres;

-- Tenant A: Onterris
insert into auth.users(id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'maria@onterris.test'),   -- ehs_manager
  ('aaaaaaaa-0000-0000-0000-000000000002', 'sam@onterris.test');     -- worker
-- Tenant B: Acme
insert into auth.users(id, email) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'bob@acme.test');         -- ehs_manager

insert into organizations(id, name, industry) values
  ('a0000000-0000-0000-0000-0000000000aa', 'Onterris Manufacturing', 'Manufacturing'),
  ('b0000000-0000-0000-0000-0000000000bb', 'Acme Logistics', 'Logistics');

insert into sites(id, org_id, name, code) values
  ('a5170000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000aa', 'Onterris Plant 1', 'ONT-P1'),
  ('b5170000-0000-0000-0000-0000000000b1', 'b0000000-0000-0000-0000-0000000000bb', 'Acme DC East', 'ACM-DC1');

insert into profiles(id, org_id, full_name, title, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000000aa', 'Maria Chen', 'EHS Manager', 'ehs_manager'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-0000000000aa', 'Sam Ortiz', 'Line Operator', 'worker'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-0000000000bb', 'Bob Reyes', 'EHS Manager', 'ehs_manager');

insert into incidents(id, org_id, site_id, type, severity, status, title, occurred_at, reported_by) values
  ('a1c10000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000aa', 'a5170000-0000-0000-0000-0000000000a1',
     'injury', 'high', 'investigating', 'Hand laceration at press #3', now() - interval '3 days',
     'aaaaaaaa-0000-0000-0000-000000000002'),
  ('b1c10000-0000-0000-0000-0000000000b1', 'b0000000-0000-0000-0000-0000000000bb', 'b5170000-0000-0000-0000-0000000000b1',
     'near_miss', 'medium', 'reported', 'Forklift near-miss in aisle 4', now() - interval '1 day',
     'bbbbbbbb-0000-0000-0000-000000000001');

insert into corrective_actions(id, org_id, incident_id, title, assigned_to, priority, status, due_date) values
  ('ac710000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000aa', 'a1c10000-0000-0000-0000-0000000000a1',
     'Install fixed guard on press #3', 'aaaaaaaa-0000-0000-0000-000000000001', 'high', 'open', current_date - 2); -- overdue
