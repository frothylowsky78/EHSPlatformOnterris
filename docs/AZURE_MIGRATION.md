# POC → Azure Migration Path

**Plan of record:** build the proof-of-concept on Supabase + Vercel for speed,
then port the production build to **Azure** with **GitHub Actions** CI/CD.

This is a real, low-risk path because the foundation is Postgres, which runs
identically on Azure. This doc maps each component to its Azure equivalent and —
more importantly — names the two seams to keep contained during the POC so the
port is a swap, not a rewrite.

## Component mapping

| Concern | POC (Supabase/Vercel) | Azure production | Effort |
|---|---|---|---|
| Relational data | Supabase Postgres | **Azure Database for PostgreSQL — Flexible Server** | **1:1** — same `0001_core_schema.sql` |
| Row Level Security | Postgres RLS | Postgres RLS (identical) | **1:1** |
| Tenant/role predicate | `auth.uid()` (Supabase) | function reading the JWT `sub` claim | **small** — one helper (below) |
| Authentication | Supabase Auth (GoTrue) | **Microsoft Entra ID** | **the main port** |
| Data access API | PostgREST + `@supabase/supabase-js` | **Node** (Next route handlers/server actions over the `pg` driver) | **mostly reuse** |
| File storage | Supabase Storage | **Azure Blob Storage** | small (Phase 2 feature) |
| Web hosting | Vercel | **Azure App Service or Container Apps** (Node/Next) | Next.js runs on Azure |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml`) | **same GitHub Actions**, add deploy job | reuse |

> **Stack decision: Node end to end.** The production API layer is Node/
> TypeScript — same language as the POC. This is the important consequence: the
> data-access layer written for the POC **carries over** rather than being
> rewritten in another language. The port swaps the Supabase client for the
> `pg` driver (or a thin repository over it) behind the same TypeScript
> functions, and swaps the auth provider — it does not re-implement the data
> layer.

## What ports with zero change

- **The entire schema, RLS policies, triggers, and audit trail.** Point
  `psql`/migrations at Azure Flexible Server and apply
  `supabase/migrations/0001_core_schema.sql`. The RLS test suite
  (`supabase/_local/`) runs against Azure Postgres too — it's plain Postgres.
- **All UI and domain logic** — pages, formatting, the incident/CAPA workflow,
  the dashboard.
- **The grounded-advisor design** — it's a SQL query over a citations table.

## Seam 1 — `auth.uid()` in RLS (small)

The RLS policies call `app.current_org_id()` / `app.has_role()`, which call
`auth.uid()`. On Supabase that returns the JWT `sub`. On Azure, the app passes
the authenticated user's id to Postgres per request and `auth.uid()` reads it:

```sql
-- Azure replacement (set 'app.user_id' from your API on each connection/txn):
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid;
$$;
```

The app sets it once per request: `set_config('app.user_id', <user id>, true)`.
Everything above `auth.uid()` — every policy and helper — is unchanged. This is
exactly the pattern `supabase/_local/00_shim.sql` already uses to test RLS
without Supabase, so the mechanism is proven.

## Seam 2 — auth + data access (the real work)

These are deliberately isolated in the POC; keep them that way:

- **Auth** lives in `web/src/lib/supabase/` (`server.ts`, `client.ts`,
  `middleware.ts`) plus the sign-in/out server actions. Swapping to Entra ID
  (via `@azure/msal-node` or NextAuth's Entra provider) touches these files and
  the login route — not the pages.
- **Data access** goes through the Supabase client inside Server Components and
  server actions. To keep the port contained, **do not** sprinkle
  `supabase.from(...)` across new components as the app grows — route reads/
  writes through a thin data-access module so there's a single place to swap the
  Supabase client for the `pg` driver on Azure. Because both sides are Node/
  TypeScript, that module's function signatures stay the same; only their
  implementation changes.

## Rule for the POC to stay portable

1. Keep business logic in Postgres (RLS, triggers, constraints) — it moves with
   the database, not the vendor.
2. Keep auth and data-access calls **contained** in `lib/` and server actions,
   never inline in UI components.
3. Treat `auth.uid()` as the single identity seam.

Follow those three and the Azure port is: stand up Flexible Server, apply the
same migration, swap the `auth.uid()` source, replace the auth provider, and
point the data-access module at the new API. The schema, RLS, audit trail, and
UI come across untouched.

## GitHub Actions

`.github/workflows/ci.yml` already runs on GitHub Actions (schema+RLS against a
Postgres service container, plus web typecheck/build). For Azure, add a deploy
job on `main` using `azure/login` + `azure/webapps-deploy` (or a container push
to Azure Container Registry). The verification jobs stay as-is.
