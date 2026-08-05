# 02 — Risk & Compliance Management

> **Scope.** This document specifies the Risk & Compliance domain of Onterris —
> the enterprise EHS *system of record*. It is a product specification, not an
> implementation. Where it names regulations, treat them as **illustrative, not
> legal advice**. Where it names AI features, the binding constraint is the
> platform rule from `docs/AI_SAFETY.md`: **retrieve, don't invent** — no
> regulatory citation, code, deadline, or applicability determination may ever
> originate from a model's memory.
>
> **Ethos.** *For Planet & Progress.* Risk and compliance work is where an EHS
> platform either prevents harm or merely documents it after the fact. Onterris
> is built to move controls *upstream* of the incident.
>
> **Backbone assumed.** Next.js/Node + Postgres with Row Level Security. Every
> entity below is org-scoped and site-scoped by RLS; "who can see/act" is a
> first-class property of every record, not an afterthought bolted on in the UI.

---

## 0. Domain thesis — why this is the hard half of EHS

Incident management (module 01) is *reactive*: something happened, record it,
investigate, correct. Risk & Compliance is *anticipatory*: the entire value is
in the records that exist **before** anything goes wrong — the risk assessment
that identified the hazard, the permit that controlled the energy, the audit
that caught the drift, the obligation register that proves the company knew what
the law required and did it.

This changes the design center of gravity in three ways:

1. **Defensibility beats features.** When a regulator, an insurer, or a
   plaintiff's expert examines Onterris after a fatality, the question is not
   "does it have a nice UI" — it is *"can this record be trusted, and can you
   prove it wasn't altered after the fact?"* Immutability, versioning, signature
   integrity, and time-stamped evidence are the product, not compliance theater.

2. **The safety-critical modules are interlocked, not independent.** A
   Permit-to-Work that authorizes hot work in a confined space depends on: a
   valid confined-space entry permit (SIMOPS conflict), an isolation certificate
   from LOTO (energy control), a gas-test record (still valid, not expired), and
   sometimes an MOC (was this a temporary change?). Onterris models these as
   **hard interlocks** — the system refuses to issue a permit whose preconditions
   are unmet — not as a checklist a supervisor can eyeball and override silently.

3. **AI here is uniquely dangerous.** An LLM that confidently tells a plant it
   is subject to — or *exempt from* — a regulation it misjudged is a direct
   liability. This domain therefore treats *applicability* as the third rail:
   AI may **surface** verified obligations and **draft** human-reviewed content;
   it may **never assert** that a rule does or does not apply. Every module below
   restates this guardrail where AI touches regulation.

### How Onterris intends to beat Gensuite / Cority / Intelex

| Incumbent pain | Onterris design response |
|---|---|
| Permits are digital PDFs — no live interlocks; conflicts caught by a busy supervisor, if at all | Permits are **stateful objects with enforced preconditions**; SIMOPS and isolation conflicts block issuance at the data layer |
| Risk registers are spreadsheets exported into the tool; matrices are cosmetic | Risk scoring is a **typed, versioned, configurable engine**; residual risk drives ALARP demonstrations and control-verification tasks |
| "Compliance calendar" is a flat list of dates disconnected from evidence | Obligations link **applicability → task → evidence → attestation** as one chain; a green status is always clickable down to the proof |
| Audit findings die in a report; CAPA linkage is manual re-entry | Every finding **is** a first-class object that can spawn a CAPA in module 01 with a preserved parent link |
| AI advisor invents CFR numbers | Retrieval-only advisor over a **curated, `source_verified` citation library**; generative layer is presentation-only and post-filtered |
| Mobile is an afterthought; frontline workers avoid the system | Permit request, LOTO verification, and inspection capture are **mobile-first, offline-tolerant, and fast** — the frontline worker is a designed-for persona, not a data-entry burden |

---

## Module index

1. **Risk Assessment & Analysis** — JSA/JHA, HIRA, baseline & task registers, matrices, ALARP, bowtie
2. **Permit-to-Work (PTW)** — hot work, confined space, working at height, electrical, excavation; interlocks & SIMOPS
3. **Lockout/Tagout & Energy Control (LOTO)** — isolation procedures, group lockout, verification
4. **Management of Change (MOC)** — process, personnel, facility, temporary changes
5. **Audits & Inspections** — planned inspections, self-assessments, LPA, corporate audits, scoring, finding→CAPA
6. **Regulatory & Legal Register / Obligations Management** — applicability, compliance tasks, evidence, calendar, attestation
7. **Regulatory Change Management & Watch** — feeds, impact assessment, controlled change into the register
8. **Control Assurance & Risk Intelligence** *(adjacent/cross-cutting)* — critical-control verification, bowtie-to-audit-to-permit traceability

**User-story count: 49** (RA 8 · PTW 9 · LOTO 6 · MOC 5 · AUD/INSP 8 · REG/OBL 7 · RCM 3 · CTRL 3).

---

## Module: Risk Assessment & Analysis

- **One-liner.** The engine that identifies hazards, evaluates risk before and
  after controls, and produces the versioned, defensible assessments (JSA/JHA,
  HIRA, baseline and task-based registers) that everything downstream — permits,
  training, controls — depends on.

- **Why it matters.** A risk assessment is the legal and moral foundation of a
  safety program: it is the document that proves the organization *foresaw* the
  hazard and decided what to do about it. Incumbent tools reduce this to a form;
  Onterris treats it as a living, versioned analytical object whose residual-risk
  conclusions **drive** control tasks, permit requirements, and ALARP
  demonstrations. Weak assessments are the upstream cause of most "preventable"
  incidents.

- **Primary personas.** Site EHS Manager (owns methodology), Supervisor / Team
  Lead (authors task-based JSAs), Frontline Worker (contributes hazards, reviews
  before task), Industrial Hygienist (exposure-driven HIRA), Corporate EHS
  Director (methodology governance, cross-site rollups), Safety Committee / Worker
  Representative (review & challenge), Internal/External Auditor (evidence).

- **Key entities & data.**
  - `risk_assessment` — id, org_id, site_id, type (`JSA|JHA|HIRA|BASELINE|TASK|BOWTIE`), title, scope_description, methodology_id, status (`draft|in_review|approved|active|superseded|retired`), version, effective_from, review_due, parent_id (for revisions), created_by, approved_by, signature_id.
  - `hazard` — id, assessment_id, hazard_category (mechanical, chemical, ergonomic, electrical, biological, psychosocial, environmental…), description, energy_source (links LOTO), affected_receptors (worker/public/environment/asset).
  - `risk_scenario` — id, hazard_id, description, initiating_event, consequence_description, consequence_type (safety/health/environmental/asset).
  - `risk_evaluation` — id, scenario_id, stage (`inherent|current|residual|target`), likelihood, severity, exposure (optional 3rd axis), score, matrix_id, band (`green|yellow|orange|red`), rationale, evaluated_at.
  - `control` — id, scenario_id, description, hierarchy_level (`elimination|substitution|engineering|administrative|PPE`), control_type (`preventive|mitigative`), is_critical (boolean → Control Assurance), status (`proposed|implemented|verified|degraded`), owner_id, verification_method, verification_frequency.
  - `risk_matrix` — id, org_id, name, likelihood_scale (jsonb, ordered), severity_scale (jsonb), score_map (jsonb cell→band), version, is_locked. *(Configurable per org; versioned so historical scores remain interpretable.)*
  - `bowtie` — id, assessment_id, top_event, threats[] (→ preventive barriers), consequences[] (→ mitigative barriers), escalation_factors[], barrier→control links.
  - `alarp_demonstration` — id, scenario_id, residual_band, further_measures_considered (jsonb), gross_disproportion_rationale, decision (`tolerable_ALARP|not_tolerable|requires_action`), decided_by, decided_at.
  - `assessment_review` — id, assessment_id, reviewer_id, role, decision, comments, signed_at.
  - Relationships: an assessment → many hazards → scenarios → evaluations + controls; controls flagged `is_critical` surface in **Control Assurance**; energy-source hazards link to **LOTO**; approved task-based assessments become preconditions on **PTW** templates.

- **Core workflows.**
  1. **Author** — Supervisor selects a template/methodology; system pre-loads a
     hazard library filtered by task type and site. Hazards → scenarios →
     inherent evaluation.
  2. **Control & re-evaluate** — For each scenario, add controls by hierarchy;
     system computes *current* (with existing controls) and *residual* (with
     proposed) risk. The matrix engine assigns the band from the score map.
  3. **ALARP gate** — Any residual scenario in orange/red **must** carry an
     ALARP demonstration or a further-action task before the assessment can be
     approved. Red residual cannot be silently accepted; it requires named
     senior sign-off with rationale.
  4. **Review & approve** — Multi-role review chain (author → EHS → worker rep
     for high-risk → approver). Approval captures a cryptographic signature and
     locks the version; the record becomes immutable and `active`.
  5. **Revise** — Any change forks a new version (`superseded` parent preserved);
     diff view shows what changed and why. Triggers: incident, change (MOC),
     periodic review-due, or new regulatory obligation.
  6. **Consume** — Active assessments feed PTW preconditions, training
     requirements, inspection checklists, and the site risk register rollup.

- **User stories.**

  `US-RA-01 — As a Supervisor / Team Lead, I want to build a task-based JSA from a reusable step-by-step template, so that I can assess a job in minutes without starting from a blank page.`
  - Selecting a task type pre-loads its typical steps and a filtered hazard library.
  - Each step accepts hazards, controls (by hierarchy), and residual scoring.
  - The finished JSA can be saved as a new org/site template with one action.
  - Draft autosaves and survives offline capture on a tablet at the work face.

  `US-RA-02 — As a Frontline Worker, I want to review and acknowledge the JSA for my task before I start, and flag a hazard the assessment missed, so that the assessment reflects reality on the ground.`
  - Worker sees a plain-language JSA on mobile, acknowledges with a tap+signature.
  - A "hazard not listed" path captures the new hazard with photo and routes it to the Supervisor.
  - Acknowledgment is time-stamped and attached to the active assessment version.

  `US-RA-03 — As a Site EHS Manager, I want a configurable risk matrix with a locked, versioned score map, so that scores are consistent site-wide and historical scores remain interpretable after we change the matrix.`
  - Likelihood/severity scales and cell→band mapping are admin-configurable.
  - Changing the matrix creates a new version; existing evaluations retain their original matrix version.
  - A band change caused only by a matrix revision is visible as such in audit history.

  `US-RA-04 — As a Site EHS Manager, I want the system to force an ALARP demonstration on any residual risk that stays orange or red, so that we can prove we reduced risk as far as reasonably practicable, not just that we scored it.`
  - Assessment cannot reach `approved` while an orange/red residual scenario lacks either an ALARP record or an open further-action task.
  - Red residual requires named senior sign-off with written rationale.
  - The ALARP record captures the further measures considered and why they were/weren't adopted (gross-disproportion reasoning).

  `US-RA-05 — As an Industrial Hygienist, I want to run an exposure-based HIRA that carries a third (exposure/duration) axis and links to sampling data, so that health risks are evaluated on frequency of exposure, not just a single severity guess.`
  - HIRA supports a 3-axis evaluation (likelihood × severity × exposure).
  - Scenarios link to exposure-monitoring results / OELs where available.
  - Health controls default to the hierarchy with engineering controls ranked above PPE.

  `US-RA-06 — As a Site EHS Manager, I want to model a major-accident hazard as a bowtie with preventive and mitigative barriers, so that our critical controls are explicit and each barrier is owned and verifiable.`
  - Bowtie captures top event, threats→preventive barriers, consequences→mitigative barriers, and escalation factors.
  - Any barrier can be flagged `is_critical`, creating a Control Assurance verification obligation.
  - The bowtie renders as a shareable diagram and links back to its parent assessment.

  `US-RA-07 — As a Corporate EHS Director, I want to standardize methodologies and roll residual risk up across sites, so that I can see where the enterprise's highest-residual, weakest-control hazards concentrate.`
  - Corporate can publish locked methodologies/matrices that sites inherit.
  - A rollup ranks scenarios by residual band × control maturity across sites.
  - Drill-down from any enterprise heat cell reaches the specific site assessment (RLS-permitting).

  `US-RA-08 — As an Internal/External Auditor, I want to see the full version history, sign-offs, and review-due status of any assessment, so that I can judge whether risk is being actively managed rather than assessed once and forgotten.`
  - Every version is immutable; a diff shows changes between versions with author and reason.
  - Overdue reviews are flagged with age; approvals show signatory identity and timestamp.
  - Read-only auditor access is enforced by RLS, and the auditor's own access is logged.

- **AI opportunities.**
  - **Hazard suggestion** from task/equipment/chemical context — proposes
    candidate hazards and controls drawn from the org's *own* historical
    assessments and incident data (retrieval over internal corpus), always as
    editable suggestions a human must accept. Never auto-approves.
  - **Control-gap detection** — flags scenarios where residual is high but only
    administrative/PPE controls exist ("no engineering control on a red
    scenario"), nudging up the hierarchy of controls.
  - **Consistency linting** — surfaces scenarios scored inconsistently across
    similar tasks/sites for human reconciliation.
  - **Guardrail.** AI may propose hazards, controls, and *draft* rationale; it
    may **not** assign a final residual band, sign an ALARP demonstration, or
    assert that a control satisfies a regulation. Any regulatory reference it
    surfaces comes only from `source_verified` citation rows and links to the
    official source — no invented standards.

- **Key integrations.** Incident/CAPA (module 01) — incidents reopen relevant
  assessments; Training/Competency — controls generate training requirements;
  Chemical/SDS — chemical hazards pull GHS classification; PTW & LOTO — approved
  assessments become permit preconditions; BI/warehouse for enterprise rollups;
  SSO/HR for persona & competency lookup.

- **KPIs / metrics.**
  - *Leading:* % tasks with a current (non-overdue) assessment; % residual
    high-risk scenarios with a verified critical control; assessment review
    on-time rate; worker-flagged hazards per 100 assessments (engagement).
  - *Lagging:* incidents traceable to an *unassessed* hazard; incidents where
    the failed control was a documented critical control; residual-risk
    reduction trend after control implementation.

- **Regulatory drivers** *(illustrative, not legal advice).* OSHA General Duty
  Clause (29 USC 654(a)(1)); ISO 45001 §6.1 (hazard identification & risk
  assessment); UK MHSWR 1999 reg. 3 (suitable & sufficient assessment); Seveso
  III / EU 2012/18 and OSHA PSM 29 CFR 1910.119 (major-accident hazard analysis,
  where applicable); ALARP as articulated in UK HSE guidance.

- **Provocations & open questions.**
  1. If a residual risk is scored red but the ALARP record says "tolerable," who
     in the org is *personally* accountable when it's wrong — and does Onterris
     surface that name at sign-off?
  2. Should the platform *refuse* to let a task-based permit be issued against an
     assessment whose review is overdue — even if that halts production?
  3. How do we prevent "assessment inflation," where every scenario is scored
     yellow to avoid the ALARP gate? Can consistency-linting catch scoring drift
     without becoming a surveillance tool workers resent?
  4. When a matrix is re-versioned, thousands of historical bands shift meaning.
     What is the right UX for making that discontinuity honest rather than hidden?
  5. Should worker-representative sign-off be *mandatory* (blocking) for red
     residual assessments, and what happens when they refuse to sign?

---

## Module: Permit-to-Work (PTW)

- **One-liner.** A stateful, interlocked authorization system for high-hazard
  work — hot work, confined space, working at height, electrical, excavation —
  that enforces preconditions, detects conflicting simultaneous operations
  (SIMOPS), and refuses to issue a permit whose safety controls are not
  demonstrably in place.

- **Why it matters.** Permit-to-work failures kill people: a hot-work permit
  issued next to an open confined space, a permit whose gas test expired before
  entry, two crews cutting into the same line from opposite ends. Every incumbent
  tool treats permits as forms. **Onterris treats them as interlocked state
  machines** — the single most safety-critical claim in this domain. The permit
  is where a well-designed system *physically prevents* a class of fatal error
  that a PDF cannot.

- **Primary personas.** Frontline Worker / external Contractor (requests &
  performs), Supervisor / Team Lead (issues/authorizes), Site EHS Manager
  (permit governance, high-hazard authorization), Site/Plant Manager (SIMOPS
  arbitration), Contractor Coordinator (contractor permits), Emergency Response
  Coordinator (rescue readiness for confined space), Internal/External Auditor.

- **Key entities & data.**
  - `permit` — id, org_id, site_id, permit_type (`hot_work|confined_space|working_at_height|electrical|excavation|cold_work|line_break|radiography|generic`), location_id (asset/area), title, description, requested_by, status (see state machine), valid_from, valid_to, work_window, is_contractor, contractor_org_id.
  - `permit_precondition` — id, permit_id, kind (`risk_assessment|isolation_cert|gas_test|training_cert|rescue_plan|fire_watch|atmospheric_monitor|access_control|linked_permit`), reference_id, required (bool), satisfied (bool), satisfied_by, satisfied_at, expires_at. *(The interlock table — a permit cannot be issued with an unmet `required` precondition.)*
  - `gas_test` — id, permit_id, gas (O2, LEL, H2S, CO…), reading, unit, limit, pass, tested_by, tested_at, valid_until, instrument_id, calibration_ref.
  - `isolation_link` — permit_id, loto_isolation_id (→ LOTO), verified_by. *(Energy control interlock.)*
  - `simops_conflict` — id, permit_id, conflicting_permit_id, conflict_type (`spatial|energy|atmospheric|resource`), zone_geometry, status (`detected|reviewed|permitted_with_controls|blocked`), arbitrated_by.
  - `permit_signature` — id, permit_id, role (`requester|issuer|authorizer|performer|isolating_authority|gas_tester|closer`), user_id, signed_at, signature_hash.
  - `permit_hold_point` / `permit_extension` / `permit_suspension` — mid-life events (weather, shift change, alarm) with reason and re-verification requirements.
  - `permit_type_config` — org-configurable required roles, mandatory preconditions, max duration, extension rules, required competencies per type.
  - Relationships: permit → preconditions (interlocks) → LOTO isolations, gas tests, assessments, training certs, rescue plans; permit ↔ permit via SIMOPS conflict detection over shared location/zone/energy source.

- **Core workflows — state machine.**
  ```
  DRAFT → REQUESTED → PRECONDITION_CHECK
    → (unmet) BLOCKED_ON_PRECONDITION ──┐
    → (met)   PENDING_AUTHORIZATION      │
                → AUTHORIZED             │
                   → ISSUED/ACTIVE  ←────┘ (after preconditions satisfied)
                      → SUSPENDED ↔ ACTIVE   (weather/alarm/shift)
                      → EXPIRED (auto at valid_to)
                      → COMPLETED → CLOSED (with sign-off + area handback)
                   → CANCELLED / REJECTED (from any pre-active state)
  ```
  1. **Request** (Frontline/Contractor): pick type & location; system attaches
     the required precondition set from `permit_type_config` and the applicable
     task-based risk assessment.
  2. **Precondition check** (system, continuous): each interlock is evaluated
     live. Confined-space entry requires: valid rescue plan, atmospheric monitor
     assigned, gas test **within validity window**, and, if energy present, a
     linked & verified LOTO isolation. Hot work requires fire watch, extinguisher,
     and combustible clearance confirmation.
  3. **SIMOPS detection** (system): before authorization the engine checks for
     conflicting active/pending permits sharing the zone, energy source, or
     atmosphere. A hot-work permit within the exclusion radius of an open
     confined space or a line break is **flagged and blocked** pending
     arbitration.
  4. **Authorize** (Issuer/Authorizer — competency-gated): the authorizer sees
     every precondition and conflict resolved, signs. High-hazard types require
     a second authorizer (Site EHS Manager / Plant Manager).
  5. **Issue & perform**: permit becomes ACTIVE only within its window; performers
     sign on. Gas re-tests and hold-points enforced on schedule; an expired gas
     test **auto-suspends** the permit.
  6. **Suspend/extend**: shift change forces re-verification and re-signature;
     extensions are bounded by config and re-check preconditions.
  7. **Close & handback**: performer confirms work complete and area safe; issuer
     verifies, isolations are released (handshake with LOTO), and the permit is
     closed immutable.

- **User stories.**

  `US-PTW-01 — As a Frontline Worker, I want to request a permit from my phone at the work location, so that I can start the authorization process without walking back to an office.`
  - Selecting permit type + scanning/selecting the location attaches the correct precondition set automatically.
  - The request shows me, in plain language, exactly what must be satisfied before work can start.
  - Draft requests capture offline and sync when connectivity returns.

  `US-PTW-02 — As a Supervisor / Team Lead, I want the system to refuse to let me issue a permit while any required precondition is unmet, so that I cannot accidentally authorize unsafe work under time pressure.`
  - The "Authorize" action is disabled and explains which interlock is unmet.
  - An override, if permitted at all, requires a named higher authority, a written reason, and is logged as an exception — never silent.
  - Satisfied preconditions display who satisfied them and when, and whether any have since expired.

  `US-PTW-03 — As a Site EHS Manager, I want confined-space entry permits to hard-require a valid gas test, an assigned atmospheric monitor, a rescue plan, and (if energy is present) a verified LOTO isolation, so that no one enters a space that isn't demonstrably safe.`
  - Each of these is a `required` precondition that blocks issuance if unmet.
  - A gas test past its validity window auto-suspends an active permit and alerts the entrant and attendant.
  - The rescue plan and rescue-team readiness are surfaced to the Emergency Response Coordinator.

  `US-PTW-04 — As a Site/Plant Manager, I want the system to detect and block conflicting simultaneous operations, so that a hot-work permit is never active within the exclusion zone of an open confined space, line break, or flammable release.`
  - The SIMOPS engine detects spatial, energy, and atmospheric conflicts across active/pending permits sharing a zone.
  - A detected conflict blocks authorization until arbitrated; arbitration records who decided and what additional controls apply.
  - A live site "permit map" shows all active permits and their exclusion zones.

  `US-PTW-05 — As a Contractor Coordinator, I want external contractors to request permits only after their company and workers' compliance (insurance, competency, inductions) is verified, so that unqualified crews cannot obtain a permit.`
  - Contractor permits carry a precondition tied to the contractor's compliance status (light-touch link to the Contractor module).
  - Individual performer competencies (e.g. confined-space entry cert) are checked against the required set for the permit type.
  - Expired contractor insurance or induction blocks new permit issuance for that org.

  `US-PTW-06 — As a Frontline Worker, I want a shift change or weather trigger to suspend my permit and force re-verification, so that a permit issued this morning isn't blindly valid after conditions change.`
  - Shift handover requires the incoming supervisor and performers to re-sign.
  - Configurable triggers (wind speed for working at height, alarm, adjacent activity) auto-suspend and notify.
  - Resuming from suspension re-checks time-sensitive preconditions (gas, weather).

  `US-PTW-07 — As an Emergency Response Coordinator, I want a live view of every active confined-space and high-hazard permit with its rescue plan and occupant status, so that if an alarm sounds I know instantly who is where and what the rescue arrangement is.`
  - A real-time dashboard lists active high-hazard permits, locations, entrants, and attendants.
  - Each shows the rescue plan and confirms rescue-team availability.
  - An emergency broadcast can suspend all permits in an affected zone at once.

  `US-PTW-08 — As an Internal/External Auditor, I want to reconstruct any past permit exactly as it stood at issuance and closure, so that I can verify controls were in place and nothing was back-dated.`
  - Closed permits are immutable with full signature chain and precondition-satisfaction timestamps.
  - Any override, extension, or suspension is preserved with reason and authority.
  - Gas-test readings, instrument IDs, and calibration references are retained.

  `US-PTW-09 — As a Site EHS Manager, I want to configure permit types — required roles, mandatory preconditions, maximum duration, and competencies — without engineering, so that our permit rules match our site hazards and can evolve.`
  - Permit-type config is admin-editable and versioned; changes apply to new permits only.
  - Removing a mandatory precondition requires justification and is logged.
  - Config changes are visible to auditors as governance history.

- **AI opportunities.**
  - **Conflict pre-screening** — as a permit is drafted, AI highlights *likely*
    SIMOPS conflicts and nearby activity for the human authorizer to review
    (advisory; the hard block remains a deterministic rule, never an AI judgment).
  - **Precondition completeness assistant** — drafts the expected precondition
    set for an unusual job and explains each, for human confirmation.
  - **Natural-language permit search** across history for lessons ("show past
    line-break permits on unit 4 that were suspended").
  - **Guardrail.** AI **never** authorizes, never clears a precondition, and
    never overrides a SIMOPS block. Safety interlocks are deterministic code, not
    model outputs. Any regulatory content (e.g. confined-space standard) is
    surfaced from verified citations only, with links — never asserted from
    memory.

- **Key integrations.** LOTO (isolation certificates as preconditions);
  Risk Assessment (task-based JSA as precondition); Training/Competency (gates
  who may request/authorize/perform); Contractor compliance (contractor permit
  eligibility); IoT/gas-detection instruments and calibration records; site
  spatial/asset model for zone geometry; incident module (a permit breach →
  incident); Emergency Response.

- **KPIs / metrics.**
  - *Leading:* % permits issued with all preconditions system-verified (vs.
    overridden); SIMOPS conflicts detected & arbitrated before work; permit
    override rate and override reasons; gas-test-on-time rate.
  - *Lagging:* incidents on active permits; near-misses involving expired
    preconditions; audit findings on permit integrity; permit-to-work-related
    injuries per 100k permit-hours.

- **Regulatory drivers** *(illustrative, not legal advice).* OSHA Permit-Required
  Confined Spaces 29 CFR 1910.146; Hot Work / welding & cutting 29 CFR 1910.252;
  Electrical safe work practices 29 CFR 1910.333; Excavations 29 CFR 1926.651–652;
  Fall protection 29 CFR 1926.501; UK Confined Spaces Regs 1997; API RP 2201
  (hot work / line entry); ISO 45001 §8.1.2 (eliminating hazards).

- **Provocations & open questions.**
  1. What is the maximum *acceptable* override rate before "override" is really
     "the interlock doesn't fit reality" — and should the system escalate a
     pattern of overrides to the Corporate EHS Director automatically?
  2. SIMOPS detection depends on accurate zone geometry. If the spatial model is
     wrong or incomplete, the system can give false confidence. How do we make
     the *limits* of conflict detection visible so no one over-trusts it?
  3. Should a permit ever be issuable fully offline (no connectivity to check
     conflicts), and if so, what is the safe degraded mode — block, or issue with
     a loud "conflicts unverified" flag?
  4. When does a chain of "permitted with controls" SIMOPS arbitrations become
     normalized deviance? Can Onterris measure the erosion?
  5. Who owns the exclusion-zone definitions, and how do we keep the physical
     reality and the digital model in sync as plant changes (tie to MOC)?

---

## Module: Lockout/Tagout & Energy Control (LOTO)

- **One-liner.** The system of record for hazardous-energy control — machine-
  specific isolation procedures, individual and group lockout, and mandatory
  zero-energy verification — that hands verified isolations to Permit-to-Work as
  hard interlocks.

- **Why it matters.** Uncontrolled hazardous energy is a leading cause of
  industrial fatality and amputation. LOTO failures are almost always failures of
  *verification and coordination* — a lock removed by the wrong person, a stored-
  energy source missed, a group lockout where one worker's lock was never applied.
  Onterris makes the isolation itself a tracked object with a verification gate,
  and shares it with PTW so a permit cannot authorize work on energy that is not
  demonstrably isolated.

- **Primary personas.** Frontline Worker (authorized employee applying locks),
  Supervisor / Team Lead (group lockout leader / isolating authority), Site EHS
  Manager (procedure governance), Maintenance personnel, Contractor (under
  group lockout), Internal/External Auditor.

- **Key entities & data.**
  - `loto_procedure` — id, org_id, site_id, asset_id, machine_name, version, energy_sources[] (type: electrical/mechanical/hydraulic/pneumatic/thermal/chemical/gravity/stored, magnitude, isolation_point, method, stored-energy dissipation step), verification_method, ppe_required, status, approved_by, review_due.
  - `loto_isolation` (an execution) — id, procedure_id, asset_id, initiated_by, isolating_authority, status (`planned|isolating|isolated|verified|work_in_progress|de-isolating|restored`), started_at, verified_at, restored_at, linked_permit_id.
  - `isolation_point_state` — isolation_id, energy_source_id, isolated (bool), lock_applied (bool), tag_applied (bool), stored_energy_dissipated (bool), tester_verified (bool).
  - `lock_assignment` — isolation_id, user_id, lock_id, role (`primary|group_member`), applied_at, removed_at, removal_authorized_by.
  - `group_lockbox` — isolation_id, box_id, keys_secured (bool), members[] (each with personal lock), lead_id.
  - `zero_energy_verification` — isolation_id, method (try-start/voltage-test/pressure-gauge/visual), result, verified_by, verified_at, instrument_ref.
  - Relationships: procedure → isolation execution → per-point states + lock assignments; verified isolation → PTW `isolation_link` precondition; asset links to the plant/asset registry and to MOC (a physical change may invalidate a procedure).

- **Core workflows — state machine.**
  ```
  PLANNED → ISOLATING (notify affected) → ISOLATED (each point locked+tagged)
    → stored-energy dissipation → ZERO_ENERGY_VERIFICATION
    → VERIFIED → WORK_IN_PROGRESS (feeds PTW interlock)
    → DE-ISOLATING (each owner removes own lock; group lockbox opened last)
    → RESTORED (notify, restart authorized)
  ```
  1. **Select procedure** for the asset; if none exists or the asset changed via
     MOC, the isolation is blocked until a current procedure is approved.
  2. **Isolate** each energy source per the procedure; apply lock + tag; record
     stored-energy dissipation (capacitors, accumulators, suspended loads,
     residual pressure/heat) — a frequently-fatal omission the system checks off
     explicitly.
  3. **Group lockout**: each member applies a *personal* lock to the lockbox;
     the isolation cannot reach VERIFIED until every listed member's lock is on;
     no one but the owner can remove their lock (removal-by-others requires a
     documented lost-lock procedure with named authority).
  4. **Zero-energy verification** — mandatory try/test step with method and, where
     applicable, instrument reference. **No permit interlock clears without it.**
  5. **Work** proceeds under the linked permit; the isolation state is visible to
     PTW.
  6. **De-isolate & restore** — reverse order; each member removes only their own
     lock; system confirms all locks removed before restart is authorized;
     affected personnel notified.

- **User stories.**

  `US-LOTO-01 — As a Frontline Worker, I want to execute a machine-specific isolation by following its approved procedure on my device, checking off each energy source, so that I don't miss a stored-energy hazard from memory.`
  - The procedure lists every energy source with its isolation point and method.
  - Stored-energy dissipation is an explicit, required check per source.
  - The isolation cannot be marked isolated until every listed point is locked and tagged.

  `US-LOTO-02 — As a Supervisor / Team Lead leading a group lockout, I want the isolation to stay unverified until every crew member's personal lock is on the lockbox, so that no one can be working while the machine is energizable.`
  - Each member is listed and must confirm their own lock applied.
  - VERIFIED state is blocked until all member locks are recorded on.
  - Removing another person's lock requires a documented lost-lock authority and is logged as an exception.

  `US-LOTO-03 — As a Frontline Worker, I want zero-energy verification to be a mandatory, recorded step before work starts, so that "isolated" always means "tested and proven dead," not "switch flipped."`
  - Verification records method (try-start / voltage / pressure) and result.
  - Instrument reference is captured where an instrument is used.
  - The linked permit's isolation interlock does not clear until verification passes.

  `US-LOTO-04 — As a Site EHS Manager, I want LOTO procedures versioned and tied to their asset, and invalidated when the asset changes, so that no one isolates a modified machine using a stale procedure.`
  - Procedures are versioned with review-due dates and approval signatures.
  - An approved MOC affecting the asset flags the procedure for re-review and can block isolations against the old version.
  - Procedure history is auditable.

  `US-LOTO-05 — As a Supervisor / Team Lead, I want the LOTO isolation to hand a verified state directly to the Permit-to-Work system, so that a confined-space or line-break permit physically cannot be authorized on unisolated energy.`
  - A verified isolation satisfies the permit's `isolation_link` precondition automatically.
  - Loss of isolation (a lock removed, verification expired) reflects back to the permit and can suspend it.
  - The permit shows which isolation it depends on and its live state.

  `US-LOTO-06 — As an Internal/External Auditor, I want the complete isolation record — who locked what, verification results, and de-isolation order — preserved immutably, so that I can confirm energy control was real, not paper.`
  - Every lock application/removal is time-stamped with the person and authority.
  - Verification method, result, and instrument are retained.
  - Any lost-lock removal or deviation is preserved with justification.

- **AI opportunities.**
  - **Procedure drafting** from asset/equipment data — proposes a candidate
    isolation-point list and stored-energy checklist for engineer review; never
    self-approves a procedure that will control lethal energy.
  - **Stored-energy reminder** — flags energy types commonly missed for a given
    machine class (capacitive, hydraulic accumulators, gravity) for human
    verification.
  - **Guardrail.** AI drafts and reminds; a qualified person authorizes every
    procedure and every isolation. No AI output ever satisfies the verification
    step or clears a permit interlock.

- **Key integrations.** PTW (isolation as interlock); Asset/plant registry; MOC
  (change invalidates procedures); Training/Competency (authorized-employee
  status); Maintenance/CMMS work orders; incident module (LOTO breach → incident).

- **KPIs / metrics.**
  - *Leading:* % isolations with recorded zero-energy verification; group-lockout
    completeness (all member locks on before work); procedures overdue for review;
    stored-energy check completion rate.
  - *Lagging:* energy-related incidents/near-misses during maintenance; lost-lock
    exceptions; restart-without-all-locks-removed events (should be zero).

- **Regulatory drivers** *(illustrative, not legal advice).* OSHA Control of
  Hazardous Energy (LOTO) 29 CFR 1910.147; Electrical 29 CFR 1910.333;
  ANSI/ASSP Z244.1 (energy control lifecycle); machinery isolation under ISO
  45001 §8.1.2.

- **Provocations & open questions.**
  1. Group lockout integrity depends on every physical lock matching a digital
     record. How do we prevent the digital and physical states from silently
     diverging (a lock on a box that the system doesn't know about, or vice versa)?
  2. Should Onterris integrate with smart lockboxes / RFID locks to close the
     physical-digital gap, and what's the failure mode if that hardware is offline?
  3. The lost-lock procedure is the most dangerous exception in LOTO. How do we
     make it *hard enough* to prevent casual lock removal but not so hard that
     workers bypass the system entirely?
  4. When an MOC invalidates a procedure mid-shift, what happens to an isolation
     already in progress under the old version?

---

## Module: Management of Change (MOC)

- **One-liner.** A structured, risk-gated review process ensuring that any change
  — process, equipment, facility, personnel, procedural, or temporary — is
  assessed for its EHS impact, approved by the right authorities, and propagated
  to every dependent record (assessments, procedures, permits, training) before
  it goes live.

- **Why it matters.** A disproportionate share of major accidents trace to
  *unmanaged change*: a "temporary" bypass never removed, a substituted chemical
  no one re-assessed, a modified vessel isolated by a stale LOTO procedure, a key
  competent person who left without succession. MOC is where risk *creeps in*.
  Onterris's differentiator is **propagation**: an approved change doesn't just
  get filed — it actively flags every downstream record it invalidates.

- **Primary personas.** Site EHS Manager, Site/Plant Manager (approves),
  Industrial Hygienist / Environmental Manager (impact review), Procurement /
  Chemical Approver (substitutions), Supervisor (originates), Corporate EHS
  Director (governance), Legal/Compliance Counsel (regulatory-trigger review).

- **Key entities & data.**
  - `moc` — id, org_id, site_id, title, change_type (`process|equipment|facility|chemical|procedural|personnel|organizational`), is_temporary (bool), temporary_expiry, description, driver, requested_by, status, risk_level, approved_by, implemented_at.
  - `moc_impact_review` — id, moc_id, discipline (safety/health/environmental/process/legal), reviewer_id, findings, new_hazards_identified (bool), decision, signed_at.
  - `moc_action` — id, moc_id, action (pre-startup requirement), owner, due, status. *(Pre-Startup Safety Review checklist items.)*
  - `moc_affected_record` — moc_id, record_type (`risk_assessment|loto_procedure|permit_template|training_req|obligation|sop|emergency_plan`), record_id, action_required (`re-review|update|retire|create`), status. *(The propagation table.)*
  - `moc_pssr` — pre-startup safety review sign-off gate (all actions complete, all affected records reconciled).
  - `temporary_change_register` — active temporary changes with expiry and reversion owner.
  - Relationships: MOC → impact reviews (multi-discipline) → actions (PSSR) → affected records across the whole platform; a chemical MOC links to Chemical/SDS; personnel MOC links to Competency; temporary MOC drives an expiry watchdog.

- **Core workflows.**
  1. **Initiate** — originator describes the change, type, and whether temporary;
     system suggests a risk level and required review disciplines.
  2. **Screen** — EHS Manager confirms scope; trivial/like-for-like replacements
     can follow a fast track, substantive changes trigger full review.
  3. **Impact review** (parallel, multi-discipline) — safety, health,
     environmental, and (if flagged) legal reviewers assess. New hazards spawn or
     revise risk assessments. Regulatory triggers (new emission, new listed
     chemical) create obligation-applicability tasks (module 6).
  4. **Approve** — authority level scales with risk; temporary changes get an
     explicit expiry and reversion owner.
  5. **Pre-Startup Safety Review (PSSR)** — change cannot go live until all
     actions are complete and all `moc_affected_record`s are reconciled
     (assessments re-reviewed, LOTO procedures updated, permits/templates
     adjusted, training delivered).
  6. **Implement & close** — go-live recorded; for temporary changes a watchdog
     escalates as expiry approaches and blocks silent permanence.

- **User stories.**

  `US-MOC-01 — As a Supervisor, I want to raise a management-of-change request and have the system tell me which review disciplines and approvals it needs, so that changes aren't made informally or under-reviewed.`
  - Selecting change type and scope proposes the required reviewer disciplines and approval level.
  - Temporary changes require an expiry date and a named reversion owner at creation.
  - The originator cannot self-approve a substantive change.

  `US-MOC-02 — As a Site EHS Manager, I want an approved change to automatically flag every risk assessment, LOTO procedure, permit template, and training requirement it affects, so that nothing downstream is left running on stale assumptions.`
  - The affected-records list is generated from the change's scope and dependencies.
  - Each affected record shows the required action (re-review / update / retire / create) and its status.
  - PSSR sign-off is blocked until every affected record is reconciled.

  `US-MOC-03 — As a Site/Plant Manager, I want a Pre-Startup Safety Review gate that blocks go-live until all actions and reconciliations are complete, so that changes never start up with open safety items.`
  - The change cannot move to "implemented" while any PSSR action or affected-record reconciliation is open.
  - The gate shows exactly what is outstanding and who owns it.
  - Sign-off captures the authorizing manager's signature and timestamp.

  `US-MOC-04 — As a Site EHS Manager, I want temporary changes tracked with an expiry watchdog, so that a "temporary" bypass or override cannot quietly become permanent.`
  - Active temporary changes appear in a register with expiry and reversion owner.
  - The system escalates as expiry nears and flags any temporary change past expiry as an overdue risk.
  - Making a temporary change permanent requires a new, full MOC — not a silent extension.

  `US-MOC-05 — As Legal/Compliance Counsel, I want changes that may trigger a new regulatory obligation routed to me for review, so that a process or chemical change doesn't silently create an unmet legal requirement.`
  - Change types with regulatory-trigger potential (new emission source, new listed substance, new process hazard) route a legal-review task.
  - An identified new obligation creates an applicability-determination task in the obligations register.
  - The legal review is preserved as part of the MOC record.

- **AI opportunities.**
  - **Impact-scope suggestion** — proposes the likely affected records and
    review disciplines from the change description and the platform's dependency
    graph (advisory; humans confirm the propagation set).
  - **Similar-change retrieval** — surfaces past MOCs of the same type and their
    outcomes/lessons.
  - **Temporary-change nudge** — summarizes aging temporary changes for review.
  - **Guardrail.** AI proposes scope and surfaces precedent; it does not approve
    changes, does not clear PSSR, and does not determine regulatory applicability
    (that routes to a human via verified obligations only).

- **Key integrations.** Risk Assessment, LOTO, PTW, Training/Competency,
  Chemical/SDS, Obligations register, Emergency plans, Asset registry — MOC is
  the hub that touches nearly everything.

- **KPIs / metrics.**
  - *Leading:* % changes going through MOC (vs. discovered informal changes);
    PSSR completeness at go-live; overdue temporary changes; affected-record
    reconciliation lead time.
  - *Lagging:* incidents traced to unmanaged/under-reviewed change; temporary
    changes that became permanent without re-review.

- **Regulatory drivers** *(illustrative, not legal advice).* OSHA PSM Management
  of Change 29 CFR 1910.119(l) and PSSR 1910.119(i); EPA RMP 40 CFR 68; Seveso
  III change provisions; ISO 45001 §8.1.3 (management of change); ISO 14001
  change considerations.

- **Provocations & open questions.**
  1. How do we catch the change that *never enters* MOC — the informal field
     modification? Can incident investigation and inspection findings feed back a
     "this was an unmanaged change" signal?
  2. Where is the line between a fast-track like-for-like replacement and a
     substantive change, and who is accountable if a fast-track was miscategorized?
  3. Personnel/organizational MOC (loss of a sole competent person) is the most
     neglected change type. How do we make competency-gap changes as rigorous as
     equipment changes without becoming HR surveillance?
  4. Propagation is only as good as the dependency graph. How do we keep it
     complete as the platform's data grows, and expose where it might be blind?

---

## Module: Audits & Inspections

- **One-liner.** A unified framework for planned inspections, self-assessments,
  layered process audits (LPA), and corporate/compliance audits — with
  configurable checklists, scoring, evidence capture, and every finding a
  first-class object that links directly to a CAPA.

- **Why it matters.** Audits and inspections are how an organization *verifies*
  that its controls actually work — the counterweight to paper compliance. Their
  value collapses if findings die in a report. Onterris's differentiators:
  **finding→CAPA continuity** (no re-keying, preserved parent link),
  **evidence integrity** (photos, timestamps, geotags that stand up to
  challenge), and **layered cadence** (frontline LPA to corporate audit sharing
  one finding model).

- **Primary personas.** Frontline Worker & Supervisor (self-assessment, LPA),
  Site EHS Manager (planned inspection program), Internal/External Auditor
  (formal audits), Corporate EHS Director (corporate audit, cross-site scoring),
  Site/Plant Manager (accountable for site score), Safety Committee (walkthroughs).

- **Key entities & data.**
  - `audit_template` — id, org_id, type (`planned_inspection|self_assessment|LPA|corporate_audit|compliance_audit|behavioral_observation`), title, version, scoring_model (`weighted|pass_fail|maturity|percentage`), sections[], is_published.
  - `audit_question` — id, section_id, text, response_type (yes/no/NA, scale, numeric, evidence-required), weight, guidance, linked_obligation_id (optional → compliance audits), critical (bool — a "no" auto-fails).
  - `audit` (an execution) — id, template_id, site_id, area/asset scope, auditor_id, scheduled_for, status (`scheduled|in_progress|submitted|reviewed|closed`), started_at, submitted_at, score, band.
  - `audit_response` — id, audit_id, question_id, answer, score_contribution, note, na_reason.
  - `finding` — id, audit_id (or standalone), response_id, severity, category, description, evidence[] (photo/doc/geotag/timestamp), status (`open|capa_linked|resolved|verified`), due, owner_id, repeat_of (prior finding link).
  - `finding_capa_link` — finding_id, capa_id (→ module 01), created_at, created_by. *(Preserved lineage; the CAPA carries its originating finding.)*
  - `audit_schedule` — recurring program: template, frequency, responsible role, coverage targets.
  - `evidence_asset` — content-hash, captured_by, captured_at, geo, device, immutable. *(Integrity: hashed at capture, tamper-evident.)*
  - Relationships: template → questions → responses → findings → CAPA (module 01); compliance-audit questions link to `obligation`s (module 6); findings can be `repeat_of` prior findings (systemic signal).

- **Core workflows.**
  1. **Design** — build/version a template; set scoring model and critical
     questions; compliance templates map questions to obligations.
  2. **Schedule** — program planned inspections and LPA cadence; assign
     responsible roles; track coverage.
  3. **Conduct** (mobile-first, offline-tolerant) — auditor answers questions,
     captures evidence at point of observation (photo auto-hashed + timestamped +
     geotagged); a "no" on a critical question forces a finding.
  4. **Score** — engine computes weighted/percentage/maturity score and band;
     critical fails cap the score regardless of the rest.
  5. **Findings & CAPA** — each finding is created as an object; one action turns
     it into a CAPA in module 01 with the parent finding preserved. Repeat
     findings are auto-linked to prior occurrences.
  6. **Review & close** — reviewer validates; audit is closed immutable; findings
     remain tracked to verification independent of audit closure.
  7. **Verify** — closed CAPA feeds finding verification; effectiveness checked.

- **User stories.**

  `US-AUD-01 — As a Site EHS Manager, I want to build and version scored audit templates with weighted and critical questions, so that our inspections are consistent, comparable over time, and can't be quietly gamed by editing the checklist.`
  - Templates support weighted, pass/fail, and maturity scoring models.
  - Critical questions auto-fail (cap the score) when answered negatively.
  - Template edits create a new version; past audits retain the version they were run on.

  `US-INSP-02 — As a Supervisor / Team Lead, I want to run a planned inspection on my phone and capture a photo of a deficiency on the spot, so that evidence is tied to the finding at the moment and place it was observed.`
  - Inspections work offline and sync later without losing captures.
  - Photos are timestamped, geotagged, and content-hashed at capture.
  - A negative response can require evidence before the inspection can be submitted.

  `US-INSP-03 — As a Frontline Worker, I want to complete quick layered-process-audit checks on my own area, so that verification of controls is continuous and owned by the people closest to the work.`
  - LPA checklists are short, role-appropriate, and fast to complete.
  - Missed LPA cycles are visible to the Supervisor for coverage.
  - A failed check routes to the Supervisor and can open a finding.

  `US-AUD-04 — As an Internal/External Auditor, I want every finding to become a tracked CAPA with the originating finding preserved, so that corrective actions are never lost between the audit report and the fix.`
  - One action converts a finding into a CAPA in the incident/CAPA module.
  - The CAPA retains a permanent link to its originating finding and audit.
  - A finding cannot be marked resolved until its linked CAPA is verified effective.

  `US-AUD-05 — As a Corporate EHS Director, I want to run standardized corporate audits across sites and compare scores and repeat findings, so that I can see which sites are drifting and which findings are systemic across the enterprise.`
  - A published corporate template runs identically at every site.
  - A cross-site view compares scores, bands, and open findings over time.
  - Repeat findings (same finding recurring across audits/sites) are surfaced as systemic risks.

  `US-AUD-06 — As an Internal/External Auditor, I want audit records and their evidence to be tamper-evident and immutable after submission, so that the audit can be trusted as a true record and nothing was edited after the fact.`
  - Submitted audits lock; any post-submission correction is a versioned, logged addendum, never a silent edit.
  - Evidence content hashes let anyone verify a photo wasn't swapped.
  - Auditor access and any evidence export are logged.

  `US-AUD-07 — As a Site/Plant Manager, I want a live view of my site's open findings by severity, age, and owner, so that I'm accountable for closure and nothing overdue is invisible to me.`
  - A site dashboard ranks open findings by severity and age.
  - Overdue findings escalate to the manager automatically.
  - Drill-down reaches the finding, its evidence, and its CAPA status.

  `US-INSP-08 — As a Safety Committee / Worker Representative, I want to record joint safety walkthroughs and see that our raised findings are actioned, so that worker-identified hazards are demonstrably closed, not ignored.`
  - Committee walkthroughs use a shared template and capture findings like any audit.
  - Committee members can see the status of findings they raised through to closure.
  - Findings raised by workers are visible in the same tracked pipeline as management audits.

- **AI opportunities.**
  - **Finding drafting from a photo + note** — proposes a clear finding
    description and suggested severity/category for auditor confirmation.
  - **Repeat/systemic detection** — clusters similar findings across audits and
    sites to reveal systemic issues a single audit misses.
  - **Evidence completeness prompt** — flags negative responses lacking required
    evidence before submission.
  - **Compliance-audit assist** — for compliance templates, surfaces the linked
    *verified* obligation text next to the question (retrieval only).
  - **Guardrail.** AI drafts findings and clusters patterns; a human sets final
    severity and closes findings. It never scores an audit as pass, never
    fabricates evidence, and any regulatory text shown comes from
    `source_verified` obligations/citations with links — never asserted.

- **Key integrations.** Incident/CAPA (module 01 — finding→CAPA); Obligations
  register (compliance audits map questions→obligations, results→evidence);
  Risk Assessment (audit findings can trigger reassessment); Training (audit of
  competency); BI for cross-site scoring; document management for evidence.

- **KPIs / metrics.**
  - *Leading:* audit/inspection schedule adherence; LPA completion rate; average
    finding closure time; % findings with evidence; coverage of high-risk areas.
  - *Lagging:* repeat-finding rate (systemic drift); overdue findings; audit
    score trend; correlation between low audit scores and subsequent incidents.

- **Regulatory drivers** *(illustrative, not legal advice).* ISO 45001 §9.2
  (internal audit) & §9.1 (monitoring/measurement); ISO 14001 §9.2; OSHA
  program-audit expectations under PSM 1910.119(o) (compliance audits every 3
  years); IATF 16949 / VDA 6.3 lineage for LPA; ISO 19011 (auditing guidance).

- **Provocations & open questions.**
  1. If audit scores are used for site rankings or bonuses, they will be gamed.
     How does Onterris preserve the *honesty* of an audit — and should scores ever
     be tied to compensation at all?
  2. Evidence integrity is a strong claim. What is our actual tamper-evidence
     model — content hashing at capture, chain of custody, and can a determined
     insider still defeat it?
  3. A finding that never becomes a CAPA is the failure mode of every audit tool.
     Should Onterris make finding→CAPA *automatic* for above-threshold severities,
     removing the human step that gets skipped?
  4. Repeat findings are the most valuable signal and the most embarrassing.
     How do we surface them to leadership without teams learning to re-word
     findings to dodge the "repeat" match?

---

## Module: Regulatory & Legal Register / Obligations Management

- **One-liner.** The authoritative library of legal and regulatory obligations
  applicable to the organization — with human-determined applicability, derived
  compliance tasks, evidence linkage, a compliance calendar, and periodic
  attestation — built on the **retrieve-don't-invent** citation model so no
  requirement is ever fabricated.

- **Why it matters.** This is the module where AI is most tempting and most
  dangerous. A legal register is a company's formal statement of *"here is what
  the law requires of us, and here is our proof we did it."* An invented citation
  or a wrong applicability call here is the exact error that gets a customer fined
  or shut down (see `docs/AI_SAFETY.md`). Onterris's differentiator is a
  **defensible chain**: verified citation → human applicability determination →
  compliance task → evidence → attestation — every green status clickable down to
  its proof, and every AI touch constrained to *surfacing* verified content, never
  asserting applicability.

- **Primary personas.** Legal/Compliance Counsel (applicability, ownership),
  Site EHS Manager (site obligations & tasks), Environmental Manager (permits,
  emissions obligations), Corporate EHS Director (enterprise register), Site/Plant
  Manager (attests site compliance), Sustainability/ESG Lead (disclosure
  obligations), Internal/External Auditor, System Administrator (citation library
  curation).

- **Key entities & data.**
  - `regulatory_citation` — id, code (e.g. `29 CFR 1910.147`), agency, title, summary (human-written), source_url, source_verified (bool), jurisdiction, effective_date, superseded_by. *(The curated library from `docs/AI_SAFETY.md`; **only `source_verified = true` rows may be surfaced**.)*
  - `obligation` — id, org_id, citation_id, plain_language_requirement, obligation_type (permit/reporting/monitoring/training/recordkeeping/limit), jurisdiction, applicability_status (`under_review|applicable|not_applicable|conditional`), applicability_rationale, determined_by (human), determined_at, owner_id, review_due.
  - `applicability_determination` — id, obligation_id, site_id, decision, rationale, evidence, decided_by, decided_at, signature_id. *(Per-site; the legally load-bearing human judgment — never AI.)*
  - `compliance_task` — id, obligation_id, site_id, description, frequency, next_due, owner_id, status, evidence_required (bool).
  - `compliance_evidence` — id, task_id, obligation_id, type (permit/report/record/training/measurement), document_ref, content_hash, submitted_by, submitted_at, period_covered.
  - `attestation` — id, obligation_id (or bundle), site_id, period, attestor_id, statement, status, signed_at, signature_hash.
  - `compliance_calendar_event` — derived from tasks & obligations; due dates, reporting deadlines, permit renewals.
  - Relationships: citation → obligation → per-site applicability → tasks → evidence → attestation; obligations link to audits (compliance-audit questions), MOC (change creates/retires obligations), permits & training (as fulfillment). Everything RLS-scoped by org and site.

- **Core workflows.**
  1. **Curate citations** — Sys Admin / Counsel maintain the citation library;
     only `source_verified` rows can be referenced. New/changed law enters via
     Regulatory Change Management (module 7).
  2. **Create obligation & determine applicability** — Counsel/EHS create an
     obligation from a verified citation and make a **human** applicability
     determination per site, recording rationale and evidence. AI may *surface
     candidate* obligations but **never decides** applicability.
  3. **Derive tasks** — applicable obligations spawn recurring compliance tasks
     (monitor, report, renew, train) with owners and due dates → compliance
     calendar.
  4. **Fulfill & evidence** — task owners complete tasks and attach evidence
     (content-hashed); status rolls up. A green obligation is always traceable to
     its evidence.
  5. **Attest** — periodic attestation by the accountable manager: a signed
     statement that obligations were met, backed by the evidence chain.
  6. **Review** — obligations carry review-due; regulatory change (module 7) or
     MOC can force re-determination.

- **User stories.**

  `US-REG-01 — As Legal/Compliance Counsel, I want to build the legal register only from verified citations and record a human applicability determination for each obligation per site, so that our register is defensible and never rests on an invented or misapplied rule.`
  - Only `source_verified` citations can be attached to an obligation.
  - Applicability is a required human decision with rationale, evidence, and signature — the system will not auto-set it.
  - Each determination links to the official source URL for the citation.

  `US-OBL-02 — As a Site EHS Manager, I want each applicable obligation to generate the compliance tasks it requires with owners and due dates, so that "we are subject to this rule" turns into scheduled, owned work rather than a line in a spreadsheet.`
  - Applicable obligations derive recurring tasks (monitor/report/renew/train).
  - Each task has an owner, frequency, next-due date, and evidence requirement.
  - Tasks surface in a compliance calendar with lead-time reminders.

  `US-OBL-03 — As an Environmental Manager, I want obligation status to be clickable down to the underlying evidence, so that a "compliant" indicator always means "here is the proof," not "someone said so."`
  - Every green obligation drills to its fulfilling tasks and their evidence.
  - Evidence documents are content-hashed and carry the period they cover.
  - Missing or expired evidence turns the status non-green with the gap named.

  `US-OBL-04 — As a Site/Plant Manager, I want to attest periodically that my site's obligations are met, backed by the evidence chain, so that accountability is explicit and my attestation is defensible.`
  - Attestation presents the obligations, their status, and linked evidence before signing.
  - The signed attestation is immutable with signatory identity and timestamp.
  - Attesting to an obligation with missing evidence requires an explicit exception note.

  `US-REG-05 — As Legal/Compliance Counsel, I want a clear, honest "no matching requirement found" state whenever a search or AI surfaces nothing, so that absence of a match is never mistaken for absence of a legal requirement.`
  - Searches and AI surfacing return an explicit "this does not mean no rule applies — consult a professional" message on empty results, never silence.
  - The system distinguishes "no applicable obligation determined" from "no obligation exists."
  - This framing is enforced everywhere obligations are surfaced, per `docs/AI_SAFETY.md`.

  `US-OBL-06 — As a Corporate EHS Director, I want an enterprise obligations dashboard showing applicability coverage, overdue compliance tasks, and upcoming deadlines across sites, so that I can see enterprise compliance exposure at a glance and drill to any gap.`
  - A rollup shows obligations by status, overdue tasks, and near-term deadlines per site.
  - Drill-down reaches the specific obligation, task, and evidence (RLS-permitting).
  - Sites with undetermined applicability (blind spots) are highlighted, not hidden.

  `US-OBL-07 — As an Internal/External Auditor, I want to trace any obligation from its verified citation through applicability, tasks, evidence, and attestation, so that I can confirm the compliance record is complete and unfabricated.`
  - The full chain (citation→determination→task→evidence→attestation) is viewable as one lineage.
  - Every citation links to its official source; none can be present without `source_verified`.
  - Determinations, evidence, and attestations are immutable with signatures and timestamps.

- **AI opportunities.**
  - **Obligation surfacing (retrieval-only)** — given a site's profile
    (industry, processes, chemicals, jurisdiction), the advisor *retrieves and
    surfaces* candidate obligations from `source_verified` citations for a human
    to evaluate. It presents them as "these standards may apply; confirm with
    your EHS/legal lead," never as a determination.
  - **Plain-language explanation** — drafts a plain-language restatement of a
    verified obligation, preserving the source link, for human editing.
  - **Evidence-gap detection** — flags obligations whose evidence is missing or
    expired.
  - **Guardrails (this is the third rail).**
    - AI **never** sets `applicability_status`, never asserts a deadline or
      penalty as fact, and never emits a citation not present as a
      `source_verified` row.
    - Any generative phrasing is a presentation layer over retrieved rows;
      post-generation, any citation not mapping to a returned citation id is
      dropped/flagged (per `docs/AI_SAFETY.md`).
    - Empty results yield the explicit "do not assume none applies" message.
    - Every surfaced obligation renders code, agency, and official source link.

- **Key integrations.** Regulatory Change Management (module 7 — feeds the
  citation library); Audits (compliance audits evidence obligations); MOC (change
  creates/retires obligations); Permits & Emissions (permit renewals as tasks);
  Training (mandated training as tasks); document management (evidence); calendar
  systems; the Compliance Advisor feature (`web/src/app/(app)/advisor/`).

- **KPIs / metrics.**
  - *Leading:* % obligations with a current applicability determination; compliance
    task on-time rate; evidence completeness; attestation timeliness; citation
    library `source_verified` coverage.
  - *Lagging:* missed regulatory deadlines; notices of violation / findings from
    external regulators; obligations discovered *after* an inspection (register
    blind spots).

- **Regulatory drivers** *(illustrative, not legal advice).* The register itself
  is meta over all applicable law — e.g. OSHA (29 CFR 1910/1926), EPA (Clean Air
  Act, RCRA, EPCRA/TRI), state and local codes, EU directives, ISO 45001 §6.1.3 &
  ISO 14001 §6.1.3 (determination of legal & other requirements and their
  evaluation of compliance).

- **Provocations & open questions.**
  1. The applicability determination is a legal judgment we deliberately keep
     human. But under-resourced sites will be tempted to rubber-stamp AI
     suggestions. How do we make the human step *meaningfully* human and not a
     one-click accept of the model's list?
  2. Who owns the accuracy of the `source_verified` citation library, how often is
     it re-verified, and what is our liability posture if a verified row goes
     stale after a law changes?
  3. Should Onterris ever show a *confidence* on AI-surfaced candidate obligations,
     given that any number risks being read as an applicability probability?
  4. "Absence of a match ≠ absence of a requirement" is the safe empty state. But
     it's also unsatisfying. Is there an honest way to help users find their blind
     spots without implying the register is complete?
  5. Multi-jurisdiction operations mean conflicting obligations. How does the
     register represent "the stricter of two rules applies" without inventing a
     synthesized requirement no regulator actually wrote?

---

## Module: Regulatory Change Management & Watch

- **One-liner.** The controlled pipeline by which changes in law and standards
  enter Onterris — from monitored regulatory feeds through human impact
  assessment to a governed update of the citation library and obligations
  register — so the register stays current without ever importing unverified law.

- **Why it matters.** A legal register is only defensible if it is *current*.
  Regulations change constantly; the failure mode is a register frozen at
  implementation. But the opposite failure — auto-ingesting an AI's summary of a
  "new rule" that misstates or hallucinates the change — is worse. This module is
  the **gated on-ramp** that keeps the citation library fresh *and* verified.

- **Primary personas.** Legal/Compliance Counsel (impact assessment, verification),
  System Administrator (feed & library management), Corporate EHS Director
  (enterprise impact), Environmental Manager, Site EHS Manager (site impact).

- **Key entities & data.**
  - `regulatory_feed` — id, source (agency RSS, gazette, subscription service),
    jurisdiction, topic_tags, last_polled.
  - `regulatory_change_item` — id, feed_id, headline, summary_raw, source_url,
    published_at, status (`new|triaged|assessing|verified|integrated|dismissed`),
    relevance, assigned_to.
  - `change_impact_assessment` — id, change_item_id, affected_obligations[],
    affected_citations[], affected_sites[], required_actions, assessed_by,
    decision (`update_library|new_obligation|no_action|monitor`), assessed_at.
  - `citation_change` — links a verified change to a `regulatory_citation`
    create/update/supersede action; requires human verification before the row is
    `source_verified`.
  - Relationships: change item → impact assessment → citation library update
    (module 6) → obligation re-determination → new/updated compliance tasks;
    feeds MOC when a change requires operational change.

- **Core workflows.**
  1. **Monitor** — feeds/subscriptions poll for changes matching the org's
     jurisdictions and topics; items land as `new`.
  2. **Triage** — Counsel/Admin assess relevance; irrelevant items dismissed with
     reason.
  3. **Impact assessment** (human) — determine which citations, obligations, and
     sites are affected and what must change. AI may *summarize the source* and
     *suggest* affected records, but the assessment and any applicability change
     are human.
  4. **Verify & integrate** — a human verifies the citation against the official
     source before setting `source_verified`; the library and obligations update
     under version control; affected obligations are re-flagged for
     re-determination and attestation.
  5. **Propagate** — operational changes route to MOC; new tasks appear on the
     compliance calendar; affected owners notified.

- **User stories.**

  `US-RCM-01 — As Legal/Compliance Counsel, I want monitored regulatory feeds to surface potential changes relevant to our jurisdictions and topics, so that I learn about a rule change before an inspector does, not after.`
  - Feeds filter by the org's jurisdictions and topic tags.
  - New items are queued for triage with source links.
  - Irrelevant items can be dismissed with a recorded reason for audit.

  `US-RCM-02 — As Legal/Compliance Counsel, I want to run a human impact assessment that identifies affected obligations and sites, so that a regulatory change results in a deliberate, traceable update rather than an automatic one.`
  - The assessment records affected citations, obligations, sites, and required actions.
  - AI-suggested impacts are clearly marked as suggestions requiring confirmation.
  - The decision (update / new obligation / no action / monitor) is signed and dated.

  `US-RCM-03 — As a System Administrator, I want a change to enter the citation library only after a human verifies it against the official source, so that the register never surfaces an unverified or AI-summarized rule as fact.`
  - A citation cannot be set `source_verified` without a recorded human verification and official source URL.
  - Superseded citations are marked and linked to their replacement, not deleted.
  - Library changes are versioned and auditable, with the originating change item linked.

- **AI opportunities.**
  - **Feed triage & summarization** — clusters and summarizes incoming items and
    proposes relevance and likely affected records — always as suggestions.
  - **Change-diff drafting** — drafts a plain-language "what changed" summary from
    the official source for human verification.
  - **Guardrail.** AI never marks a citation `source_verified`, never updates the
    register autonomously, and never asserts the new requirement applies to any
    site. Verification and applicability stay human, grounded in the official
    source. This is the intake side of the same third rail as module 6.

- **Key integrations.** Obligations register (module 6); MOC (operational impact);
  external regulatory-content subscriptions; document management; notification/
  calendar systems.

- **KPIs / metrics.**
  - *Leading:* feed-to-triage latency; impact-assessment turnaround; % relevant
    changes assessed within SLA; citation re-verification currency.
  - *Lagging:* changes discovered *after* an enforcement action; obligations found
    stale on audit; register currency lag (median age of last review).

- **Regulatory drivers** *(illustrative, not legal advice).* ISO 45001 §6.1.3 /
  ISO 14001 §6.1.3 require keeping legal-requirement knowledge current;
  management-system standards' expectation of evaluating compliance as
  requirements change.

- **Provocations & open questions.**
  1. Regulatory feeds are noisy and incomplete; no feed covers everything. How do
     we make the *coverage gaps* of our monitoring visible so no one assumes
     silence means stability?
  2. What is the right SLA between a rule changing and the register reflecting it,
     and who is accountable for the window in between?
  3. Should AI-summarized changes ever be shown to non-legal users before human
     verification, given the risk they act on a draft summary?

---

## Module: Control Assurance & Risk Intelligence *(adjacent / cross-cutting)*

- **One-liner.** The cross-domain layer that verifies *critical controls* are
  actually in place and effective — tying bowtie barriers, permit interlocks,
  LOTO verifications, audit findings, and obligations into a single line of sight
  from "the hazard we fear" to "the control that stops it" to "the proof it works."

- **Why it matters.** Every module above produces controls, checks, and evidence.
  Without a layer that *connects* them, an organization can pass audits, issue
  permits, and file assessments while a specific critical control silently
  degrades. Critical Control Management (a maturing practice in high-hazard
  industries, e.g. ICMM) says: identify the handful of controls that prevent
  fatalities, and *verify them relentlessly*. Onterris operationalizes this as a
  traceable graph, which is exactly what incumbents can't do because their modules
  are silos.

- **Primary personas.** Site EHS Manager, Corporate EHS Director, Executive
  Leadership / Board (assurance), Site/Plant Manager, Internal/External Auditor,
  Safety Committee.

- **Key entities & data.**
  - `critical_control` — id, org_id, hazard/bowtie barrier link, description,
    control_owner, verification_method, verification_frequency, performance_standard,
    status (`effective|degraded|failed|unverified`).
  - `control_verification` — id, critical_control_id, method, result, verified_by,
    verified_at, evidence_ref, source (`inspection|permit|LOTO|audit|monitoring`).
    *(Verifications are *sourced from* the other modules — a permit gas test, an
    LPA check, an audit response — not re-entered.)*
  - `assurance_view` — rollup of critical-control health by hazard, site, and
    enterprise; MUE (material unwanted event) exposure.
  - Relationships: pulls from Risk Assessment (bowtie barriers flagged critical),
    PTW (interlock satisfaction), LOTO (verifications), Audits (control-focused
    findings), Obligations (control-related legal requirements). It is a *read/link*
    layer, not a new data silo.

- **Core workflows.**
  1. **Designate** — from bowties and high-residual assessments, mark barriers as
     critical controls with a performance standard and verification regime.
  2. **Verify continuously** — verification events are *harvested* from existing
     module activity (a passing gas test verifies the "atmosphere controlled"
     barrier; a passed LPA verifies a guard-in-place barrier).
  3. **Detect degradation** — controls without recent verification, or with failed
     verifications, flip to degraded/failed and escalate.
  4. **Assure** — leadership sees critical-control health mapped to the
     fatalities/MUEs they prevent, with drill-down to evidence.

- **User stories.**

  `US-CTRL-01 — As a Site EHS Manager, I want critical controls verified using evidence already captured in permits, LOTO, and inspections, so that assurance is a by-product of normal work, not a separate reporting burden.`
  - Verification events are harvested from existing module activity, not re-keyed.
  - Each critical control shows its last verification, source, and result.
  - A control with no recent verification flips to `unverified` and escalates.

  `US-CTRL-02 — As Executive Leadership / Board, I want a fatality-focused assurance view showing whether the controls that prevent our worst events are effective, so that governance is based on control health, not lagging injury rates alone.`
  - The view maps critical-control health to the material unwanted events they prevent.
  - Degraded or failed critical controls are surfaced to the top of the board view.
  - Drill-down reaches the underlying evidence (RLS-permitting) so assurance is verifiable, not asserted.

  `US-CTRL-03 — As an Internal/External Auditor, I want to trace a critical control from the bowtie barrier that defines it to the verification evidence that proves it, so that I can test whether stated controls are real and current.`
  - The lineage barrier→control→verification→evidence is viewable end to end.
  - Verification sources (permit/LOTO/audit) are identified and immutable.
  - Gaps (controls designated but never verified) are visible, not hidden.

- **AI opportunities.**
  - **Degradation prediction** — flags critical controls trending toward failure
    from verification patterns and related weak signals (near-misses, overdue
    tasks) — advisory, with the underlying signals shown.
  - **Barrier-to-evidence mapping suggestion** — proposes which existing
    verification activities evidence which barriers, for human confirmation.
  - **Guardrail.** AI highlights and predicts; it does not declare a control
    effective. Control status changes are driven by verification data, not model
    assertion. No regulatory claims except via verified citations.

- **Key integrations.** Every module in this document, plus incident/CAPA
  (module 01 — a critical-control failure is a high-priority signal) and
  monitoring/IoT where controls are instrumented.

- **KPIs / metrics.**
  - *Leading:* % critical controls verified within their frequency; critical-control
    effectiveness rate; time-to-detect a degraded control.
  - *Lagging:* MUEs/serious incidents where a designated critical control had
    failed or was unverified; critical controls that failed on the day of an
    incident.

- **Regulatory drivers** *(illustrative, not legal advice).* ICMM Critical Control
  Management good practice; OSHA PSM mechanical-integrity spirit 1910.119(j);
  ISO 45001 §8.1 hierarchy of controls; energy-industry process-safety frameworks
  (e.g. CCPS risk-based process safety).

- **Provocations & open questions.**
  1. Critical Control Management is only as honest as the *choice* of what counts
     as critical. Who decides, and how do we stop the list from being trimmed to
     what's easy to verify?
  2. Harvesting verifications from other modules is elegant but creates coupling:
     a change in how permits record gas tests could silently break a barrier's
     verification. How do we detect that the assurance layer has gone blind?
  3. A board-level "all controls green" view is powerful and dangerous. What
     prevents it from manufacturing false confidence the way a low TRIR does?

---

## Appendix A — Cross-module interlock map (the safety-critical claim)

```
Risk Assessment ──(task JSA precondition)──▶ Permit-to-Work ◀──(isolation cert)── LOTO
       │                                          │  ▲                                │
       │(critical barriers)                        │  │(SIMOPS: spatial/energy/atmos) │
       ▼                                          ▼  │                                ▼
Control Assurance ◀───(verifications harvested)── Audits/Inspections           Zero-energy
       ▲                                          │                              verification
       │                                          │(finding→CAPA→module 01)
   Obligations ◀──(compliance audit evidence)─────┘
       ▲
   Reg. Change ──(verified citation)──▶ Obligations ──(new obligation)──▶ MOC ──(propagates)──▶ everything
```

The single most important design assertion in this document: **the arrows into
Permit-to-Work are hard interlocks enforced at the data layer, not checklist
items a human eyeballs.** A permit cannot issue without a valid assessment, a
verified isolation, an in-window gas test, and a cleared SIMOPS check. This is
what "system of record" means for safety-critical work, and it is where Onterris
categorically separates from PDF-workflow incumbents.

## Appendix B — The AI third rail, restated

Across every module that touches regulation, one rule holds, per
`docs/AI_SAFETY.md`:

> AI may **surface** verified obligations and **draft** human-reviewed content.
> It may **never assert** that a rule does or does not apply, never emit a
> citation absent from the `source_verified` library, and never state a deadline
> or penalty as fact. Empty results say *"absence of a match ≠ absence of a
> requirement — consult a professional,"* never silence. Safety interlocks
> (PTW/LOTO/SIMOPS) are deterministic code, never model outputs.

*This document is illustrative and does not constitute legal advice. Regulatory
citations are examples; applicability is always a human determination recorded in
the platform.*
