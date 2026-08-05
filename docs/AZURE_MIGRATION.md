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
| Authentication | (POC option) | **Onterris IDP via Keycloak (OIDC)** | **constant if used in POC too** |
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

## Authentication — Onterris IDP via Keycloak (OIDC)

Production auth is the **Onterris IDP fronted by Keycloak**, a standards-based
OIDC provider. Two things follow from that:

1. **It's the same in the POC if we want it to be.** Keycloak speaks OIDC, so a
   Next.js app integrates it the same way whether it runs on Vercel or Azure
   (Auth.js / NextAuth v5 with the Keycloak provider, or `openid-client`). Point
   the POC at the Onterris Keycloak realm and auth is *constant* across
   environments — there is no auth to "port," only hosting and the DB driver.
2. **Identity flows straight into RLS.** Keycloak issues a JWT whose `sub` is the
   user's stable id. The app validates the token, then per request sets that id
   as a Postgres session variable; `auth.uid()` reads it. This is precisely the
   pattern already proven in `supabase/_local/00_shim.sql`:

```sql
-- Production auth.uid() with Keycloak: read the id the app set from the
-- validated OIDC 'sub' claim on each request/transaction.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid;
$$;
```

The app sets it once per request: `set_config('app.user_id', <keycloak sub>, true)`.
Every RLS policy and helper above `auth.uid()` is unchanged.

> **Schema note for Keycloak.** In the current POC schema `profiles.id`
> references `auth.users(id)` (Supabase's user table). Under Keycloak there is no
> such table — `profiles.id` becomes a plain `uuid` holding the Keycloak `sub`,
> and that one foreign key is dropped. A `profile` row is created/updated on
> first login (JIT provisioning) from the token's claims. Everything else in the
> schema is untouched. Keycloak `sub` is a UUID by default, so the column type
> stays `uuid`.

## Data access

Data access goes through a Node/TypeScript layer. To keep the Azure move a swap
rather than a rewrite, **do not** sprinkle data calls across UI components —
route reads/writes through a thin data-access module (`lib/`) and server
actions, so there is a single place to swap the Supabase client for the `pg`
driver on Azure. Because both sides are Node/TypeScript, that module's function
signatures stay the same; only their implementation changes. When auth is
Keycloak (not Supabase Auth), the natural data path is the `pg` driver with the
per-request `app.user_id` set from the validated `sub` — the same on Vercel and
Azure.

## Rule for the POC to stay portable

1. Keep business logic in Postgres (RLS, triggers, constraints) — it moves with
   the database, not the vendor.
2. Authenticate against the Onterris Keycloak realm via OIDC, and set
   `app.user_id` from the validated `sub` for RLS.
3. Keep data-access calls **contained** in `lib/` and server actions, never
   inline in UI components.
4. Treat `auth.uid()` as the single identity seam.

Follow those three and the Azure port is: stand up Flexible Server, apply the
same migration, swap the `auth.uid()` source, replace the auth provider, and
point the data-access module at the new API. The schema, RLS, audit trail, and
UI come across untouched.

## GitHub Actions

`.github/workflows/ci.yml` already runs on GitHub Actions (schema+RLS against a
Postgres service container, plus web typecheck/build). For Azure, add a deploy
job on `main` using `azure/login` + `azure/webapps-deploy` (or a container push
to Azure Container Registry). The verification jobs stay as-is.
