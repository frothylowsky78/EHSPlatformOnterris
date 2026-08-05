# Handoff Guide

For the EHS director and the dev team taking this prototype forward. It covers
what exists, how it was verified, how to run it, and where to go next.

## What's in this repo

```
docs/
  ARCHITECTURE.md      The blueprint: vision, data model, security, roadmap
  AI_SAFETY.md         How the Compliance Advisor stays grounded (no invented citations)
  HANDOFF.md           This file
supabase/
  migrations/0001_core_schema.sql   The database: tables, enums, RLS, triggers, audit
  seed.sql                          Global reference data (verified OSHA/EPA citations)
  _local/                           Local-only: verification shim, test seed, RLS tests
web/                                Next.js + Supabase prototype (EHS-manager app)
  src/app/                          Pages: dashboard, incidents, actions, advisor, login
  src/lib/                          Supabase clients, domain types, formatting
  scripts/seed.mjs                  Seeds a clickable demo (creates login users + data)
```

## Verification status (what's proven vs. what you should test)

| Area | How it was verified | Result |
|---|---|---|
| DB schema | Applied to a real Postgres 16 | Applies cleanly |
| **Multi-tenant RLS** | 6 automated assertions (`supabase/_local/20_rls_tests.sql`) | **All pass** |
| Role gates | Worker can report but not edit incidents | Pass |
| Audit trail | Inserts recorded automatically | Pass |
| Overdue view | `v_corrective_actions.is_overdue` | Pass |
| Web app | `npm run typecheck` + `npm run build` | Clean |
| End-to-end UI | Requires a live Supabase project | **Not yet run — do this first (below)** |

The data layer and the app's type-safety/build are proven. Full click-through
E2E needs the app pointed at a Supabase project, which is the first thing to do
on takeover.

### Re-running the RLS tests yourself

Against any Postgres (no Supabase needed):

```bash
createdb ehs
psql -d ehs -f supabase/_local/00_shim.sql            # local stand-ins for Supabase's auth
psql -d ehs -f supabase/migrations/0001_core_schema.sql
psql -d ehs -f supabase/_local/10_seed_test.sql
psql -d ehs -f supabase/_local/20_rls_tests.sql       # prints PASS/FAIL, aborts on failure
```

> The `supabase/_local/` files exist only to verify the schema on a bare
> Postgres. **Never run them against Supabase** — it already provides `auth`.

## Running the app against Supabase

1. **Create a Supabase project** (supabase.com) — or run locally with the
   Supabase CLI (`supabase start`).
2. **Apply the schema.** In the project's SQL editor, run
   `supabase/migrations/0001_core_schema.sql`, then `supabase/seed.sql`.
   (With the CLI, `supabase db reset` runs both automatically.)
3. **Configure the web app:**
   ```bash
   cd web
   cp .env.example .env.local     # fill in the three keys from Project Settings → API
   npm install
   ```
4. **Seed a clickable demo:**
   ```bash
   npm run seed                   # creates demo users + tenant data, prints logins
   ```
5. **Run it:**
   ```bash
   npm run dev                    # http://localhost:3000
   ```
   Sign in with a demo login printed by the seed (e.g. `maria@onterris.demo` /
   `Demo1234!`, the EHS-manager account).

## Deploying

- **Web:** import `web/` into Vercel; set the same three env vars. `npm run build`
  is already green.
- **Data:** the Supabase project is the backend — no separate server to run.

## Try this in the demo (the EHS-manager loop)

1. **Dashboard** — open incidents, high/critical count, overdue actions, OSHA
   recordables.
2. **Incidents → Report incident** — file one; note the generated `INC-…` ref.
3. **Open an incident** — record a root cause, add a corrective action with an
   owner and due date, advance its status.
4. **Corrective Actions** — overdue items surface at the top.
5. **Compliance Advisor** — search "lockout tagout"; note it returns *verified*
   citations with source links and never invents one (see `AI_SAFETY.md`).

## Dependency note

The app runs on Next.js 15.5.x, which resolves the serious runtime advisories
(RCE, dev-server exposure). Two build-time transitive advisories remain inside
Next's bundled `postcss`/`sharp`; they clear by upgrading to Next 16, a breaking
major worth scheduling deliberately rather than rushing. Re-check with
`npm audit` in `web/`.

## Recommended first steps on takeover

1. Stand up a Supabase project and run the E2E click-through above.
2. Phase 2 quick wins (see ARCHITECTURE.md §7): file attachments on incidents,
   overdue-action notifications, and the OSHA 300 log from `osha_recordable`.
3. Switch `web/src/lib/types.ts` to generated types
   (`supabase gen types typescript`).
4. Build out org/site/user admin UI (currently seeded via script).
