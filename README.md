# Onterris EHS Platform

An Environmental, Health & Safety (EHS) **system of record** — the authoritative
place to record incidents, investigate root causes, and track corrective
actions to closure, with a tamper-evident audit trail. Built for the **EHS
Manager** as the first persona.

This repository contains an architecture blueprint plus a working, verified
prototype of the first vertical slice.

## What's here

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — the blueprint: vision, data
  model, security model, tech-stack rationale, and the phased build plan.
- **[docs/AI_SAFETY.md](docs/AI_SAFETY.md)** — how the Compliance Advisor stays
  grounded: it retrieves verified regulatory citations, it never invents them.
- **[docs/HANDOFF.md](docs/HANDOFF.md)** — how to run, verify, and extend it.
- **[docs/AZURE_MIGRATION.md](docs/AZURE_MIGRATION.md)** — the POC → Azure port
  path: what moves 1:1 and the two seams to keep contained.
- **`supabase/`** — the database: schema, multi-tenant Row Level Security, an
  append-only audit trail, and automated RLS tests.
- **`web/`** — a Next.js + Supabase app: dashboard, incident reporting,
  investigations, corrective-action tracking, and the grounded advisor.

## The prototype does, today

- Multi-tenant data isolation enforced **in the database** via Row Level
  Security (proven by 6 automated tests, not just asserted).
- The EHS-manager loop: **report incident → investigate root cause → assign &
  track corrective actions → close**, with generated `INC-YYYY-####` references.
- A live dashboard: open incidents, high/critical count, overdue actions, OSHA
  recordables.
- A Compliance Advisor that returns only **verified** OSHA/EPA citations with
  links to the official source.
- An immutable audit log over every business table.

## Quickstart

```bash
# 1. Stand up the database (Supabase project or `supabase start`), then apply:
#    supabase/migrations/0001_core_schema.sql  and  supabase/seed.sql
# 2. Run the app:
cd web
cp .env.example .env.local     # add your Supabase keys
npm install
npm run seed                   # seed a clickable demo; prints login credentials
npm run dev                    # http://localhost:3000
```

Full instructions — including how to re-run the RLS tests against a bare
Postgres — are in **[docs/HANDOFF.md](docs/HANDOFF.md)**.

## Status

Phase 1 (foundation) is built and verified. Phases 2–4 (attachments,
notifications, OSHA 300 log, inspections, ESG, training, mobile capture) are
scoped in the architecture doc. This is a foundation to build on, not a finished
product.
