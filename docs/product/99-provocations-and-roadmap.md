# 99 — Provocations, Convergences & Roadmap

The cross-domain synthesis. Five domain specs were written independently. The
most important result is not any single module — it's that they **kept
proposing the same foundations and colliding on the same hard questions.** When
five separate passes independently reach for the same primitive, that primitive
is real. When they independently flinch at the same tension, that tension is the
actual product.

This document has four parts:

1. **Convergent primitives** — the foundations to build *once* so every module
   inherits them. Build order starts here.
2. **The cross-domain tensions** — the recurring hard questions, framed as
   decisions with stakes and a provisional stance.
3. **The conscience-vs-compliance spectrum** — a decision framework for the
   contentious capabilities.
4. **A proposed roadmap** — primitives → beachhead → expansion, and what to
   deliberately *not* build.

Spec totals: **45 modules/capabilities, ~310 user stories** across
[01–06](00-index.md).

---

## Part 1 — Convergent primitives (build these once)

Each domain, unprompted, reached for infrastructure that turned out to be
shared. These are the load-bearing walls. If Onterris builds nothing else
distinctive, it should build these — they *are* the differentiation, because
incumbents bolt each module on separately and none of them can tell a single,
testable trust story.

### PP-1 · The Classification & Data-Wall Engine
*Proposed by: Occupational Health (Medical Confidentiality Wall), Platform
(medical/legal/EHS walls), Incident (two-boundary model), Risk (privileged
investigations).*

Every record carries a **classification** (operational / medical-PHI /
legal-privileged / worker-identifying), and access is enforced in Postgres RLS
so an unauthorized query returns **zero rows, not a 403** — the requester can't
even infer the row exists. Break-glass access is time-boxed, minimized, logged,
and subject-notified.

> Why it's foundational: it's the single trust claim the whole platform makes.
> The recurring **"split-artifact"** problem (an injury photo is *both* a hazard
> and a wound) means classification can't be per-table — it must be a
> first-class, per-record (sometimes per-field) primitive every module obeys.

### PP-2 · The Provenance & Assurance Spine
*Proposed by: Environment (Data Lineage & Assurance Spine, "SOX-for-carbon"),
Risk (evidence integrity), Platform (audit trail).*

Every consequential number and artifact carries its lineage: source → activity
data → method/factor → result → roll-up → disclosure, plus **measured-vs-
estimated** and **assured-vs-unassured** provenance that is structural and
non-removable. Content is hashed at capture, immutable, and signed.

> Why it's foundational: it converts "trust us" into "test us." It's what makes
> an ESG number defensible to an auditor and a gas-test reading defensible to a
> regulator — *the same primitive*.

### PP-3 · Evidence Integrity (one primitive, not five)
*Proposed by: Risk (audit photos, gas tests, LOTO verifications), Platform,
Environment.* Content-hash-at-capture + tamper-evident chain + capture metadata
(who/when/where/device), exposed as **one** verifiable mechanism with a single
defensibility story a regulator can test — rather than each module reinventing
it inconsistently.

### PP-4 · The Obligation & Recurrence Engine
*Proposed by: Risk (compliance tasks/calendars), Occupational Health (shared
obligation engine), Environment (monitoring/reporting calendars), Incident
(CAPA due dates).* One engine for "a thing that is due, owned, escalates, and
must be evidenced" — surveillance due, permit expiring, filing deadline, action
overdue, training lapsing. Every domain needs it; it should exist once.

### PP-5 · Deviance & Override Telemetry
*Proposed by: Risk (PTW/LOTO override patterns → "normalized deviance"),
Occupational Health (gating workarounds/shadow economies), Platform (audit
analytics).* Overrides, exceptions, and workarounds are first-class signals, not
buried exception logs. A rising override rate means the control no longer matches
reality. Roll these into one enterprise **erosion index** that spans permits,
SIMOPS arbitration, temporary-MOC extensions, gate bypasses, and stale procedures.

### PP-6 · The k-Anonymity / Inference-Safe Aggregation Standard
*Proposed by: Occupational Health (k-anonymity appendix), Incident (small-site
re-identification), Platform (de-anonymization via metadata).* A single rule for
when an aggregate is safe to show — because "de-identified" collapses in a
10-person crew, and *derived* fields ("no work at height") can reconstruct the
confidential cause. Controlled vocabularies for published decisions are audited
for inference leakage.

### PP-7 · Custom Objects that Inherit the Rails
*Proposed by: Platform (no-code/CFG), and implied by every domain's appetite for
site-specific forms.* A custom field/object/form automatically inherits RLS,
classification, audit, provenance, workflow, and the obligation engine — so
configuration can never create an ungoverned back door. This is how Onterris
stays configurable without becoming a compliance hole.

> **The thesis in one line:** incumbents sell modules; Onterris should sell
> *these seven guarantees*, with modules as their expression.

---

## Part 2 — The cross-domain tensions

These surfaced in three, four, or all five domains. They are not bugs to fix —
they are product-defining decisions. Each is framed as: the tension, why it
recurs, and a **provisional stance** to argue with.

### T-1 · The honesty-punishing dashboard *(all five domains)*
More near-misses, more discomfort reports, more observations, more support-
program uptake — every one is a sign of **trust**, yet every default dashboard
reads "more reports = worse." If we ship the naive dashboard, workers learn to
go quiet and the data dies.
> **Stance:** separate *reporting-culture health* from *risk* as distinct metric
> families, platform-wide. Leading-indicator *volume* is celebrated; only
> severity/outcome trends read as "worse." Make this a design law, not a per-
> module choice.

### T-2 · Discoverable foresight — "the company knew" *(Incident, Environment, Risk, Legal)*
Capturing a worker's dissent ("this control won't work"), a predicted permit
exceedance, or an RCA's early hypothesis all create **discoverable admissions**
that the org saw the risk. That tempts organizations to *not* capture the very
signals that prevent the next incident.
> **Stance:** the platform's job is to make honesty the *legally safer* choice —
> structured foresight tied to demonstrable action closes the loop that raw
> foresight leaves open. But this needs a real Legal answer, not a UI toggle,
> and it interacts with privilege (T-9).

### T-3 · Can a system of record *prevent*, or only *expose*? *(Environment, Incident)*
Should Onterris ever **block** a paying customer — refuse to publish an ESG claim
it can't evidence, or flag a customer's own determination-gaming to their
auditors? "Compliance tool or conscience."
> **Stance:** default to *expose, don't block* — but make exposure structural and
> non-removable (the provenance badges of PP-2), so bad claims can't be laundered
> silently. Reserve hard blocks for a small, explicit "life-safety / fraud" set,
> configured with the customer, never covert. See Part 3.

### T-4 · Immutability vs. humane editability vs. erasure *(Incident, Platform, Legal)*
A "system of record" wants append-only permanence. Just Culture wants people to
safely amend a panic-typed narrative. GDPR/CCPA want erasure. OSHA wants 30-year
exposure retention. Tamper-evidence wants nothing ever deleted. These collide in
one record.
> **Stance:** immutable *audit of change* (never lose history) + editable
> *current state* (amendments are versioned, not overwrites) + a per-jurisdiction
> **anonymize-don't-delete** policy for erasure that preserves statistical rows
> while removing identity. One policy engine, applied across SEC/DOC/IAM/AI.

### T-5 · The anti-detriment firewall *(Occupational Health, Incident/BBS, Platform)*
The same failure mode recurs: safety/health data quietly feeding employment
consequences — modified-duty coercion, fatigue flags costing a shift, BBS/training
scores becoming shadow performance records.
> **Stance:** a **structural** firewall — *no technical path* from these stores to
> HR/discipline/performance systems — beats a policy promise. Make it an
> architectural guarantee (and a selling point to worker reps and works councils).

### T-6 · AI: "cite-only or silent" — and the limits of refusal *(all five)*
The grounding rule (retrieve verified citations, never invent) is reaffirmed
everywhere and is non-negotiable. But every domain also flags the *next* problem:
a copilot that **stonewalls in a life-safety moment** fails differently than one
that hallucinates. Regulations conflict; context matters.
> **Stance:** grounding is the floor, not the ceiling. The real product surface is
> **escalation design** — when the model can't safely answer, it routes to a
> human/expert with the assembled context, rather than refusing flatly. And a
> hard question to settle early: *who is liable when a correctly-cited answer is
> followed and something still goes wrong?*

### T-7 · Data-model boundary contracts *(Incident↔Environment, Incident↔OccHealth)*
Where does an environmental *release* stop being a safety *incident*? Is an injury
photo a hazard artifact or a medical one? Exposure vs. medical record? Each needs
a **shared-event, domain-specific-fields, no-double-count, no-gap** contract,
decided early or it metastasizes.
> **Stance:** one canonical `event` spine with typed domain extensions and a
> single classification decision per artifact (PP-1). Resolve the three named
> boundaries before building the second domain.

### T-8 · Automating an organization's worst habits *(Incident/RCA, BBS, Analytics, OccHealth)*
AI RCA co-pilots and predictive models trained on past data inherit its blind
spots (always blame the operator) and drift toward **pre-crime crew scoring**.
> **Stance:** a platform-wide ethical stop line — no individual-worker risk
> scoring that feeds consequence; models surface *system/latent* factors and are
> audited for the operator-blame bias. Shared across RCA, BBS, and Analytics.

### T-9 · Stewardship & privilege beyond the boundary *(OccHealth, Environment, Legal, Contractors)*
Lifetime exposure and long-latency findings **outlast employment** and predict
future disease — who owns that record, and does duty-to-warn survive the paycheck?
Contractor medical clearance is owned by **another legal entity** — how to verify
"cleared" without ingesting foreign PHI? Privileged investigations need a wall
inside the wall.
> **Stance:** treat identity/tenancy as *federated and time-unbounded* for a
> subset of records; model cross-entity attestations (verify the claim, don't
> hold the PHI); make legal privilege a classification (PP-1), not a bolt-on.

### T-10 · Fail-closed record vs. fail-open operations *(Platform, Incident/ERP)*
If a failed audit-log write must block the mutation (safety-of-record), a degraded
audit path **halts field capture and emergency muster** (safety-of-operations).
Emergency response must work with no network, power, or cloud.
> **Stance:** classify operations by which failure is unacceptable. Life-safety
> paths (muster, check-in, hazard capture) are **fail-open with local durability
> and later reconciliation**; disclosure/financial-adjacent writes are
> **fail-closed**. Never one global answer.

### T-11 · The unmanaged-change feedback loop *(Risk/MOC, Incident, Audit)*
MOC only governs changes that *enter* it. Investigations, audit findings, and
"stale procedure" flags constantly encounter changes that never did.
> **Stance:** back-propagate an "unmanaged change detected" signal from
> Incident/Audit into MOC — closing the discipline's biggest structural gap.

### T-12 · Where does the platform stop? *(Platform)*
First-class custom objects → a low-code app platform. The asset registry → CMMS/
EAM. The event bus → an integration hub. Each is scope creep dressed as capability.
> **Stance:** hold the line at **EHS + sustainability system of record**. Reuse
> the rails (PP-1…7) internally, expose an open API for the rest, and resist
> becoming a generic platform. Focus is the moat against incumbents who sprawled.

---

## Part 3 — The conscience-vs-compliance spectrum

Several tensions (T-2, T-3, T-5, T-8) are really the same question: **when
Onterris detects that its customer is doing something wrong, what does it do?**
A single, consistent posture beats per-feature improvisation. Four escalating
postures:

| Posture | Meaning | Where it fits |
|---|---|---|
| **Record** | Capture the fact, no judgment | Default for almost everything |
| **Surface** | Make it structurally visible & non-removable (provenance badges, override telemetry) | Estimated ESG data, gaming signals, deviance |
| **Warn** | Actively alert the customer's *own* oversight (Auditor, Legal, Board) | Likely determination-gaming, control erosion, privacy-inference risk |
| **Block** | Refuse the action, overriding the operator | A tiny, explicit, customer-configured set: life-safety interlocks (PTW/LOTO preconditions), publishing a claim with *zero* evidence |

> **Recommended default line:** most of the platform lives at **Record/Surface**.
> **Warn** routes to the customer's own assurance functions, never externally.
> **Block** is reserved, explicit, and configured *with* the customer — Onterris
> is a conscience that makes wrongdoing hard to hide, not a cop that reports its
> customer. The one exception where Block is non-negotiable is physical
> life-safety (an interlock that prevents a permit issuing into an unsafe state).

This posture is itself a **differentiator and a sales objection** — some buyers
won't want a product that polices them. That's a positioning decision to make
deliberately, not by accident of implementation.

---

## Part 4 — Differentiation thesis

Why this beats Gensuite/Benchmark, Cority, Intelex, VelocityEHS — incumbents
that are broad but monolithic, configurable-by-consultant, and weak on UX:

1. **One testable trust story** (PP-1…3): tenancy, medical/legal walls, and data
   provenance enforced in the database, demonstrable to an auditor. Incumbents
   can't say this cleanly.
2. **Three products, one record** (see [00-index](00-index.md)): a genuine
   <20-second floor-capture experience, not a desktop form shrunk to a phone.
3. **Grounded AI with an explicit governance stance** — useful *and* defensible
   in a domain where a hallucinated citation is a liability.
4. **Audit-grade ESG** (PP-2) — the anti-greenwashing posture that makes "For
   Planet & Progress" literal and investor-credible.
5. **Configurable without holes** (PP-7) — extensibility that can't create
   ungoverned data.
6. **Reporting-culture-positive by design** (T-1) — the platform that doesn't
   punish honesty will, over years, simply *have better data* than the ones that
   do. Compounding advantage.

---

## Part 5 — Proposed roadmap

Sequenced by dependency and value, not by module glamour. Primitives first,
because every module is cheaper and safer once they exist.

### Phase 0 — Primitives & beachhead *(extends current prototype)*
- Build **PP-1 (classification/data-wall)**, **PP-2 (provenance)**, **PP-3
  (evidence integrity)**, **PP-4 (obligation engine)** into the existing
  Incident→Investigation→CAPA slice.
- Beachhead persona stays the **Site EHS Manager**; add **Frontline Worker**
  mobile hazard/near-miss capture (the data-quality flywheel).
- Ship the reporting-culture-positive dashboard stance (T-1) from day one.

### Phase 1 — The compliance operating loop
- **Inspections & Audits** + **Regulatory/Obligation register** (reuse PP-4).
- **Permit-to-Work + LOTO** with hard interlocks (the safety-critical showcase;
  introduces PP-5 deviance telemetry).
- **Document & Policy control** (reuse PP-2/PP-3).

### Phase 2 — Health, exposure & the hardest walls
- **Occupational Health + Medical Surveillance** — the true test of PP-1 (the
  Medical Confidentiality Wall) and PP-6 (k-anonymity).
- **Industrial Hygiene**, **Chemicals/SDS**, **Training/Competency**, **PPE**.
- **Contractor Management** (introduces federated/cross-entity identity, T-9).

### Phase 3 — Planet & Progress, made audit-grade
- **GHG (Scope 1/2/3)**, **Energy/Water/Waste**, **Environmental Permits**,
  **Spills** (reuse the incident spine, T-7 boundary).
- **ESG Disclosure & Assurance** (the full expression of PP-2) + **Supplier
  sustainability**.

### Phase 4 — Intelligence & scale
- **Analytics/BI + leading-indicator models** (governed per T-8).
- **AI copilots** platform-wide (governed per T-6, with escalation design).
- **No-code/custom objects** (PP-7), **integrations/data platform**, **mobile
  depth/offline**, **emergency response** (T-10 fail-open paths).

### Deliberately deferred / out of scope (for now)
- Becoming a low-code app platform, CMMS/EAM, or integration hub (T-12).
- Individual-worker predictive risk scoring that feeds consequence (T-8/T-5).
- External/regulator-facing whistleblowing on customers (T-3 — Block-external).

---

## Part 6 — Decisions this spec is asking for

The questions that should be answered before Phase 0 hardens:

1. **The conscience posture (Part 3):** where is the default Record/Surface/Warn/
   Block line, and who signs off on the Block set? *(Product + Legal + a design
   partner customer.)*
2. **The AI liability question (T-6):** who owns the outcome when a correctly-
   grounded answer is followed and something still goes wrong?
3. **The erasure vs. retention policy (T-4):** the anonymize-don't-delete engine's
   per-jurisdiction rules — needs Legal early because it constrains the schema.
4. **The three data-model boundaries (T-7):** release↔incident, injury-artifact
   classification, exposure↔medical — settle before the second domain is built.
5. **The anti-detriment firewall (T-5):** is "no technical path to HR/discipline"
   an architectural guarantee we're willing to commit to and market?
6. **Scope discipline (T-12):** written commitment to *EHS + sustainability
   system of record* as the boundary, with an open API for everything else.

Everything else is detail. These six are the forks that shape the platform.
