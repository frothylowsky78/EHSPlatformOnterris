# Onterris EHS Platform — Product Specification (First Pass)

A deliberately expansive, thought-inducing first pass at *what Onterris could
be*. This is a **spec to argue with**, not a build plan. It maps the full
surface of an enterprise EHS + sustainability platform so we can decide what to
build, in what order, and — just as important — what to leave out.

> Status: exploratory. Breadth over commitment. Every module here is a
> hypothesis. The current prototype (see `../ARCHITECTURE.md`) implements a thin
> vertical slice of Domain 01; everything else is proposed.

## How to read this

- **[01 — Persona Catalog](01-personas.md)** — the people we serve and the data
  walls between them. Read this first; every module references these personas.
- **Domain specs** — each is a cluster of related modules with deep user
  stories, data sketches, AI opportunities, KPIs, regulatory drivers, and
  provocations:
  - **[02 — Incident & Safety Operations](modules-01-incident-safety-ops.md)**
  - **[03 — Risk & Compliance Management](modules-02-risk-compliance.md)**
  - **[04 — Occupational Health & Workforce Safety](modules-03-occhealth-workforce.md)**
  - **[05 — Environmental Management & Sustainability/ESG](modules-04-environment-esg.md)**
  - **[06 — Platform & Cross-Cutting Capabilities](modules-05-platform-crosscutting.md)**
- **[99 — Provocations & Roadmap](99-provocations-and-roadmap.md)** — the
  cross-domain synthesis: the big questions, the moonshots, and a proposed
  phasing.

User stories use `US-<CODE>-##` IDs (e.g. `US-INC-04`) so we can reference and
prioritize them individually.

## The thesis (why this shape)

1. **System of record, not an assistant.** Value comes from structured,
   accountable, tamper-evident data — incidents with owners, actions with due
   dates, disclosures with lineage — not from generated prose. AI is a layer on
   top, always grounded, never the source of truth.
2. **One record, three products.** A <30-second capture tool for the floor, a
   workflow cockpit for EHS professionals, and a defensible reporting surface
   for leadership and auditors — over one shared data spine.
3. **Trust is enforced in the database.** Multi-tenancy, and the medical / legal-
   privileged / worker-identifying data walls, are Row Level Security rules, not
   UI conventions. A bug in a screen can't leak a tenant or a diagnosis.
4. **"For Planet & Progress" is literal.** Environmental and ESG are first-class,
   treated as audit-grade, assurance-ready data — an explicit anti-greenwashing
   stance, not a bolt-on.
5. **Configurable, not hard-coded.** Every site works differently; the platform
   is a toolkit (forms, workflows, taxonomies) on shared rails, so new modules
   reuse the same spine.

## Domain map

Spec scale: **45 modules/capabilities, ~310 user stories** across five domains.

| # | Domain | Modules · Stories | Lead personas |
|---|---|---|---|
| 02 | [Incident & Safety Operations](modules-01-incident-safety-ops.md) | 8 · 57 | Frontline Worker, Supervisor, Site EHS Manager |
| 03 | [Risk & Compliance](modules-02-risk-compliance.md) | 8 · 49 | Supervisor, Site EHS Manager, Auditor, Legal |
| 04 | [Occupational Health & Workforce](modules-03-occhealth-workforce.md) | 9 · 52 | Clinician, Industrial Hygienist, Frontline Worker |
| 05 | [Environment & Sustainability/ESG](modules-04-environment-esg.md) | 9 · 68 | Environmental Manager, ESG Lead, Executive, Auditor |
| 06 | [Platform & Cross-Cutting](modules-05-platform-crosscutting.md) | 11 · 84 | System Admin, Data Analyst, all |

The **[99 — Provocations & Roadmap](99-provocations-and-roadmap.md)** capstone is
the most important read: five independent domain passes converged on **seven
shared platform primitives** (build-once foundations) and collided on the same
**twelve cross-domain tensions** — which together define what Onterris actually
is and the order to build it in.

## What this is NOT (yet)

- Not sized or estimated. Provocations flag where scope could explode.
- Not a commitment to build all of it — much of the point is to decide what
  *not* to build.
- Not legal or regulatory advice. Regulatory references are illustrative and
  must be verified against primary sources.
