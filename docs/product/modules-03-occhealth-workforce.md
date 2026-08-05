# 03 — Occupational Health & Workforce Safety

> **Onterris** — an enterprise EHS *system of record*. Backbone: Next.js/Node + Postgres with Row-Level Security (RLS). Ethos: **For Planet & Progress.**
>
> This document is a deep first-pass **product specification** for the Occupational Health & Workforce Safety domain. It is a spec, not code. It is deliberately ambitious and opinionated, and it puts the tension between **duty-of-care monitoring** and **worker privacy, dignity, and trust** at the center — because that tension is Onterris's hardest problem and its biggest differentiator.

---

## 0. Domain framing & cross-cutting architecture

### 0.1 What this domain is
Occupational Health & Workforce Safety is the set of programs that keep individual workers healthy and capable at work: their bodies (surveillance, ergonomics, exposure), their competence (training, certification), their protection (PPE), the substances they touch (chemicals/SDS), the outsiders who share their worksite (contractors), and their broader wellbeing (fatigue, mental health). Where prior EHS modules track *events* (incidents) and *the workplace* (inspections, permits), this domain tracks **the person and the person↔hazard relationship over time**.

That makes it the most **privacy-sensitive** domain in the entire platform. A large fraction of its data is **Protected Health Information (PHI)** or otherwise medically confidential. The core architectural stance of Onterris here is:

> **Medical confidentiality is not a feature toggle. It is a structural boundary enforced in the database, above the application, and independent of any UI.**

### 0.2 The Medical Confidentiality Wall (MCW) — a platform primitive

Onterris introduces a first-class concept used by every module below: the **Medical Confidentiality Wall**.

- **Two data planes.** Every occupational-health record is classified into one of two planes:
  - **Clinical plane (PHI):** diagnoses, test results, biological monitoring values, clinical notes, medications, mental-health engagement, genetic/biomarker data. Readable **only** by the *care team* role (Occupational Health Clinician and delegated clinical staff) plus the worker themselves.
  - **Administrative plane (non-PHI):** the *decisions and obligations* that flow from clinical facts, expressed without revealing them — e.g., **fitness-for-duty status** (`fit` / `fit_with_restrictions` / `temporarily_unfit` / `pending`), **restriction descriptors** ("no work at height," "max 10kg lift"), surveillance **due/overdue** flags, and case **status** (open/closed) *without diagnosis*.
- **RLS is the enforcement point, not the app.** Postgres RLS policies gate the clinical plane by a `care_relationship` table (worker ↔ clinician ↔ site ↔ validity window), never by generic `site_manager` or `ehs_manager` roles. A Site EHS Manager querying the clinical tables directly gets **zero rows** — not a 403 in the UI, *zero rows in the database*. The app cannot leak what the database will not return.
- **Derived, minimized fields cross the wall.** A guarded, audited process (the **Wall Crossing**) transforms clinical facts into administrative outcomes. Example: an audiometric standard threshold shift (clinical) becomes, on the admin plane, only "surveillance action required + recordability flag for review by clinician" — the audiogram itself never crosses.
- **Break-glass with teeth.** Emergency access (e.g., Emergency Response Coordinator needing a worker's known exposures/allergies mid-incident) is possible only via an explicit **break-glass** action that (a) is scoped to a minimal field set, (b) is time-boxed, (c) notifies the worker and the clinician, and (d) writes an immutable audit entry that is itself surfaced for review.
- **Purpose binding & minimum necessary.** Every read of clinical data records a *purpose* (`treatment`, `surveillance`, `return_to_work`, `legal_hold`, `worker_access`, `break_glass`). Reads without a lawful purpose are denied. This operationalizes HIPAA "minimum necessary" and GDPR purpose-limitation directly in query context.

### 0.3 Cross-cutting entities (shared by all modules)
- `worker` (person; may be employee or contractor; linked to HRIS but locally authoritative for EHS status)
- `org_unit` / `site` / `location` (hierarchy; drives RLS scoping)
- `role_assignment` (persona ↔ scope ↔ validity window)
- `care_relationship` (the clinical-plane RLS key)
- `job_role` / `position` (drives required training, PPE, surveillance protocols)
- `hazard` and `exposure_agent` (shared with risk/IH; the spine linking person↔hazard)
- `document` (evidence store; SDS, certs, fit-test records; supports retention & legal hold)
- `consent` (versioned, granular, revocable; a first-class object, not a checkbox)
- `audit_event` (append-only; every clinical read/write; every wall crossing; every break-glass)
- `notification` / `task` (the obligation engine: due, overdue, escalation)

### 0.4 Consent & lawful basis as a first-class object
Because so much of this domain is health data, Onterris treats **consent and lawful basis** as structured records, not implicit. Each data category carries a lawful basis (e.g., legal obligation for statutory medical surveillance; explicit consent for voluntary wellbeing programs; vital interests for emergency break-glass). Consent objects are **versioned** (worker re-consents when scope changes), **granular** (a worker can consent to audiometric surveillance but decline a voluntary biobank), and **revocable** (revocation propagates to future processing and is logged). Statutory surveillance that is a legal obligation cannot be "declined" by simply withholding consent — but the *distinction* between mandatory and voluntary is always explicit to the worker.

### 0.5 The nine modules
1. **Occupational Health & Medical Surveillance** (OH)
2. **Injury/Illness Case Management & Return-to-Work** (CASE) — split out from OH for depth
3. **Industrial Hygiene & Exposure Monitoring** (IH)
4. **Ergonomics & MSD Risk** (ERG)
5. **Training, Competency & Certifications** (TRN)
6. **PPE Management** (PPE)
7. **Chemical & Hazardous Materials / SDS Management** (CHEM / SDS)
8. **Contractor & Vendor Safety Management** (CON)
9. **Fatigue, Mental Health & Worker Wellbeing** (WELL)

---

## Module: Occupational Health & Medical Surveillance

- **One-liner:** The clinical spine that determines whether each worker is medically fit for their assigned hazards and keeps statutory and hazard-driven health surveillance on schedule — behind the Medical Confidentiality Wall.

- **Why it matters:** Fitness-for-duty and health surveillance are legal obligations for many roles (respirator users, noise-exposed workers, lead/benzene/silica-exposed workers, drivers, confined-space entrants). Miss a periodic exam and you have an uncontrolled exposure *and* a compliance gap. But the underlying data is the most sensitive the company holds. A single leaked diagnosis destroys worker trust in the entire EHS program — including the honest incident reporting the whole platform depends on. This module is where Onterris either earns worker trust or loses it.

- **Primary personas:** Occupational Health Clinician (primary owner of the clinical plane); Frontline Worker (subject & data-rights holder); Supervisor / Team Lead and Site EHS Manager (administrative-plane consumers: fit status & restrictions only); Industrial Hygienist (defines who needs surveillance based on exposure); Legal/Compliance Counsel; System Administrator; Executive Leadership (aggregate only).

- **Key entities & data:**
  - `surveillance_protocol` — hazard/role-driven exam schedule (agent, frequency, test battery, regulatory citation). *Non-PHI.*
  - `surveillance_enrollment` — worker ↔ protocol ↔ status (due/overdue/complete) ↔ next-due date. *Admin plane; carries no results.*
  - `health_exam` — an encounter. **Clinical plane.** Fields: exam type, date, clinician, and result set.
  - `audiometry_test` — thresholds by frequency/ear, baseline, standard threshold shift (STS) calc. **PHI.**
  - `respirator_medical_eval` — OSHA 1910.134 App-C questionnaire responses, clearance decision. **PHI** (questionnaire); clearance decision is a wall-crossing candidate.
  - `spirometry_test`, `vision_test`, `bloodwork`/`biological_monitoring_result` (e.g., blood lead, urine metabolites). **PHI.**
  - `clinical_note`, `diagnosis`, `medication`, `immunization`. **PHI.**
  - `fitness_determination` — **admin plane, derived:** status enum + restrictions[] + valid-until + issuing clinician. *No diagnosis.* This is the only object most managers ever see.
  - `restriction` — structured work restriction (e.g., `no_work_at_height`, `weight_limit_kg`, `no_night_shift`, `hearing_protection_mandatory`), with validity window.
  - `care_relationship`, `consent`, `audit_event` (shared).
  - **PHI flag:** every field in `health_exam` and its children is tagged `phi=true` at the column level; the ORM/query layer refuses to project PHI columns into any admin-plane view.

- **Core workflows:**
  1. **Protocol assignment.** IH/clinician defines that Job Role X + Exposure Agent Y ⇒ Protocol Z. System auto-enrolls affected workers and computes due dates.
  2. **Surveillance cycle.** Enrollment goes `due` → clinic schedules → worker attends → clinician records results (clinical plane) → clinician issues `fitness_determination` (admin plane) → enrollment `complete`, next-due computed. Overdue enrollments escalate to the clinician and to the Site EHS Manager **as a scheduling obligation only** ("worker X surveillance overdue"), never as a clinical alert.
  3. **Fitness-for-duty for a new assignment.** Supervisor requests clearance for a role/task → task routes to clinic → clinician reviews (may require exam) → issues determination → supervisor sees only `fit`/`fit_with_restrictions`+restrictions.
  4. **Wall Crossing (guarded).** Certain clinical outcomes (STS, positive biological monitoring above action level, loss of clearance) trigger a clinician-reviewed crossing that publishes an *administrative* action or recordability flag without the underlying result.
  5. **Worker data access & correction.** Worker views their own clinical record, downloads it, requests correction, sees the audit log of who accessed it, and manages consents.

- **User stories:**

  `US-OH-01 — As an Occupational Health Clinician, I want to record exam results in a clinical record that ordinary EHS managers physically cannot query, so that workers trust that health data stays confidential.`
  - Clinical tables are gated by RLS on `care_relationship`; a `site_ehs_manager` role returns 0 rows against `health_exam` even via direct SQL.
  - Every clinical read/write writes an `audit_event` with actor, purpose, and field scope.
  - Attempting to render a PHI column in an admin-plane component is a build-time/type-level error, not a runtime check.

  `US-OH-02 — As a Supervisor / Team Lead, I want to see only a worker's fitness status and active restrictions, so that I can assign work safely without ever seeing medical details.`
  - Supervisor view shows enum status + human-readable restrictions + valid-until only.
  - No field, tooltip, export, or API response exposes diagnosis, test values, or reason for restriction.
  - If no valid determination exists for a hazardous task, the UI shows `clearance required` and offers a request action.

  `US-OH-03 — As a Frontline Worker, I want to view my own complete health record, see who has accessed it, and export it, so that I retain agency over my medical data.`
  - Worker sees full clinical plane for themselves, including access log (who/when/purpose).
  - Export is machine-readable and human-readable (GDPR data-portability aligned).
  - Worker can initiate a correction request routed to the clinician; the original is retained with an amendment trail.

  `US-OH-04 — As an Occupational Health Clinician, I want the system to compute audiometric standard threshold shifts against a valid baseline (age-corrected), so that I catch early hearing loss and flag recordability without manual math.`
  - STS is computed per OSHA methodology with optional age correction; baseline revision supported.
  - A confirmed STS produces a *clinician-reviewed* administrative recordability flag routed to recordkeeping — the audiogram never leaves the clinical plane.
  - Worker is notified of a confirmed STS and offered a retest window.

  `US-OH-05 — As an Industrial Hygienist, I want surveillance protocols to auto-enroll workers based on their similar-exposure-group and exposure agents, so that no exposed worker is missed and no unexposed worker is over-surveilled.`
  - Changing a worker's SEG or role recomputes enrollment and due dates.
  - The IH sees enrollment/coverage status (admin plane) but not results.
  - Over-surveillance guard: system flags workers enrolled in protocols for exposures they no longer have.

  `US-OH-06 — As a Legal/Compliance Counsel, I want a defensible, immutable audit trail of every access to health data and every fitness determination, so that we can demonstrate lawful, minimum-necessary processing.`
  - Audit is append-only, tamper-evident (hash-chained), and queryable by worker, actor, purpose, and time.
  - Break-glass events are highlighted and require post-hoc justification review.
  - Retention and legal-hold policies are enforced per record category.

  `US-OH-07 — As an Emergency Response Coordinator, I want time-boxed break-glass access to a worker's critical medical facts during an active emergency, so that responders act on allergies/exposures without a standing right to health data.`
  - Break-glass exposes a minimal predefined field set (allergies, current meds relevant to exposure, blood type if held) — not the full record.
  - Access auto-expires, notifies worker + clinician, and requires a stated emergency reason.
  - A false or abusive break-glass is a flaggable audit event with escalation.

- **AI opportunities:**
  - **Surveillance scheduling optimization** (admin plane): predict no-show risk and recommend clinic slot batching; purely logistical, no clinical inference.
  - **Clinician decision *support*, never decision *making*:** surface relevant prior results, guideline reminders, and drug-interaction/exposure-interaction references *within the clinical plane, to the clinician only*. Every AI output is advisory, cites its source, and is logged.
  - **De-identification assistant** for aggregate reporting: generate cohort statistics with automatic small-cell suppression (k-anonymity) so no individual is re-identifiable.
  - **Guardrails:** No AI writes a fitness determination. No AI-generated diagnosis. No clinical model output ever crosses the wall to managers. Models touching PHI are documented, access-logged, and never used to train shared/global models. Worker-facing explanations for any AI-influenced surveillance timing are available on request.

- **Key integrations:** HRIS (worker roster, role, employment status — *inbound*; no health data flows back); occupational-clinic / EHR systems (HL7 FHIR for exam results into the clinical plane); reference laboratories (biological monitoring results via secure lab interface); audiometry/spirometry device output; national/state recordkeeping (recordability flags only); scheduling/calendar systems (appointment logistics, no clinical content).

- **KPIs / metrics:**
  - *Leading:* surveillance on-time completion %, overdue enrollments (aging buckets), clearance turnaround time, consent coverage %, break-glass rate.
  - *Lagging:* confirmed STS rate, biological-monitoring exceedances, count of restrictions by category (aggregated, suppressed), audit exceptions.
  - *Trust proxies:* worker self-service access rate, correction requests resolved, zero unauthorized-access incidents.

- **Regulatory drivers (illustrative, not legal advice):** HIPAA (US PHI handling); GDPR Art. 9 special-category data + Art. 15/16/17 rights; OSHA 1910.95 (hearing conservation), 1910.134 (respirator medical evaluation), 1910.1025/.1027/.1053 (lead/cadmium/silica surveillance), 1910.1020 (access to medical records); ADA (limits on medical inquiry; confidentiality of medical files); GINA (genetic info); local occupational-health statutes.

- **Provocations & open questions:**
  1. If RLS makes health data structurally invisible to EHS managers, how do we prove *coverage* without ever proving *content* — and is "your worker is overdue" itself a privacy leak in a small team?
  2. A fitness restriction ("no night shift") can imply a diagnosis (pregnancy, epilepsy, cardiac). How do we prevent restriction descriptors from becoming a back-channel that reconstructs the medical fact behind the wall?
  3. Should a worker be able to *decline* a fitness determination being shared with their supervisor even when that blocks a hazardous assignment — i.e., trade the job for privacy?
  4. Break-glass saves lives but can be abused. What is the right friction: notify-after, approve-before, or dual-control — and does approve-before cost lives in a real emergency?
  5. When surveillance detects an occupational disease with a long latency (e.g., early silicosis), who owns the duty to warn, retrain, or reassign — and on what timeline does the worker's right-to-know beat the employer's liability calculus?

---

## Module: Injury/Illness Case Management & Return-to-Work

- **One-liner:** The longitudinal case file that manages a worker from injury or occupational illness through treatment, restricted/modified duty, and return to work — coordinating clinical facts (walled) with operational accommodations (open).

- **Why it matters:** A recordable injury is not an event, it's a *trajectory*. Poor return-to-work management drives lost-time days, re-injury, disability costs, and workers' comp litigation. But the case file is the most explosive privacy object in the platform: it fuses medical treatment detail with employment decisions. Onterris must let operations manage *accommodations and duty* without letting them read *diagnoses and prognoses*.

- **Primary personas:** Occupational Health Clinician / Case Manager; Frontline Worker (injured party); Supervisor / Team Lead (modified-duty host); Site EHS Manager (recordkeeping, cost); Legal/Compliance Counsel; HR (via HRIS boundary); Executive Leadership (aggregate cost/lost-time).

- **Key entities & data:**
  - `case_file` — links to the originating `incident` (from the incident module) and the `worker`. Has a **clinical section (PHI)** and an **administrative section (non-PHI)**.
  - `clinical_encounter`, `treatment_plan`, `prognosis`, `work_capacity_evaluation`. **PHI.**
  - `work_restriction` (structured, admin plane — the crossing point); `modified_duty_assignment` (job/tasks/hours; admin plane); `rtw_plan` (milestones, graduated hours; admin plane, references restrictions not diagnoses).
  - `case_status` (admin plane): `open` → `treatment` → `modified_duty` → `full_duty` → `closed` (or `permanent_restriction`, `separation`).
  - `absence_record` (lost-time days — admin plane, but reason category minimized).
  - `cost_record` (medical/indemnity — access-controlled to case manager, legal, finance).
  - `consent` for information-sharing with third parties (insurers, treating physicians).

- **Core workflows:**
  1. **Case open.** A recordable injury/illness spawns a case file from the incident. Clinical intake by the clinician; admin shell visible to case owner.
  2. **Treatment & capacity.** Clinician records encounters and issues a **work capacity evaluation** → crossing produces admin-plane `work_restriction`s (what the worker *can* do), never the injury detail.
  3. **Modified-duty matching.** System matches restrictions against available modified-duty tasks at the site; supervisor accepts a host assignment. Worker consents to the plan.
  4. **Graduated RTW.** `rtw_plan` steps hours/tasks up over time against restriction reviews; each step gated by clinician sign-off.
  5. **Closure.** Case closes to full duty, permanent restriction (triggers reassignment workflow), or separation (legal review). Retention & legal hold applied.

- **User stories:**

  `US-CASE-01 — As an Occupational Health Clinician, I want to translate a clinical work-capacity evaluation into structured, non-diagnostic restrictions, so that operations can host modified duty without learning the injury.`
  - Crossing publishes only capability restrictions + validity; source encounter stays PHI.
  - Restrictions use a controlled vocabulary that is deliberately capability-based, not injury-based.
  - Worker previews and consents to what crosses the wall before it is shared.

  `US-CASE-02 — As a Supervisor / Team Lead, I want to find suitable modified-duty tasks that fit a worker's restrictions, so that they stay productively at work during recovery.`
  - System suggests tasks whose physical demands satisfy all active restrictions.
  - Supervisor never sees why the restriction exists; only the restriction and expiry.
  - Assignment requires worker consent and generates an auditable modified-duty record.

  `US-CASE-03 — As a Frontline Worker, I want to see my own return-to-work plan, upcoming reviews, and what my supervisor can and cannot see, so that I feel in control of my recovery.`
  - Worker sees full plan, next milestone, and an explicit "what your supervisor sees" panel.
  - Worker can flag a mismatch (e.g., being assigned tasks that violate a restriction).
  - Worker can withdraw consent for optional third-party sharing.

  `US-CASE-04 — As a Site EHS Manager, I want lost-time and case-status tracking without clinical detail, so that I can manage recordkeeping and cost while respecting the wall.`
  - Manager sees status, lost-time days, restriction category counts — no diagnosis, no encounter notes.
  - Recordability and lost-time classification are consistent with the incident module.
  - Aggregate cost/lost-time dashboards apply small-cell suppression.

  `US-CASE-05 — As a Legal/Compliance Counsel, I want to place a legal hold on a case file and control third-party disclosures, so that we meet litigation and workers'-comp obligations defensibly.`
  - Legal hold freezes retention/deletion across clinical and admin sections.
  - Each third-party disclosure records recipient, scope, lawful basis, and consent reference.
  - Disclosure of PHI to non-clinical internal parties is blocked absent explicit lawful basis.

- **AI opportunities:** modified-duty task matching from a restriction↔task-demand ontology (admin plane, explainable); RTW milestone drafting suggestions for the clinician (advisory); re-injury risk flags based on *administrative* patterns (early full-duty return, prior same-body-region cases) with guardrails to avoid clinical inference leaking to managers. **Guardrail:** no AI recommendation about hiring, retention, or separation; no automated adverse employment action.

- **Key integrations:** incident module (case origin); HRIS (employment status, leave); workers'-comp carrier/TPA (claims, cost — consented disclosures only); treating-physician networks (FHIR); payroll (modified-duty hours).

- **KPIs / metrics:** lost-time injury frequency, average days to RTW, modified-duty utilization %, re-injury rate, case aging, indemnity+medical cost per case, % cases with documented consent for disclosures.

- **Regulatory drivers (illustrative):** OSHA recordkeeping (1904); ADA (reasonable accommodation, confidentiality); FMLA boundaries; workers'-compensation statutes; HIPAA/GDPR for the clinical section.

- **Provocations & open questions:**
  1. Modified duty keeps injury stats down and workers engaged — but can also pressure hurt people back too soon. How does Onterris surface the *coercion risk* rather than optimize it away?
  2. If restrictions are capability-based to protect privacy, supervisors may unknowingly assign around a hidden limit. Where is the safety cost of privacy, and who owns it?
  3. Should case cost data (which correlates with severity and diagnosis) sit inside or outside the wall — and does finance's need to know defeat the worker's right to confidentiality?
  4. When a permanent restriction ends a worker's ability to do their job, the system holds the facts that will end their employment. What is Onterris's responsibility in *how* that conclusion is reached and contested?

---

## Module: Industrial Hygiene & Exposure Monitoring

- **One-liner:** The quantitative exposure engine — sampling plans, similar-exposure groups, and monitoring results for noise, dust, chemicals, and vibration — that drives who needs surveillance, what PPE is required, and whether exposures are actually controlled.

- **Why it matters:** IH is where "we think it's fine" becomes "here is the 8-hour TWA against the OEL with a 95% upper confidence limit." It is the evidentiary backbone linking hazards to health surveillance and PPE. Exposure data is *personal* (it's measured on people) yet must feed *population* controls — another privacy/utility tension, softer than clinical data but real.

- **Primary personas:** Industrial Hygienist (owner); Occupational Health Clinician (consumes exposure to target surveillance); Site EHS Manager; Frontline Worker (sampled subject); Environmental Manager (source overlap); Safety Committee/Worker Representative; Executive Leadership (exposure risk profile).

- **Key entities & data:**
  - `exposure_agent` (chemical/physical agent; CAS, OEL/TLV/PEL/STEL/ceiling references).
  - `similar_exposure_group` (SEG) — grouping of workers with comparable exposure profiles.
  - `sampling_plan` (agent, SEG, method, strategy, frequency, statistical basis).
  - `sample` — a measurement event. Fields: worker (or area), agent, method, duration, result, LOD/LOQ, lab, QA flags. *Personal sample links to a worker — access-controlled, but not full PHI; exposure ≠ diagnosis.*
  - `exposure_result` — computed TWA/STEL/ceiling; comparison to OEL; **exposure band** (e.g., 0–10%, 10–50%, 50–100%, >100% OEL).
  - `exposure_bank` / `qualitative_exposure_assessment` (COSHH-style banding when no numbers exist).
  - `noise_dosimetry`, `vibration_measurement` (HAV/WBV), `heat_stress_index`.
  - `control_measure` link (ventilation, substitution) and effectiveness over time.

- **Core workflows:**
  1. **Anticipate/recognize.** IH inventories agents per process/area, defines SEGs.
  2. **Plan.** Build a statistically-grounded `sampling_plan` per SEG/agent; schedule sampling.
  3. **Sample & analyze.** Field sampling → lab results ingested → QA → `exposure_result` computed (TWA/STEL, LOD-handling, uncertainty).
  4. **Interpret & band.** Compare to OELs; assign exposure band; decide: acceptable / more monitoring / control needed / surveillance trigger.
  5. **Act & link.** Overexposure triggers control-measure task, PPE requirement change, and surveillance enrollment. Results feed the exposure history that follows each worker for life.

- **User stories:**

  `US-IH-01 — As an Industrial Hygienist, I want to define similar-exposure groups and generate statistically valid sampling plans, so that a handful of samples defends conclusions about a whole group.`
  - SEGs are versioned; membership changes are dated and auditable.
  - Sampling strategy encodes number of samples, confidence targets, and method reference.
  - Plan flags under-sampled SEGs and exposures with high variability.

  `US-IH-02 — As an Industrial Hygienist, I want TWA/STEL and exposure banding computed automatically with proper handling of non-detects and uncertainty, so that interpretation is consistent and defensible.`
  - TWA/STEL computed per method; non-detects handled by a stated rule; UCL reported.
  - Result compared to the applicable OEL (with jurisdiction-aware limit selection).
  - Exposure band assigned with the rationale and inputs retained.

  `US-IH-03 — As an Occupational Health Clinician, I want each worker's cumulative exposure history by agent, so that I target medical surveillance and interpret biological monitoring in context.`
  - Clinician can view a worker's personal exposure timeline (purpose = surveillance, logged).
  - Exposure exceedances above an action level generate a surveillance recommendation.
  - Clinician can correlate exposure with biological monitoring *within* the clinical plane.

  `US-IH-04 — As a Frontline Worker, I want to know my own exposure results and what they mean, so that I can trust that monitoring protects me rather than surveils me.`
  - Worker sees their personal sample results, the OEL, the band, and a plain-language meaning.
  - Worker sees what controls/PPE follow from the result.
  - Worker can request re-sampling or raise a concern to the Safety Committee.

  `US-IH-05 — As a Safety Committee/Worker Representative, I want de-identified SEG-level exposure trends, so that workers have collective visibility into whether controls are working without exposing individuals.`
  - SEG dashboards apply small-cell suppression; no individual is re-identifiable.
  - Trends show band distribution over time and control-measure effectiveness.
  - Committee can flag a SEG for re-assessment.

  `US-IH-06 — As a Site EHS Manager, I want overexposures to automatically create control-improvement actions and update PPE requirements, so that a bad result becomes a tracked correction, not a filed report.`
  - Exceedance opens a corrective action with owner/due date (links to CAPA).
  - PPE hazard assessment for the affected task/SEG is flagged for revision.
  - Surveillance enrollment is triggered where the agent warrants it.

- **AI opportunities:** exposure model *support* — Bayesian estimation for sparse SEGs, prioritizing where to sample next; anomaly detection on lab results (QA); OEL/limit lookup across jurisdictions; qualitative-to-quantitative banding suggestions. **Guardrails:** AI never *lowers* an exposure conclusion below measured data; modeled (vs. measured) exposures are always labeled; interpretation that feeds surveillance requires IH/clinician confirmation.

- **Key integrations:** analytical labs (results/CoC); sampling instruments and dosimeters; real-time/wearable exposure sensors (with consent framing); chemical inventory & SDS (agent hazards); process/area data; national OEL databases.

- **KPIs / metrics:** % SEGs with current valid sampling; % samples >50% and >100% OEL; exposure band distribution trend; time-to-control after exceedance; monitoring plan adherence; control-measure effectiveness.

- **Regulatory drivers (illustrative):** OSHA substance-specific standards (PELs, action levels, monitoring); ACGIH TLVs; noise (1910.95); silica (1910.1053); COSHH (UK); REACH DNELs; EU IOELVs.

- **Provocations & open questions:**
  1. Personal exposure samples are measured *on a named person* but used to characterize a *group*. When does exposure data become de-facto health data that belongs behind the wall?
  2. Wearable real-time exposure sensors could protect workers or become minute-by-minute surveillance. What consent, aggregation, and data-minimization make them protective rather than panoptic?
  3. Exposure banding lets you act without numbers — but also lets you avoid measuring. When does qualitative assessment become a way to not know?
  4. A worker's lifetime cumulative exposure may outlast their employment and predict future disease. Who is the steward of that record after they leave, and does the worker own it?

---

## Module: Ergonomics & MSD Risk

- **One-liner:** Assessment and reduction of musculoskeletal-disorder risk across tasks and workstations, connecting ergonomic exposure to early discomfort reporting and intervention.

- **Why it matters:** MSDs are among the largest categories of lost workdays and are highly preventable with early intervention. Discomfort data is health-adjacent and sensitive: a worker reporting wrist pain should trigger help, not scrutiny of their productivity.

- **Primary personas:** Site EHS Manager / Ergonomist; Frontline Worker; Supervisor / Team Lead; Occupational Health Clinician (when discomfort escalates to a case); Industrial Hygienist (shared task-demand data); EHS Data Analyst.

- **Key entities & data:**
  - `ergonomic_assessment` (task/workstation; method: RULA/REBA/NIOSH lifting eq./Snook tables/Strain Index; scores; risk level).
  - `task_physical_demand` (forces, postures, frequency, duration) — shared with modified-duty matching in CASE.
  - `discomfort_report` — worker-initiated early symptom report. *Health-adjacent; access-limited; escalation to clinician turns it into PHI.*
  - `ergonomic_intervention` (engineering/admin/PPE change) and effectiveness follow-up.
  - `workstation` / `job_role` links.

- **Core workflows:**
  1. **Assess.** Trigger ergonomic assessment (new task, discomfort cluster, periodic). Compute risk scores.
  2. **Prioritize.** Rank tasks by MSD risk × exposed population.
  3. **Intervene.** Assign intervention (hierarchy of controls), track to completion, re-assess to confirm risk reduction.
  4. **Early symptom loop.** Worker files a discomfort report → routed to ergo/clinician per severity → early intervention before it becomes a recordable MSD.

- **User stories:**

  `US-ERG-01 — As a Frontline Worker, I want to report early discomfort easily and privately, so that I get help before an injury without fearing it counts against me.`
  - Discomfort reports are visible to ergo/clinical roles, not to the worker's supervisor by default.
  - Worker chooses whether to attach body-region/symptom detail; minimal path is one tap.
  - Reporting is explicitly framed as help-seeking, with no productivity linkage.

  `US-ERG-02 — As a Site EHS Manager / Ergonomist, I want standardized assessments (RULA/REBA/NIOSH) with auto-scoring, so that risk ranking is consistent and defensible.`
  - Method-appropriate scoring with inputs retained; risk level derived.
  - Assessments link to task physical demands reused by modified-duty matching.
  - Re-assessment after intervention quantifies risk reduction.

  `US-ERG-03 — As a Supervisor / Team Lead, I want to see task-level ergonomic risk and open interventions for my area, so that I can prioritize fixes — without seeing individual discomfort reports.`
  - Supervisor sees aggregated task risk and intervention status, not individual symptom data.
  - Discomfort clusters appear only as de-identified "hotspot" signals.
  - Interventions are trackable actions with owners and due dates.

  `US-ERG-04 — As an EHS Data Analyst, I want to correlate ergonomic risk scores with MSD case incidence, so that we prove which interventions actually reduce injuries.`
  - Analyst works on de-identified, small-cell-suppressed datasets.
  - Intervention effectiveness measured pre/post on risk and incidence.
  - No individual discomfort report is exposed in analytics.

- **AI opportunities:** posture/risk estimation from video or wearable IMU data (strictly consented, on-device/ephemeral where possible, no identity retention); intervention recommendation from a controls library; discomfort-cluster detection to trigger proactive assessment. **Guardrails:** video-based assessment must not become individual performance monitoring; frames are not retained tied to identity; opt-in only.

- **Key integrations:** wearable/motion sensors; workstation/CAD data; CASE module (task demands ↔ restrictions); PPE (ergonomic PPE); productivity systems are **explicitly firewalled** from discomfort data.

- **KPIs / metrics:** MSD incidence & lost-day rate; # high-risk tasks and % mitigated; time from discomfort report to intervention; risk-score reduction per intervention; early-report rate (a *good* thing to rise).

- **Regulatory drivers (illustrative):** OSHA General Duty Clause; state ergonomic standards; EU Manual Handling / DSE (display-screen) directives; ISO 11228.

- **Provocations & open questions:**
  1. Rising discomfort reports are a sign of *trust*, not deterioration — but dashboards read "more reports = worse." How does Onterris keep leadership from punishing the honesty it needs?
  2. Camera/wearable ergonomic assessment is the most accurate and the most surveillant method available. Where is the line, and can it be enforced technically rather than by policy?
  3. If ergonomic data feeds modified-duty matching, does the same physical-demand ontology quietly become a fitness-for-work filter used in hiring?

---

## Module: Training, Competency & Certifications

- **One-liner:** The competency system of record — role-based training requirements, certifications, expiries, and evidence — that answers "is this worker qualified and current for what they're about to do?" in real time.

- **Why it matters:** Most serious incidents trace partly to a competency gap. Training data also gates work authorization (permits, PPE, chemical handling). Unlike clinical data, this is mostly non-PHI — but it can still be sensitive (a failed test, a remedial requirement) and must not become a disciplinary weapon.

- **Primary personas:** Site EHS Manager; Supervisor / Team Lead; Frontline Worker; Corporate EHS Director (matrix governance); Contractor Coordinator (contractor training); Internal/External Auditor; System Administrator; EHS Data Analyst.

- **Key entities & data:**
  - `competency` / `training_course` (regulatory flag, validity period, prerequisites).
  - `training_requirement` — job_role/site/hazard ⇒ required competencies (the **matrix**).
  - `training_record` — worker ↔ competency ↔ completion date ↔ expiry ↔ evidence ↔ verifier.
  - `certification` (external/regulatory; issuing body; license number; verification status).
  - `competency_gap` (derived: required − held).
  - `assessment_result` (scores; *sensitive* — access-limited).
  - `training_evidence` (`document` link: certificate, sign-in sheet, practical eval).

- **Core workflows:**
  1. **Define matrix.** Corporate/site defines role/hazard ⇒ required competencies with validity.
  2. **Assign & schedule.** Workers auto-assigned requirements on hire/transfer; gaps and expiries generate tasks and reminders.
  3. **Deliver & record.** Training completed (internal LMS, external, on-the-job); evidence captured; verifier signs.
  4. **Gate work.** Permit/PPE/chemical workflows check live competency; expired/missing competency blocks or warns.
  5. **Expiry lifecycle.** Advance reminders → grace handling → escalation → auto-suspension of dependent authorizations.

- **User stories:**

  `US-TRN-01 — As a Frontline Worker, I want to see my required trainings, what's expiring, and how to complete them, so that I stay qualified without chasing paperwork.`
  - Worker sees required vs. held vs. expiring, with due dates and booking links.
  - Expiring-soon items are surfaced with lead time appropriate to re-cert difficulty.
  - Evidence of completion is visible and downloadable to the worker.

  `US-TRN-02 — As a Site EHS Manager, I want a live competency matrix for my site, so that I can see coverage gaps by role and hazard at a glance.`
  - Matrix shows % coverage per requirement; drill-down to named gaps (with appropriate access).
  - Filter by role, hazard, crew, expiry window.
  - Gaps generate assignable, trackable tasks.

  `US-TRN-03 — As a Supervisor / Team Lead, I want to be blocked from assigning a task to a worker lacking the required current competency, so that unqualified work never gets scheduled.`
  - Task/permit assignment checks live competency and hard-stops or warns per policy.
  - Override requires a reason and creates an audit record and follow-up task.
  - Contractor workers are checked on the same basis as employees.

  `US-TRN-04 — As an Internal/External Auditor, I want to pull evidence for any training claim, so that compliance is provable, not asserted.`
  - Every training record links to tamper-evident evidence and a verifier identity.
  - Auditor can sample by requirement and export an evidence pack.
  - External certification verification status is shown with source and date.

  `US-TRN-05 — As a Contractor Coordinator, I want contractor workers' site-specific orientations and certifications tracked with expiry, so that only trained contractors get site access.`
  - Contractor training records integrate with access control (see CON module).
  - Orientation validity and expiry mirror employee logic.
  - Missing/expired training blocks site entry with a clear reason to the contractor.

  `US-TRN-06 — As a Corporate EHS Director, I want to govern the requirement matrix centrally while allowing site-specific additions, so that standards are consistent but locally complete.`
  - Corporate requirements are inherited; sites may add, not remove, mandated items.
  - Changes to the matrix are versioned and trigger re-evaluation of coverage.
  - Regulatory-flagged competencies cannot be locally waived.

- **AI opportunities:** competency-gap forecasting (who expires when, workforce-planning view); training-content recommendation from incident/near-miss patterns ("this crew keeps having LOTO near-misses → refresh"); auto-mapping external certificates to internal competencies via document understanding (human-verified); adaptive refresher scheduling. **Guardrails:** assessment scores are not used for automated disciplinary or employment action; AI-mapped certs require human confirmation before granting authorization.

- **Key integrations:** LMS (SCORM/xAPI, completions); HRIS (role, hire/transfer events → requirement recomputation); external certification/licensing bodies (verification); permit-to-work, PPE, chemical modules (live gating); badge/access-control systems.

- **KPIs / metrics:** % competency coverage; # expired/expiring; overdue training aging; time-to-close gaps; authorization blocks prevented; audit evidence completeness; training-to-incident correlation.

- **Regulatory drivers (illustrative):** OSHA training mandates (HazCom, LOTO, PRCS, respiratory, PIT); competency requirements in ISO 45001; sector licensing (crane, electrical, driving); jurisdictional refresher intervals.

- **Provocations & open questions:**
  1. If competency gates work in real time, a lapsed certificate can idle a worker or a line. Who bears the cost of the system being *right* — and does that pressure push managers to override?
  2. Assessment scores reveal who struggled. Should that data even persist past pass/fail, given its potential to become a shadow performance record?
  3. "Trained" and "competent" are not the same. How does Onterris capture demonstrated competence (practical, on-the-job) without turning every task into a graded exam?

---

## Module: PPE Management

- **One-liner:** From hazard-based PPE assessment through issuance, fit testing, and inventory — ensuring the right protection is specified, provided, correctly fitted, and available.

- **Why it matters:** PPE is the last line of defense and the most-cited failure point ("wasn't wearing it / didn't fit / wasn't available"). Respirator fit testing is a regulated, health-linked activity. PPE ties exposure (IH), medical clearance (OH), and training together into a single "is this worker protected right now?" answer.

- **Primary personas:** Site EHS Manager; Frontline Worker; Supervisor / Team Lead; Industrial Hygienist (hazard basis); Occupational Health Clinician (respirator medical clearance); Procurement (inventory/supply); Contractor Coordinator.

- **Key entities & data:**
  - `ppe_hazard_assessment` — task/area/job_role ⇒ required PPE by hazard (the basis; ties to IH results).
  - `ppe_item` / `ppe_catalog` (type, spec, standard, sizes).
  - `ppe_issuance` — worker ↔ item ↔ size ↔ date ↔ replacement-due.
  - `fit_test` — respirator fit test (method: qualitative/quantitative; fit factor; pass/fail; make/model/size). *Links to respirator medical clearance (PHI stays in OH; the fit-test pass/fail is admin plane).*
  - `ppe_inventory` (stock, reorder points, location).
  - `ppe_inspection` (for reusable/critical PPE — fall harnesses, SCBA).

- **Core workflows:**
  1. **Assess.** Hazard-based PPE assessment per task/role, updated when IH results change.
  2. **Clear (respirators).** Medical clearance (OH) must precede fit test; fit test precedes issuance.
  3. **Issue.** Provide correct spec/size; record issuance and replacement schedule.
  4. **Maintain.** Inspect critical PPE; retire out-of-date/damaged items; re-fit on change (weight, model).
  5. **Verify availability.** Inventory reorder; block hazardous work if required PPE unavailable.

- **User stories:**

  `US-PPE-01 — As an Industrial Hygienist, I want PPE requirements to derive from documented hazard assessments and exposure results, so that PPE is justified, not habitual.`
  - Each PPE requirement links to a hazard/exposure basis with a protection-factor rationale.
  - Changing exposure results flags affected assessments for revision.
  - Over-specification (PPE without a hazard basis) is surfaced for review.

  `US-PPE-02 — As an Occupational Health Clinician, I want respirator medical clearance to be a hard prerequisite to fit testing, so that no one is fit-tested or assigned a respirator they're not medically cleared for.`
  - Fit test cannot be recorded without a valid clearance (clearance = admin-plane result of a PHI evaluation).
  - Clearance expiry cascades to fit-test validity and issuance.
  - The clinical questionnaire behind the clearance stays behind the wall.

  `US-PPE-03 — As a Frontline Worker, I want my issued PPE, sizes, fit-test status, and replacement dates in one place, so that I always have protection that fits and is current.`
  - Worker sees issued items, fit-test validity, and replacement-due dates.
  - Worker can request replacement/re-fit; request routes to the right owner.
  - Worker sees which PPE is required for their assigned tasks.

  `US-PPE-04 — As a Supervisor / Team Lead, I want to confirm a crew has required, current, fit-tested PPE before a hazardous task, so that PPE gaps stop work before it starts.`
  - Pre-task check aggregates PPE + fit-test + clearance status per worker.
  - Missing/expired PPE blocks or warns per policy, with a clear remediation path.
  - Overrides are logged with reason.

  `US-PPE-05 — As Procurement, I want PPE inventory, reorder points, and consumption trends, so that required PPE is never out of stock when work depends on it.`
  - Inventory tracks stock by location with automated reorder triggers.
  - Consumption trends tie to headcount, tasks, and seasonality.
  - Stockouts of safety-critical PPE raise a high-priority alert linked to affected work.

- **AI opportunities:** PPE recommendation from hazard/exposure profile with protection-factor math; demand forecasting for inventory; fit-test scheduling optimization; image-based PPE compliance spot-checks **only** with strict consent and no persistent identity-linked footage. **Guardrails:** automated PPE-compliance camera monitoring is opt-in, de-identified, and never a disciplinary feed.

- **Key integrations:** IH/exposure (hazard basis); OH (respirator clearance); procurement/ERP (inventory, purchasing); PPE suppliers (catalog, specs); fit-test equipment; access control (PPE issuance as an entry prerequisite).

- **KPIs / metrics:** % tasks with current PPE assessment; fit-test pass rate & currency; PPE-availability (stockout events); replacement compliance; PPE-related incident/near-miss rate; clearance→fit-test→issuance cycle time.

- **Regulatory drivers (illustrative):** OSHA 1910 Subpart I (PPE), 1910.134 (respiratory protection, incl. medical eval & fit testing); EU PPE Regulation 2016/425; ANSI/CSA standards; fall-protection standards.

- **Provocations & open questions:**
  1. PPE is the *lowest* tier of the hierarchy of controls. How does Onterris keep "issue more PPE" from becoming the reflex that lets higher-order controls (substitution, engineering) go unbuilt?
  2. Fit-test pass/fail is admin-plane, but repeated failures can imply a medical or facial condition. When does a run of fit-test failures leak health information?
  3. Camera-based PPE compliance is technically easy and ethically fraught. Should Onterris ship it at all, and if so, only as an anonymized area-level control?

---

## Module: Chemical & Hazardous Materials / SDS Management

- **One-liner:** The authoritative chemical inventory, approval, and SDS library — GHS-labeled, exposure-linked, and restricted-substance-aware — so the organization always knows what hazardous materials it holds, where, and how to handle them.

- **Why it matters:** You cannot manage exposure, PPE, emergency response, or environmental compliance without knowing your chemicals. Uncontrolled chemical introduction is a top root cause of exposure incidents and regulatory findings. SDS access is a legal right of every worker.

- **Primary personas:** Procurement/Chemical Approver; Industrial Hygienist; Site EHS Manager; Frontline Worker (SDS right-to-know); Environmental Manager; Emergency Response Coordinator; Occupational Health Clinician (exposure/tox context); Sustainability/ESG Lead (restricted substances); Legal/Compliance Counsel.

- **Key entities & data:**
  - `chemical_product` (trade name, manufacturer, composition/CAS, GHS classification, hazard statements).
  - `sds` (`document`; version, revision date, language, source; expiry/review flag).
  - `chemical_inventory` — product ↔ location ↔ quantity ↔ container(s) ↔ max on-site.
  - `chemical_approval_request` — proposed introduction; reviewers; decision; conditions.
  - `restricted_substance_list` (SVHC/REACH, RoHS, Prop 65, internal bans, sunset dates).
  - `ghs_label` (generated workplace/secondary-container labels).
  - `exposure_agent` link (to IH), `ppe_requirement` link, `waste_stream` link (to Environmental), `emergency_info` (for ERP).
  - `approved_use` / `handling_requirement` (storage incompatibilities, ventilation, PPE, training prereqs).

- **Core workflows:**
  1. **Request introduction.** Requester proposes a new chemical → SDS attached → routed to Chemical Approver + IH + EHS for hazard/exposure/restricted-substance review.
  2. **Approve with conditions.** Approval sets required PPE, training, storage, max quantity, and flags surveillance/exposure implications. Restricted substances are blocked or exception-tracked.
  3. **Inventory & label.** Approved product enters inventory by location; GHS secondary-container labels generated; quantities tracked.
  4. **Maintain SDS.** SDS library kept current (auto-refresh from providers); revisions flagged; expired SDS surfaced.
  5. **Right-to-know & response.** Any worker instantly retrieves the SDS for anything on site; ERP gets aggregated location hazard profiles for planning.
  6. **Retire/substitute.** Restricted-substance sunset or safer-alternative substitution drives phase-out workflows (ties to Sustainability).

- **User stories:**

  `US-CHEM-01 — As Procurement/Chemical Approver, I want a gated approval workflow before any new chemical enters a site, so that nothing hazardous is introduced without hazard, exposure, and restricted-substance review.`
  - No purchase/receipt of a chemical without an approved request and current SDS.
  - Approval captures required PPE, training, storage, and max on-site quantity.
  - Restricted/SVHC substances are auto-flagged and blocked or exception-routed to Legal/ESG.

  `US-CHEM-02 — As a Frontline Worker, I want instant access to the SDS for any chemical at my location, so that I can handle it safely and exercise my right-to-know.`
  - SDS retrievable by scan/search at point of use, offline-capable, in the worker's language where available.
  - The correct current SDS version is served; superseded versions are marked.
  - Handling summary (PPE, first aid, incompatibilities) is surfaced up front.

  `US-CHEM-03 — As an Industrial Hygienist, I want chemical products linked to exposure agents and OELs, so that inventory automatically informs sampling plans and surveillance.`
  - Composition CAS numbers map to `exposure_agent`s with OEL references.
  - Introducing a chemical with a monitored agent prompts a sampling-plan review.
  - Quantity/usage changes flag exposure re-assessment.

  `US-CHEM-04 — As a Sustainability/ESG Lead, I want restricted and SVHC substances tracked with sunset dates and safer-alternative candidates, so that we phase out hazards ahead of regulation.`
  - Inventory is screened against REACH/RoHS/Prop 65/internal lists with sunset timelines.
  - Substitution candidates and their hazard comparison are tracked.
  - Restricted-substance exposure and volume roll up into ESG reporting.

  `US-CHEM-05 — As an Emergency Response Coordinator, I want an aggregated, location-level hazardous-materials profile, so that responders know what's present and where before entering.`
  - Per-location inventory yields a hazard/quantity/incompatibility profile and emergency contacts.
  - Profile is accessible offline and exportable for responder pre-plans.
  - Reportable-quantity thresholds and storage incompatibilities are highlighted.

  `US-CHEM-06 — As a Site EHS Manager, I want automatic detection of expired or superseded SDS and storage incompatibilities, so that the library stays trustworthy and storage stays safe.`
  - SDS review/expiry flags with auto-refresh from providers where available.
  - Storage compatibility checks against a segregation matrix generate corrective tasks.
  - Max-quantity and location threshold breaches alert.

  `US-CHEM-07 — As Legal/Compliance Counsel, I want restricted-substance approvals and exceptions to carry a documented lawful basis and expiry, so that continued use is defensible and time-bound.`
  - Every restricted-substance exception records justification, approver, conditions, and expiry.
  - Expiring exceptions escalate for renewal or phase-out.
  - Reporting-threshold and disclosure obligations are surfaced.

- **AI opportunities:** SDS parsing/extraction (GHS classes, H/P statements, composition) into structured fields; automatic exposure-agent and OEL mapping; safer-substitution suggestions from hazard profiles; storage-incompatibility detection; label generation; multilingual SDS summarization. **Guardrails:** AI-extracted classifications are human-verified before driving approvals/PPE; the authoritative SDS document is always the source of truth, never the AI summary; substitution suggestions never auto-approve.

- **Key integrations:** SDS providers/aggregators (SDS retrieval & updates); chemical suppliers (catalog, composition); procurement/ERP (purchase gating); IH/exposure; PPE; Environmental (waste, air permits, reportable inventories); emergency-response systems; regulatory substance databases (ECHA/REACH, EPA).

- **KPIs / metrics:** % inventory with current SDS; approval cycle time; # unapproved chemicals detected; restricted-substance count & phase-out progress; SDS retrieval latency; storage-incompatibility findings closed; % chemicals mapped to exposure agents.

- **Regulatory drivers (illustrative):** OSHA HazCom 1910.1200 (GHS, SDS, labeling, right-to-know); EU CLP & REACH (SVHC, authorization, restriction); RoHS; California Prop 65; EPCRA (community right-to-know, reportable inventories); DOT/IATA transport.

- **Provocations & open questions:**
  1. Chemical approval gating protects workers but frustrates R&D and operations who "just need it now." Where should Onterris place friction so safety wins without the workaround economy of shadow chemicals?
  2. Restricted-substance phase-outs are where EHS meets ESG — but a "safer" substitute can shift the hazard (or the exposure) rather than remove it. How does Onterris prevent regrettable substitution?
  3. Right-to-know means every worker can see every SDS — but composition can be a trade secret. How does Onterris honor both the worker's right and legitimate confidential-business-information claims?

---

## Module: Contractor & Vendor Safety Management

- **One-liner:** Prequalification, onboarding, orientation, access control, and performance tracking for contractors and vendors — extending Onterris's duty-of-care to non-employees who share the worksite.

- **Why it matters:** Contractors are over-represented in serious injuries and fatalities, often because they fall between systems: unclear who trained them, who cleared them, who's tracking their incidents. Contractor management is also where **data belongs to a different legal entity** — creating novel privacy and access boundaries (a contractor's medical/training data may be owned by the contractor firm, not the host).

- **Primary personas:** Contractor Coordinator (host-side owner); external Contractor (worker & firm admin); Site EHS Manager; Procurement (vendor onboarding); Site/Plant Manager; Legal/Compliance Counsel; Emergency Response Coordinator (who's on site now).

- **Key entities & data:**
  - `contractor_company` (vendor; prequalification status; insurance; EMR/safety metrics; scope).
  - `contractor_worker` (a `worker` sub-type; employed by the contractor firm; **data ownership boundary**).
  - `prequalification` (safety program review, insurance, historical performance, references, scoring).
  - `insurance_certificate` (COI; coverage types/limits; expiry; additional-insured status).
  - `orientation` / `site_induction` (completion, validity) — reuses TRN.
  - `access_authorization` (worker ↔ site ↔ validity ↔ prerequisites: orientation, training, PPE, medical clearance where applicable).
  - `contractor_incident` (incidents involving contractors, with recordability attribution rules).
  - `contractor_scorecard` (leading/lagging performance, feeding future prequalification).

- **Core workflows:**
  1. **Prequalify.** Contractor firm submits safety program, insurance, and performance data → scored → approved/conditional/rejected by scope.
  2. **Onboard workers.** Contractor firm registers its workers; required orientations/training/clearances tracked; documents uploaded by the contractor.
  3. **Authorize access.** Access granted only when prerequisites are met and current; badge/gate integration enforces.
  4. **Work & monitor.** Contractor incidents, observations, and permit participation tracked; insurance/orientation expiry auto-suspends access.
  5. **Evaluate.** Post-job scorecard feeds the firm's prequalification for next time.

- **User stories:**

  `US-CON-01 — As a Contractor Coordinator, I want contractor firms prequalified on safety performance and insurance before award, so that we only engage contractors who meet our standard.`
  - Prequalification scores safety program, EMR/lagging metrics, insurance adequacy, references.
  - Status is scope-specific and time-bound; expiry triggers re-qualification.
  - Award/onboarding is blocked for non-qualified firms without an approved exception.

  `US-CON-02 — As an external Contractor (firm admin), I want to manage my own workers' credentials and documents in a self-service portal, so that onboarding is fast and I control my data.`
  - Contractor firm uploads/maintains its workers' training, certs, and clearances.
  - The host sees *status* (met/not-met) and required evidence, governed by data-sharing agreement — not the firm's internal HR data beyond scope.
  - Expiring credentials notify the contractor firm proactively.

  `US-CON-03 — As a Site EHS Manager, I want site access automatically gated on current orientation, training, and insurance, so that unqualified or uninsured contractors cannot enter.`
  - Access authorization checks all prerequisites in real time; badge/gate integration enforces.
  - Expired insurance or orientation auto-suspends access with a clear reason.
  - Overrides require authorization and are audited.

  `US-CON-04 — As an Emergency Response Coordinator, I want a live roster of who is on site right now — employees and contractors — so that muster and rescue account for everyone.`
  - Access/badge events feed a real-time on-site roster by location.
  - Roster supports muster reconciliation and identifies unaccounted persons.
  - Contractor emergency contacts and relevant hazards are available to responders.

  `US-CON-05 — As Procurement, I want contractor insurance certificates tracked with coverage limits and expiries, so that we're never exposed by lapsed or inadequate coverage.`
  - COIs parsed for coverage types, limits, additional-insured, and expiry.
  - Inadequate or expiring coverage flags before it affects active work.
  - Coverage requirements vary by work scope/risk and are enforced accordingly.

  `US-CON-06 — As Legal/Compliance Counsel, I want contractor incidents attributed and recorded per the correct recordkeeping rules, so that our metrics and obligations are accurate and defensible.`
  - Contractor incidents captured with attribution logic (host vs. contractor recordability).
  - Data-sharing of contractor-worker medical/incident detail respects the inter-entity boundary.
  - Contractor performance data feeds scorecards and future prequalification.

- **AI opportunities:** prequalification scoring/normalization across firms; COI and safety-document extraction (coverage, limits, expiry); anomaly detection on contractor incident patterns; orientation content tailored to scope. **Guardrails:** prequalification scores are decision-support with human award authority; contractor-worker personal data is minimized and access is governed by the data-sharing agreement, never absorbed wholesale.

- **Key integrations:** procurement/vendor-management/ERP; access-control/badging/turnstiles; insurance-verification services; third-party contractor-prequalification networks (ISNetworld/Avetta-style); TRN (orientations); incident module; ERP for PO/scope.

- **KPIs / metrics:** % contractors prequalified; contractor TRIR vs. employee; insurance-lapse incidents (target 0); access-control override rate; orientation currency; contractor scorecard trends; prequalification cycle time.

- **Regulatory drivers (illustrative):** OSHA multi-employer worksite doctrine; contractor safety expectations in ISO 45001; host-employer/staffing-agency shared duties; PSM contractor provisions (1910.119); GDPR for EU contractor personal data (cross-entity processing).

- **Provocations & open questions:**
  1. A contractor's medical clearance is owned by their employer, not the host. How does Onterris verify "cleared" without ingesting another company's PHI — and who is liable if the host relies on a stale attestation?
  2. Prequalification scoring can entrench big contractors and lock out small firms that are actually safe. Does the scorecard measure safety or measure paperwork capacity?
  3. Real-time on-site rosters are life-saving for muster and chilling for surveillance. What retention and access rules keep "who's on site" from becoming "who was where, when, always"?

---

## Module: Fatigue, Mental Health & Worker Wellbeing

- **One-liner:** A deliberately privacy-first module for fatigue risk management and voluntary mental-health/wellbeing support — designed so that seeking help never becomes a record used against the worker.

- **Why it matters:** Fatigue and psychological strain are leading, under-managed contributors to error and harm, and psychosocial risk is increasingly a regulated duty (e.g., ISO 45003). But this is the single most trust-sensitive area in EHS: badly built, it becomes surveillance that suppresses the very disclosures it needs. Onterris's stance is that **wellbeing features are opt-in, aggregated, and structurally unable to feed employment decisions.**

- **Primary personas:** Frontline Worker (subject, in control); Occupational Health Clinician / EAP (support side); Supervisor / Team Lead (fatigue *scheduling* signals only, aggregated); Site EHS Manager; Safety Committee/Worker Representative; Corporate EHS Director (program-level); Legal/Compliance Counsel.

- **Key entities & data:**
  - `fatigue_risk_factor` (schedule-based: hours worked, consecutive shifts, rest periods, night work, commute) — mostly derived from rostering, **not** self-report; sensitive but operational.
  - `fatigue_assessment` (task/shift risk score, e.g., biomathematical model output).
  - `wellbeing_checkin` — **opt-in**, worker-owned self-report; **treated as confidential health data behind the wall.**
  - `support_engagement` — that a worker engaged EAP/mental-health support. **PHI-equivalent; walled; existence itself is confidential.**
  - `psychosocial_risk_assessment` — team/site-level survey (ISO 45003), **always aggregated & anonymized**.
  - `consent` (granular, revocable; the default is *not* enrolled).

- **Core workflows:**
  1. **Fatigue risk (operational).** Rostering data feeds a fatigue model → shift/task risk scores → *aggregated* signals to schedulers ("this rotation is high fatigue-risk") without individual health inference.
  2. **Psychosocial assessment (aggregate).** Periodic anonymous surveys → team/site-level psychosocial risk → interventions at the *organizational* level, never targeting individuals.
  3. **Voluntary self check-in & support.** Worker opts in, self-reports or reaches EAP → routed confidentially → **no manager visibility, ever.** Existence of engagement is behind the wall.
  4. **Fatigue event escalation.** A worker (or supervisor) can flag acute fatigue for a shift → handled as a safety control (rest, task reassignment) without creating a health record unless the worker chooses clinical support.

- **User stories:**

  `US-WELL-01 — As a Frontline Worker, I want to access mental-health and wellbeing support confidentially, so that seeking help never appears in any record my manager or employer can see.`
  - Support engagement is stored behind the wall; no manager/admin role can query its existence.
  - Access is opt-in; the default state is non-enrollment with nothing recorded.
  - The worker controls and can delete their voluntary self-report data.

  `US-WELL-02 — As a Supervisor / Team Lead, I want aggregated fatigue-risk signals for shift planning, so that I can reduce fatigue exposure without monitoring individuals' health.`
  - Fatigue signals are schedule-derived and presented at crew/rotation level.
  - No individual wellbeing check-in or support data is ever exposed to supervisors.
  - High-fatigue rotations generate scheduling recommendations, not individual flags.

  `US-WELL-03 — As a Safety Committee/Worker Representative, I want anonymous, aggregated psychosocial-risk results, so that we can push organizational change without any worker being identifiable.`
  - Surveys enforce minimum response thresholds; small teams are grouped to prevent re-identification.
  - Results drive site/organization-level interventions, not individual outreach.
  - The committee can see trends over time and intervention effectiveness.

  `US-WELL-04 — As an Occupational Health Clinician / EAP, I want to manage confidential support cases entirely within the clinical plane, so that I can help workers while guaranteeing confidentiality.`
  - Support cases are clinical-plane records gated by care relationship.
  - Aggregate program-utilization stats are the only output that crosses the wall (suppressed for small cells).
  - The worker's participation is never disclosed to employment decision-makers.

  `US-WELL-05 — As Legal/Compliance Counsel, I want the wellbeing program architected so that its data cannot feed employment or disciplinary decisions, so that we meet psychosocial-risk duties without creating discrimination liability.`
  - There is no technical path from wellbeing/support data to performance, discipline, or HR systems.
  - Consent, lawful basis, and retention are documented per data category.
  - An anti-detriment principle is enforced: participation status is invisible to decision-makers.

  `US-WELL-06 — As a Frontline Worker, I want to flag that I'm too fatigued to safely perform a task, so that I'm reassigned or rested without it being logged as a personal health problem.`
  - Acute fatigue flag is handled as an operational safety control (rest/reassign), not a medical record.
  - No adverse consequence attaches to raising a fatigue flag (anti-detriment).
  - The worker may optionally escalate to clinical support, which then goes behind the wall.

- **AI opportunities:** biomathematical fatigue modeling from rostering (operational, transparent); psychosocial-survey theme analysis on **aggregate anonymous** free-text (with re-identification safeguards); nudges toward *voluntary* resources (never based on inferred individual mental state visible to anyone). **Guardrails (strongest in the platform):** no individual mental-state inference surfaced to any manager; no sentiment/behavior monitoring of individuals; wearable/biometric fatigue data is opt-in, worker-owned, ephemeral, and never an employment signal; models here never train shared/global models; every design choice defaults to *not collecting*.

- **Key integrations:** rostering/time-and-attendance (fatigue inputs); EAP providers (confidential, walled); anonymous survey tooling; optional opt-in wearables (worker-controlled). Deliberately **not** integrated with performance-management or disciplinary systems.

- **KPIs / metrics:** fatigue-risk exposure (aggregate rotation scores); high-fatigue rotations mitigated; psychosocial-risk index trend; program *awareness/availability* (not individual uptake); anti-detriment integrity (zero individual disclosures). Note: uptake of confidential support is deliberately **not** a manager-visible KPI.

- **Regulatory drivers (illustrative):** ISO 45003 (psychosocial risk); OSHA General Duty Clause; EU psychosocial-risk directives; hours-of-service/fatigue rules (transport, aviation, rail); GDPR Art. 9 & anti-discrimination law; ADA/mental-health confidentiality.

- **Provocations & open questions:**
  1. Duty of care says "notice the struggling worker"; dignity says "don't surveil them." Can Onterris meet the duty *only* through voluntary and aggregate channels — and if a worker is harmed after declining help, does the architecture that protected their privacy also expose the employer?
  2. Fatigue data derived from rostering is "operational," but it can predict burnout at the individual level. At what point does an operational signal become a health inference that belongs behind the wall?
  3. Anti-detriment is a principle until the first time fatigue-flagging costs someone a shift or a bonus. How does Onterris make anti-detriment *structurally* true, not just policy true?
  4. Wearables promise earlier fatigue detection and deliver continuous bio-surveillance. Is there any deployment of continuous biometric monitoring that a workforce would experience as protective rather than as a leash?
  5. If wellbeing uptake is never a manager KPI, how does the organization ever know the program works — without measuring the thing that would compromise it?

---

## Appendix A — Cross-module RLS & privacy posture (summary)

| Data category | Plane | Who can read | RLS key | Notes |
|---|---|---|---|---|
| Diagnoses, test values, clinical notes | Clinical (PHI) | Care team + worker | `care_relationship` | Managers get **0 rows**, not 403 |
| Fitness status + restrictions | Admin (derived) | Supervisor, Site EHS Mgr (scoped) | `role_assignment` + site | Non-diagnostic vocabulary |
| Surveillance due/overdue | Admin | Clinician + scoped EHS (logistics only) | site scope | "Overdue" framed as scheduling, not clinical |
| Personal exposure samples | Restricted-personal | IH, clinician (purpose-logged), worker | site + purpose | Exposure ≠ diagnosis, but treated carefully |
| SEG/aggregate exposure | Aggregate | Committee, managers | small-cell suppression | k-anonymity |
| Discomfort reports | Health-adjacent | Ergo/clinician, worker | not supervisor by default | Help-seeking, firewalled from productivity |
| Wellbeing / support engagement | Clinical/walled | EAP/clinician + worker | `care_relationship` | Existence itself confidential; anti-detriment |
| Training records / competency | Admin | Scoped EHS, supervisor, worker, auditor | site scope | Scores access-limited |
| Contractor-worker personal data | Cross-entity | Host sees *status*, not source HR | data-sharing agreement | Inter-entity boundary |

## Appendix B — The obligation engine (shared)
Every module emits **obligations** (due/overdue surveillance, expiring certs/PPE/insurance, open interventions, restricted-substance sunsets) into a shared task/notification/escalation engine with owners, due dates, aging, and escalation ladders — so nothing safety-critical silently lapses, while medically-derived obligations are always framed on the admin plane without revealing their clinical cause.

## Appendix C — Aggregation & de-identification standard (shared)
All cross-individual reporting applies **minimum cell-size suppression (k-anonymity)** and, where free-text or rich attributes are involved, additional generalization to prevent re-identification. "For Planet & Progress" includes progress that does not come at the cost of the individual worker's dignity.
