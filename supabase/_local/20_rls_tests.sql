-- LOCAL VERIFICATION — asserts RLS behaves. Any failed assertion aborts.
\set ON_ERROR_STOP on

-- Helper to impersonate a user for the duration of a transaction.
-- Usage pattern: set the GUC, then `set role authenticated`.

-- 1) Tenant isolation: Maria (Onterris) sees exactly 1 incident, hers.
begin;
  set local role authenticated;
  set local app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
  do $$
  declare n int; ref text;
  begin
    select count(*), max(reference) into n, ref from incidents;
    if n <> 1 then raise exception 'FAIL isolation: Maria sees % incidents, expected 1', n; end if;
    raise notice 'PASS isolation: Maria sees 1 incident (%)', ref;
  end $$;
rollback;

-- 2) Cross-tenant leak check: Bob (Acme) cannot see Onterris' incident.
begin;
  set local role authenticated;
  set local app.current_user_id = 'bbbbbbbb-0000-0000-0000-000000000001';
  do $$
  declare n int;
  begin
    select count(*) into n from incidents where org_id = 'a0000000-0000-0000-0000-0000000000aa';
    if n <> 0 then raise exception 'FAIL leak: Bob sees % Onterris incidents', n; end if;
    raise notice 'PASS isolation: Bob sees 0 Onterris incidents';
  end $$;
rollback;

-- 3) Role gate: worker Sam may INSERT an incident (reporting)...
begin;
  set local role authenticated;
  set local app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000002';
  insert into incidents(org_id, type, severity, title, occurred_at, reported_by)
    values ('a0000000-0000-0000-0000-0000000000aa', 'near_miss', 'low', 'Spill near dock', now(),
            'aaaaaaaa-0000-0000-0000-000000000002');
  do $$ begin raise notice 'PASS role: worker can report an incident'; end $$;
rollback;

-- 4) ...but worker Sam may NOT UPDATE an incident (no write role).
begin;
  set local role authenticated;
  set local app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000002';
  do $$
  declare n int;
  begin
    update incidents set severity = 'critical'
      where id = 'a1c10000-0000-0000-0000-0000000000a1';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL role: worker updated % incident rows, expected 0', n; end if;
    raise notice 'PASS role: worker cannot edit incidents (0 rows updated)';
  end $$;
rollback;

-- 5) Audit trail captured the seed inserts for Onterris' incident.
begin;
  set local role authenticated;
  set local app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
  do $$
  declare n int;
  begin
    select count(*) into n from audit_log
      where table_name = 'incidents' and record_id = 'a1c10000-0000-0000-0000-0000000000a1';
    if n < 1 then raise exception 'FAIL audit: no audit rows for seeded incident'; end if;
    raise notice 'PASS audit: % audit row(s) recorded for the incident', n;
  end $$;
rollback;

-- 6) Overdue flag surfaces in the convenience view for the EHS manager.
begin;
  set local role authenticated;
  set local app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
  do $$
  declare n int;
  begin
    select count(*) into n from v_corrective_actions where is_overdue;
    if n <> 1 then raise exception 'FAIL overdue: expected 1 overdue action, got %', n; end if;
    raise notice 'PASS overdue: v_corrective_actions flags 1 overdue action';
  end $$;
rollback;

\echo 'ALL RLS TESTS PASSED'
