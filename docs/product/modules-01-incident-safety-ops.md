# 01 — Incident & Safety Operations

> **Domain spec — first pass, deep.** Part of the Onterris EHS platform ("For Planet & Progress").
> Onterris is a **system of record**, not a chatbot: every safety event is a durable, auditable, RLS-scoped object with lineage, not a conversation. AI is an accelerant layered *on top of* that record, never the authority over it.
> **Scope note:** This document covers the Incident & Safety Operations domain. Regulatory citations are **illustrative, not legal advice** — the platform must let each customer configure their own jurisdictional rules.

---

## Domain thesis & design tenets

Incident & Safety Ops is the beating heart of any EHS platform — it is where a worker's lived reality (a slip, a spilled drum, a pinched finger, a "that could've been bad") becomes structured, defensible, trend-able organizational knowledge. Legacy players (Gensuite/Benchmark, Cority, Intelex) win on breadth and lose on **speed of capture, dignity of the injured, and honesty of leading indicators.** Onterris' wedge:

1. **Report in under 20 seconds, offline, one-handed, with a glove on.** The plant floor has no reliable Wi-Fi, cold hands, and workers who will not stop a job to fill out 40 fields. Capture friction is the single biggest determinant of near-miss volume, and near-miss volume is the single best leading indicator we have.
2. **Recordability and severe-injury clocks are computed, defensible, and explainable** — never a manager's guess buried in a spreadsheet. The regulatory logic is a versioned rules engine with an audit trail, not hardcoded.
3. **Dignity and privacy are structural, not policy.** Medical detail, worker identity, and body-part/injury data live behind a separate RLS boundary from the operational incident record. A supervisor sees "recordable injury, left hand"; only the Occupational Health Clinician sees the diagnosis.
4. **Leading indicators are first-class citizens.** Onterris refuses to let an org stare only at TRIR. Near-miss ratio, action closure latency, observation participation, and "learning teams closed" are surfaced with equal weight.
5. **The environmental release is a peer of the injury.** True to "For Planet & Progress," a spill, exceedance, or fugitive emission flows through the same lifecycle as a laceration, with hooks into the Environmental domain.
6. **Blame-aware by design.** Just Culture decision support is embedded so investigations distinguish human error, at-risk behavior, and reckless behavior — reducing the chilling effect that kills reporting cultures.

### Cross-cutting data & platform notes (apply to every module below)
- **Tenancy & RLS:** every object carries `org_id`, `site_id`, and often `area_id`/`department_id`. Postgres Row Level Security enforces site- and role-scoped visibility; the medical sub-record uses a *stricter* policy than its parent incident.
- **Universal fields on every safety object:** `id (uuid)`, `org_id`, `site_id`, `created_by`, `created_at`, `occurred_at`, `reported_at`, `status`, `severity_actual`, `severity_potential`, `confidentiality_level`, `soft_deleted`, `audit_log_ref`.
- **Immutable audit ledger:** append-only event log (who/what/when/before/after) on all state transitions — the evidentiary backbone of "system of record."
- **Offline-first sync:** client holds a local queue with client-generated UUIDs, deterministic conflict resolution, and a visible sync state so a worker knows their report is "saved on device" vs. "confirmed on server."
- **Localization & units:** i18n strings, locale date/number formats, metric/imperial toggle, and jurisdiction packs (US OSHA, UK RIDDOR, EU, Canada, etc.).
- **Global taxonomy service:** shared, versioned pick-lists (injury type, body part, mechanism, energy source, hazard category, root-cause codes) so analytics aggregate cleanly across sites and modules.

---

## Module: Hazard, Near-Miss & Unsafe-Condition Reporting

- **One-liner:** Frictionless, mobile-first, offline-capable capture of hazards, near-misses, and unsafe conditions — the top of the safety funnel and the richest source of leading indicators.

- **Why it matters:** The Heinrich/Bird ratio logic (many near-misses precede each serious injury) means the organizations that surface and act on the *small stuff* prevent the *big stuff*. Under-reporting is the industry's chronic disease, driven by friction, fear, and futility ("nothing ever happens when I report"). This module attacks all three: friction (speed), fear (Just Culture + optional anonymity), and futility (visible closure loop back to the reporter).

- **Primary personas:** Frontline Worker (primary author); Supervisor / Team Lead (triage); Site EHS Manager (trending); Contractor (external capture); Safety Committee/Worker Representative (oversight); EHS Data Analyst.

- **Key entities & data:**
  - **Report** — `report_id`, `type {hazard | near_miss | unsafe_condition | good_catch}`, `occurred_at`, `location_ref` (GPS + hierarchical area + free-text), `description`, `hazard_category[]` (from taxonomy: struck-by, caught-in, ergonomic, chemical, electrical, etc.), `energy_source`, `photos[]`, `voice_note`, `immediate_action_taken`, `anonymous_flag`, `reporter_ref` (nullable if anonymous), `severity_potential`, `status`.
  - **Location** — hierarchical (Org → Site → Building → Area → Asset/Line), plus GPS and QR/NFC point-of-interest anchors.
  - **Attachment** — image/video/audio, with on-device downscaling and EXIF/GPS capture; optional auto-redaction of faces.
  - **Triage decision** — `escalated_to_incident_id?`, `assigned_owner`, `risk_rank`, `sla_due_at`, `duplicate_of?`.
  - Relationships: a Report may **escalate into** an Incident; may **spawn** a CAPA action directly; may **link to** a Hazard/Risk register entry (adjacent Risk domain).

- **Core workflows (state machine):**
  1. `DRAFT (on-device)` → worker captures type, one photo, one sentence, taps location chip. Everything else optional.
  2. `SUBMITTED` → synced to server; reporter gets a tracking handle + "we'll close the loop" promise.
  3. `TRIAGED` → Supervisor/EHS assigns risk rank, owner, SLA; may mark `DUPLICATE`, `ESCALATE→INCIDENT`, or `ACCEPT`.
  4. `IN_PROGRESS` → corrective action(s) underway (see CAPA).
  5. `RESOLVED` → fix verified; reporter notified with what changed.
  6. `CLOSED` (with optional `REOPENED` loop).
  - Parallel: anonymous reports skip reporter notification but still allow a one-way, tokenized status check.

- **User stories:**
  - `US-HAZ-01 — As a Frontline Worker, I want to submit a near-miss with one photo and one sentence in under 20 seconds, so that reporting never competes with getting my job done.`
    - Capture screen defaults to camera; type + location are 1-tap chips; description accepts voice-to-text.
    - Submission succeeds fully offline and shows "saved on device" then "sent" states.
    - No mandatory field beyond type + one of {photo, text, voice}.
  - `US-HAZ-02 — As a Frontline Worker, I want to report anonymously when I choose, so that fear of blame never stops me from flagging a danger.`
    - Anonymous toggle strips `reporter_ref` from the stored record and audit trail visible to site roles.
    - A tokenized receipt lets the reporter check status without revealing identity.
    - Anonymity choice is per-report, not per-account; clearly explains what is/ isn't shared.
  - `US-HAZ-03 — As a Frontline Worker, I want to see what happened to my last report, so that I believe reporting actually changes things.`
    - "My reports" view shows status timeline and the corrective action outcome.
    - Reporter receives a push/notification when their report is resolved, in plain language.
  - `US-HAZ-04 — As a Supervisor / Team Lead, I want incoming reports auto-clustered by location and hazard type, so that I can triage a shift's worth of reports in minutes and spot repeat spots.`
    - Triage inbox groups by area/asset and flags likely duplicates.
    - SLA countdown is visible; overdue items escalate to Site EHS Manager.
  - `US-HAZ-05 — As a Contractor, I want to submit a hazard via a QR code at the work location without a full platform account, so that non-employees on site can still raise the alarm.`
    - Scanning a location QR opens a scoped, low-friction web capture form.
    - Report is attributed to the contractor company and flows into the same triage queue with a "contractor-sourced" flag.
  - `US-HAZ-06 — As a Site EHS Manager, I want a live heatmap of hazards by area over time, so that I can pre-position resources where risk is concentrating.`
    - Heatmap filters by type, category, severity potential, and time window.
    - Clicking a hotspot lists contributing reports and their action status.
  - `US-HAZ-07 — As a Frontline Worker, I want to log a "good catch" and get recognized, so that positive prevention is celebrated, not just failures counted.`
    - Good catches feed a recognition feed and optional points/leaderboard (configurable, non-coercive).

- **AI opportunities:**
  - **Auto-classification** of hazard category, energy source, and severity-potential from the photo + free text, pre-filled for one-tap worker confirmation. *Guardrail: AI suggestions are advisory; the human confirms, and severity potential that drives regulatory escalation is never auto-committed.*
  - **Voice-to-structured-report** so a worker can speak a report and get a clean, categorized draft.
  - **Near-duplicate detection** and clustering to cut triage noise.
  - **On-device face/PII redaction** in photos before upload to protect bystander privacy.
  - **Weak-signal detection:** surface a cluster of low-severity reports that statistically precede serious events ("this pattern resembles pre-cursors to 3 past LTIs"). *Guardrail: framed as a prompt to investigate, never a prediction of individual blame.*

- **Key integrations:** Mobile OS camera/mic/GPS; QR/NFC location anchors; MDM for shared plant tablets; Slack/Teams for triage alerts; asset/CMMS systems (link a hazard to an equipment tag); ERP work-order creation for physical fixes.

- **KPIs / metrics:**
  - *Leading:* reports per 100 workers per month; near-miss-to-incident ratio; % reports with corrective action; median capture time; reporter participation rate; anonymous vs. attributed ratio (a culture signal).
  - *Lagging:* recurrence rate at previously flagged hotspots.

- **Regulatory drivers (illustrative):** OSHA General Duty Clause (recognized-hazard abatement); ANSI Z10 / ISO 45001 hazard identification and worker participation expectations. *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. If anonymity meaningfully raises reporting volume, should it be the *default* — and what does that cost us in investigability?
  2. Gamified "good catch" leaderboards can be gamed (spam reports) or chill honesty (fear of low rank). Where is the line between engagement and perverse incentive?
  3. AI severity pre-classification could systematically *under*-rank hazards to reduce workload pressure. How do we detect and prevent model drift that quietly suppresses recordables?
  4. Should a worker be able to report a hazard about *their own manager's* directive (unsafe production pressure) without that manager being in the triage path? How do we route around a compromised chain of command?
  5. Contractor QR capture creates data about a company we don't employ — who owns that data, and how does it feed contractor safety scorecards fairly?

---

## Module: Incident Management (Lifecycle)

- **One-liner:** The end-to-end lifecycle for actual events — injury, illness, property damage, vehicle, security, and environmental release — from first report through investigation, action, recordkeeping, and closure.

- **Why it matters:** This is the legal and operational spine. An incident record is potentially discoverable evidence, the basis for OSHA logs and workers'-comp, and the trigger for regulatory clocks measured in hours. Getting the lifecycle right — timely, complete, privacy-respecting, and defensible — is existential for both worker welfare and corporate liability.

- **Primary personas:** Frontline Worker / injured party; Supervisor (first responder & first report); Site EHS Manager (owner); Occupational Health Clinician (medical); Site/Plant Manager; Corporate EHS Director; Legal/Compliance Counsel; Environmental Manager (releases); Contractor Coordinator; EHS Data Analyst; Executive Leadership.

- **Key entities & data:**
  - **Incident** — `incident_id`, `incident_type {injury | illness | property_damage | vehicle | security | environmental_release | fire | utility_outage}`, `occurred_at`, `reported_at`, `discovered_at`, `location_ref`, `narrative`, `initial_severity`, `potential_severity`, `status`, `confidentiality_level`, `legal_hold_flag`, `is_privileged` (attorney-client), `originating_report_id?`.
  - **Affected Person** — `person_ref` (employee via HRIS, or contractor, or public), `role_on_incident {injured | witness | first_responder | involved}`, `body_part[]`, `injury_nature[]`, `treatment_level`. *This sub-record is medically sensitive and RLS-partitioned.*
  - **Injury/Illness Medical Detail** — diagnosis, restrictions, days away, restricted/transfer days, provider, treatment notes. **Separate RLS boundary — Clinician-scoped.**
  - **Environmental Release Detail** — `substance` (from chemical catalog), `quantity`, `medium {air | water | soil}`, `reportable_quantity_ref`, `receptor_impact`, `agency_notification[]`. Links to Environmental domain.
  - **Property/Asset Damage** — `asset_ref`, `estimated_cost`, `production_downtime`.
  - **Vehicle Detail** — `vehicle_ref`, `telematics_event_ref`, `driver_ref`, `third_party_involved`.
  - **Witness Statement**, **Attachment/Evidence**, **Timeline/Sequence-of-events**, **Notification log**, **Cost record** (direct/indirect).
  - Relationships: Incident **1—N** Affected Persons; **1—1** Investigation; **1—N** CAPA actions; **1—N** Regulatory Case (OSHA/RIDDOR); **1—N** Notifications.

- **Core workflows (state machine):**
  1. `INITIAL_REPORT` — supervisor or worker opens incident (or escalated from a HAZ report). Minimal facts + immediate-danger check.
  2. `NOTIFY` — automatic evaluation of notification & regulatory clocks (e.g., fatality/hospitalization timers). Stakeholder cascade fires.
  3. `TRIAGE & CLASSIFY` — type, severity actual/potential, recordability *provisional* determination, legal-hold assessment.
  4. `INVESTIGATE` — hand-off to Investigation/RCA module; evidence preserved.
  5. `ACT` — CAPA created and tracked.
  6. `RECORD` — OSHA/RIDDOR determination finalized (see Recordkeeping); logs updated.
  7. `REVIEW & APPROVE` — EHS Manager + (as needed) Legal sign-off.
  8. `CLOSED` → with `REOPEN` on new evidence, and permanent `LEGAL_HOLD` overlay that blocks deletion/edit.

- **User stories:**
  - `US-INC-01 — As a Supervisor, I want to open an incident from the initial report in under two minutes with only the facts I know right now, so that I capture the event while it's fresh without waiting for full detail.`
    - Progressive disclosure: minimum viable incident is type + person(s) + what happened + where/when.
    - The record can be enriched later; missing-field prompts guide completeness without blocking.
  - `US-INC-02 — As a Site EHS Manager, I want the platform to automatically start and track regulatory notification clocks the moment a qualifying incident is classified, so that we never miss a fatality/hospitalization reporting deadline.`
    - On classification as fatality/in-patient hospitalization/amputation/loss-of-eye, a countdown (jurisdiction-configured, e.g. 8h / 24h) starts with escalating reminders.
    - The clock, its rule version, and who acknowledged are logged immutably. *AI/automation may compute the deadline but a human must confirm the regulatory submission.*
  - `US-INC-03 — As an Occupational Health Clinician, I want injury medical detail stored in a compartment only I and authorized clinicians can open, so that the injured worker's diagnosis is never exposed to supervisors or peers.`
    - Medical sub-record is RLS-isolated; operational roles see only body-part/outcome-class needed for the OSHA log, not diagnosis.
    - Access to the medical compartment is itself audit-logged and time-boxed.
  - `US-INC-04 — As Legal/Compliance Counsel, I want to place an incident under legal hold and mark investigation work-product as privileged, so that evidence is preserved and privilege is defensible.`
    - Legal hold blocks edit/delete and freezes the audit state; retention overrides purge policies.
    - Privileged designation restricts visibility and watermarks exports "Attorney-Client Privileged / Prepared at direction of counsel."
  - `US-INC-05 — As an Environmental Manager, I want a chemical spill to flow through the same incident lifecycle with release-specific fields and reportable-quantity checks, so that a release is treated with the same rigor as an injury and never falls through a separate crack.`
    - Selecting `environmental_release` reveals substance/quantity/medium fields sourced from the chemical catalog.
    - The system flags when quantity approaches/exceeds a configured reportable quantity and proposes the agency notification path. *Guardrail: RQ logic is advisory + human-confirmed.*
  - `US-INC-06 — As a Contractor Coordinator, I want contractor incidents attributed to the contractor company yet visible in our site rollups, so that we manage total site risk while keeping employer-of-record accounting correct.`
    - Incident carries both `site_id` and `contractor_company_ref`; recordkeeping ownership routes to the correct employer.
    - Site TRIR views can include/exclude contractor hours per configured methodology.
  - `US-INC-07 — As a Corporate EHS Director, I want a single normalized incident feed across all sites and types, so that I can compare, benchmark, and spot systemic patterns without wrestling 40 spreadsheets.`
    - Cross-site feed respects RLS but aggregates via the shared taxonomy.
    - Filter/segment by business unit, type, severity, and recordability; export to the analytics warehouse.
  - `US-INC-08 — As a Site/Plant Manager, I want a real-time "state of the site" incident dashboard, so that I know within minutes of anything material happening on my floor.`
    - Configurable severity thresholds drive push notifications.
    - Dashboard shows open incidents, overdue actions, and regulatory clocks at a glance.
  - `US-INC-09 — As an injured Frontline Worker, I want to see and correct the facts recorded about my own incident (excluding privileged analysis), so that the record about me is accurate and I retain dignity and agency.`
    - Worker can view their factual record and submit a correction request routed to EHS.
    - Privileged/medical analysis is excluded from worker-facing view but the worker can always see their own medical detail.

- **AI opportunities:**
  - **Narrative-to-structured extraction:** turn a free-text or voice account into typed fields (body part, mechanism, sequence) for human confirmation.
  - **Recordability & RQ pre-screen:** propose OSHA recordability / RIDDOR reportability / reportable-quantity determination with the reasoning shown. *Guardrail: always human-confirmed; the model must cite which rule and surface uncertainty; never auto-files with an agency.*
  - **Similar-incident retrieval:** "3 incidents in the last 18 months share this signature; here are their causes and actions."
  - **Notification drafting:** generate stakeholder and (draft-only) agency notifications from the record. *Guardrail: agency-facing text is draft, watermarked, human-approved.*
  - **Redaction assistant:** auto-flag PII/medical language before any export or sharing.
  - **Data-quality guardian:** detect contradictions (e.g., "no injury" but body part + medical treatment recorded) and prompt correction.

- **Key integrations:** HRIS (worker identity, org unit, tenure, hours worked — the TRIR denominator); Workers'-comp / claims (FROI/SROI); Occupational-health / clinic EMR (bounded, consented); Telematics for vehicle events; SCADA/DCS & IoT for environmental release triggers; ERP for asset/cost and work orders; Legal e-discovery/hold systems; comms (Teams/Slack/SMS/mass-notification).

- **KPIs / metrics:**
  - *Lagging:* TRIR, DART rate, LTIFR, severity rate, fatality count, environmental releases, direct+indirect cost.
  - *Leading:* time-to-report (occurrence→report), time-to-investigate, % incidents with completed RCA, notification-deadline compliance rate, data-completeness score.

- **Regulatory drivers (illustrative):** OSHA 29 CFR 1904 (recording/reporting); OSHA severe-injury reporting (1904.39 — fatality within 8h, in-patient hospitalization/amputation/loss-of-eye within 24h); UK RIDDOR 2013; EPA CERCLA/EPCRA release reporting; DOT/FMCSA for vehicle; state workers'-comp FROI/SROI. *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. Where exactly is the boundary between the operational incident record (broadly visible) and the medical record (clinician-only) — and who adjudicates a field like "days away," which is both an OSHA data point and a medical fact?
  2. A "system of record" implies immutability, but Just Culture requires people to feel safe amending early panic-typed narratives. How do we reconcile durable audit with humane editability?
  3. Should Onterris auto-compute the recordability decision at all, given that a wrong auto-classification could create regulatory exposure — or is a well-reasoned suggestion with human confirmation strictly better than today's guesswork?
  4. Contractor incidents: including their hours dilutes TRIR but excluding them hides real site risk. What is the *honest* default, and should Onterris refuse to support the dishonest one?
  5. If telematics/IoT can auto-open an incident, does an auto-opened-but-unconfirmed incident count in the record? What is the state of a machine-detected event no human has yet acknowledged?
  6. Legal privilege can be used to hide root causes from the workforce that most needs to learn from them. Should Onterris surface *de-identified lessons* even from privileged investigations?

---

## Module: Investigation & Root-Cause Analysis (RCA)

- **One-liner:** Structured, methodology-flexible investigation that drives past symptoms to systemic causes — with Just Culture built in — so corrective actions fix real problems, not scapegoats.

- **Why it matters:** Most "root causes" in industry are stated as "operator error" and stop there — which fixes nothing and poisons reporting culture. Rigorous RCA (causal factor trees, TapRooT-style systematic analysis, barrier/energy analysis) reliably finds the management-system failures that make the same event recur. The quality of investigations is the single biggest lever on repeat-incident rate.

- **Primary personas:** Site EHS Manager (lead investigator); Supervisor (participant); Industrial Hygienist; Occupational Health Clinician; Corporate EHS Director (quality oversight); Safety Committee/Worker Representative (participation & trust); Legal Counsel (privilege); EHS Data Analyst; Emergency Response Coordinator (for major events).

- **Key entities & data:**
  - **Investigation** — `investigation_id`, `incident_id`, `method {5_whys | fishbone | causal_factor_tree | taproot_style | barrier_analysis | events_causal_factor | learning_team}`, `lead_ref`, `team_ref[]`, `scope`, `status`, `privileged_flag`, `just_culture_outcome`.
  - **Timeline / Sequence of Events** — ordered `event_step[]` with time, actor, condition, and identified `barrier/defense` state (intact/failed/absent).
  - **Causal Factor** — `factor_id`, `type {direct_cause | contributing_cause | root_cause}`, `category` (from a systemic taxonomy: procedures, training, supervision, equipment/design, human factors, environment, management system), `evidence_ref[]`.
  - **5 Whys chain / Fishbone branches / Causal tree nodes** — method-specific structures normalizing down to Causal Factors so analytics are method-agnostic.
  - **Just Culture Assessment** — decision-tree outcome: `human_error | at_risk_behavior | reckless_behavior`, with the reasoning and reviewer.
  - **Finding** → each finding maps **N—1** to CAPA action(s).
  - Relationships: Investigation **1—1** Incident; **1—N** Causal Factors; Causal Factor **1—N** Findings; Finding **1—N** CAPA actions (traceability chain: cause → finding → action → verification).

- **Core workflows (state machine):**
  1. `CHARTERED` — scope, method, team, timeline target set (bigger events → deeper method).
  2. `EVIDENCE` — gather statements, photos, data, physical evidence; preserve chain of custody.
  3. `RECONSTRUCT` — build sequence-of-events timeline; identify failed/absent barriers.
  4. `ANALYZE` — apply chosen method(s); derive causal factors down to system causes.
  5. `JUST_CULTURE_REVIEW` — classify behavior; separate systems fix from personnel matters.
  6. `FINDINGS & ACTIONS` — write findings; generate CAPA with owners/dates.
  7. `REVIEW & APPROVE` — peer/quality review (corporate for high severity).
  8. `CLOSED` — feeds lessons-learned library.

- **User stories:**
  - `US-RCA-01 — As a Site EHS Manager, I want a guided causal-factor-tree builder that keeps asking "what allowed that?" until we hit management-system causes, so that we stop investigations bottoming out at "operator error."`
    - The tool flags when a proposed root cause is a person/behavior and prompts for the systemic enabler behind it.
    - Every terminal cause must attach evidence before the investigation can close.
  - `US-RCA-02 — As a Corporate EHS Director, I want to enforce investigation depth proportional to actual and potential severity, so that a high-potential near-miss gets the same rigor as an injury.`
    - Method and required approval level are driven by a configurable severity/potential matrix.
    - Low-rigor investigations of high-potential events are blocked or flagged for escalation.
  - `US-RCA-03 — As a Safety Committee/Worker Representative, I want workers involved in the investigation of events that affect them, so that findings are trusted and adoption of fixes is real.`
    - Investigations support a "learning team" mode with worker participants recorded.
    - Worker input is captured as first-class evidence, not filtered through management only.
  - `US-RCA-04 — As Legal Counsel, I want investigation analysis conducted under privilege for serious events while factual data stays in the operational record, so that we protect candor without hiding facts.`
    - Privileged workspace separates analysis/opinion from underlying facts.
    - Clear labeling prevents inadvertent privilege waiver on export.
  - `US-RCA-05 — As a Site EHS Manager, I want the platform to surface prior investigations with similar causal signatures, so that I can see whether we've "solved" this before and our fix failed.`
    - Similarity search over normalized causal factors and barriers.
    - Recurrence of a previously "closed" cause auto-flags a CAPA-effectiveness failure.
  - `US-RCA-06 — As an Industrial Hygienist, I want to attach exposure/monitoring data and barrier analysis to illness investigations, so that latent occupational-illness causes (not just acute injuries) are properly diagnosed.`
    - Investigation can ingest sampling results and link to the exposure/monitoring records.
    - Barrier analysis supports engineering/administrative/PPE control hierarchy mapping.
  - `US-RCA-07 — As an EHS Data Analyst, I want causal factors coded to a consistent taxonomy across methods, so that I can aggregate "why things go wrong" org-wide regardless of which technique a site used.`
    - 5 Whys, fishbone, and tree outputs all normalize to the shared causal taxonomy.
    - Pareto of systemic cause categories is available across sites and time.

- **AI opportunities:**
  - **Socratic RCA co-pilot:** challenges shallow causes, proposes "what allowed that?" branches, and surfaces overlooked barriers — the human decides. *Guardrail: AI never assigns blame or authors the Just Culture determination; it flags reasoning gaps only.*
  - **Evidence synthesis:** assemble a draft sequence-of-events timeline from statements, photos, and sensor logs for human validation.
  - **Causal auto-coding:** map free-text findings to the taxonomy for analytics.
  - **Recurrence radar:** detect that a current causal signature matches a "closed" prior cause → effectiveness failure alert.
  - **Contributing-factor completeness check:** compare against a knowledge base of typical contributing factors for the event type to reduce tunnel vision. *Guardrail: suggestions, clearly marked as non-exhaustive, never a substitute for investigation.*

- **Key integrations:** Incident module (source); CAPA (destination); IoT/SCADA/telematics (evidence data); IH exposure/monitoring systems; document/knowledge management for lessons learned; e-discovery for privileged holds.

- **KPIs / metrics:**
  - *Leading:* % investigations reaching a systemic (vs. person) root cause; average causal factors per investigation; time-to-complete by severity; % investigations with worker participation; investigation quality-audit score.
  - *Lagging:* repeat-incident rate; recurrence of previously closed causes.

- **Regulatory drivers (illustrative):** OSHA PSM (1910.119) incident investigation requirements; ISO 45001 clause 10.2; CSB investigation methodologies (reference). *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. Just Culture asks us to separate "at-risk behavior" from "reckless behavior," but that line is contested and culturally loaded. Should Onterris encode a specific decision algorithm, or deliberately keep it human and auditable?
  2. An AI RCA co-pilot trained on past investigations will inherit their blind spots (e.g., always blaming the operator). How do we prevent the tool from *automating* an organization's worst investigative habits?
  3. If similarity search proves a fix failed, that's organizationally embarrassing. How do we present "your last CAPA didn't work" in a way that drives learning rather than defensiveness or gaming?
  4. Deep RCA is expensive; most orgs can't do TapRooT-level analysis on every event. Where should Onterris draw the automatic-depth line, and should it ever *refuse* to close a high-potential event investigated shallowly?
  5. Should worker participants in a learning team be shielded from any disciplinary use of what they disclose — and can a "system of record" credibly promise that?

---

## Module: Corrective & Preventive Actions (CAPA) & Effectiveness Verification

- **One-liner:** The accountability engine — every action from every source tracked to closure, with hierarchy-of-controls awareness and *proof it actually worked*.

- **Why it matters:** The industry's dirty secret is that most safety systems generate actions and never verify effectiveness — actions get marked "complete" (a sign was posted, training was held) while the underlying risk persists. Onterris' differentiator is **effectiveness verification as a required, evidenced step**, plus nudging solutions *up* the hierarchy of controls (elimination > substitution > engineering > administrative > PPE) rather than settling for the weakest, cheapest fix.

- **Primary personas:** Site EHS Manager (owner/tracker); Action assignees (Supervisor, Maintenance, Frontline, Environmental Manager, Procurement/Chemical Approver); Corporate EHS Director (portfolio/overdue oversight); Site/Plant Manager (resourcing); Auditor (evidence of closure); Executive Leadership (accountability).

- **Key entities & data:**
  - **Action** — `action_id`, `source {incident | investigation | hazard_report | audit | inspection | risk_assessment | drill | management_of_change}`, `source_ref`, `type {corrective | preventive}`, `control_hierarchy_level`, `description`, `owner_ref`, `approver_ref`, `due_date`, `priority`, `status`, `cost_estimate`, `verification_required (bool)`.
  - **Verification** — `verification_method {inspection | audit | re-measurement | observation | metric_trend | leading_indicator}`, `verified_by`, `verified_at`, `evidence_ref[]`, `outcome {effective | partially_effective | not_effective}`, `re-open_action?`.
  - **Extension request** — `requested_by`, `reason`, `approved_by`, `new_due_date` (all logged — chronic extensions are a governance signal).
  - **Dependency** — actions can block/depend-on others.
  - Relationships: Action **N—1** Source; Action **1—1** Verification (when required); traceability preserved from originating cause through to verified effectiveness.

- **Core workflows (state machine):**
  1. `PROPOSED` — created from any source; hierarchy-of-controls level captured.
  2. `ASSIGNED` — owner, approver, due date, priority set.
  3. `IN_PROGRESS` → optional `EXTENSION_REQUESTED` (governed).
  4. `IMPLEMENTED` — assignee attaches completion evidence.
  5. `PENDING_VERIFICATION` — (if required) routed to verifier after a soak period.
  6. `VERIFIED_EFFECTIVE` → `CLOSED`; or `NOT_EFFECTIVE` → `REOPENED` / new action.
  7. `OVERDUE` overlay with escalation ladder.

- **User stories:**
  - `US-CAPA-01 — As a Site EHS Manager, I want every action from incidents, audits, inspections, and hazards in one prioritized list, so that nothing falls through the cracks between systems.`
    - Unified action register across all sources with source traceability.
    - Sort/filter by due date, priority, owner, control level, overdue status.
  - `US-CAPA-02 — As a Site EHS Manager, I want high-severity actions to require documented effectiveness verification before they can close, so that "done" means the risk is actually gone.`
    - Verification step is mandatory and evidenced for configured risk levels.
    - Closing without verification is blocked; "not effective" auto-spawns follow-up.
  - `US-CAPA-03 — As a Corporate EHS Director, I want the platform to nudge action-writers up the hierarchy of controls, so that we stop over-relying on PPE and "retrain the worker."`
    - When a proposed control is administrative/PPE, the UI prompts for why a higher control isn't feasible.
    - Portfolio dashboards show the control-hierarchy mix as a leadership metric.
  - `US-CAPA-04 — As an action assignee (Supervisor/Maintenance), I want a dead-simple mobile view of just my actions with reminders, so that my safety commitments don't get buried under production work.`
    - Personal action inbox with push reminders and one-tap evidence upload.
    - Overdue actions escalate to the assignee's manager on a configured ladder.
  - `US-CAPA-05 — As an Auditor, I want to trace any closed action back to its originating cause and forward to its verification evidence, so that I can prove the safety system actually functions.`
    - Full lineage: cause → finding → action → completion evidence → verification outcome.
    - Read-only, tamper-evident audit view with timestamps and actors.
  - `US-CAPA-06 — As a Site/Plant Manager, I want visibility into chronic extension requests and overdue clusters, so that I can resource the safety backlog before it becomes an incident.`
    - Extension frequency and aging are surfaced as governance signals.
    - Overdue-by-area heatmap ties backlog to operational risk.
  - `US-CAPA-07 — As a Procurement/Chemical Approver, I want substitution actions (e.g., replace a hazardous chemical) routed to me with the approval and sourcing steps built in, so that "substitute the chemical" is a real workflow, not a dead-end suggestion.`
    - Substitution actions integrate the chemical-approval workflow and vendor sourcing.
    - Links to the chemical catalog and SDS so the safer alternative is verified before adoption.

- **AI opportunities:**
  - **Action-quality critic:** flag vague ("be more careful"), non-SMART, or weakest-control actions and suggest stronger, more specific alternatives. *Guardrail: suggestion only; the human owns the action.*
  - **Recommended controls** from a knowledge base of what worked for similar causes, ranked by hierarchy level.
  - **Overdue/risk prediction:** predict which actions will slip based on owner load, type, and history — for proactive resourcing.
  - **Verification-method suggestion:** propose how to prove effectiveness for a given action type.
  - **Effectiveness-signal correlation:** watch whether the associated hazard/incident trend actually improved post-closure and flag "closed but trend unchanged." *Guardrail: correlation flagged for human judgment, not auto-reopened.*

- **Key integrations:** CMMS/EAM (maintenance work orders); ERP (capital projects, purchasing for engineering controls); project-management tools; calendar/reminders; procurement & chemical-approval; training/LMS (for training-type actions).

- **KPIs / metrics:**
  - *Leading:* on-time action closure rate; median action age; % actions verified effective; control-hierarchy distribution; extension-request frequency; overdue backlog.
  - *Lagging:* recurrence rate on causes with "closed" actions (the true test).

- **Regulatory drivers (illustrative):** ISO 45001 clause 10 (improvement/corrective action); OSHA abatement/verification expectations; PSM recommendation resolution. *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. Effectiveness verification is where good intentions die. Should Onterris make it *impossible* to close a high-risk action without evidence — even if that tanks the closure-rate metric leadership loves to report?
  2. Nudging up the hierarchy of controls costs money the site may not have. How assertively should the software push against a customer's budget reality before it becomes preachy and gets ignored?
  3. If AI flags "closed but trend unchanged," that indicts people who already reported success. How do we make that a learning signal, not a gotcha that drives metric gaming?
  4. Who is accountable for a preventive action with no specific incident behind it — the hardest actions to prioritize precisely because nothing has gone wrong *yet*?
  5. Should chronic extension patterns be visible to Executive Leadership and worker representatives, or does that transparency create pressure to fake completion instead?

---

## Module: OSHA & Regulatory Recordkeeping

- **One-liner:** Defensible, jurisdiction-aware recordability determination and log generation — OSHA 300/301/300A and international equivalents — with the reasoning shown and the audit trail intact.

- **Why it matters:** Recordkeeping is where safety meets legal liability and public disclosure (300A posting, electronic ITA submission). Wrong recordability decisions create regulatory penalties or hidden risk; inconsistent determinations across sites destroy comparability. This is a domain where *explainability* and *versioned rules* matter more than cleverness — an auditor must be able to see exactly why an event was ruled recordable, under which rule version, and who decided.

- **Primary personas:** Site EHS Manager (determinations); Occupational Health Clinician (medical inputs); Corporate EHS Director (multi-site rollup, ITA submission); Legal/Compliance Counsel; Auditor (internal/external/regulator); EHS Data Analyst; Executive Leadership (300A posting).

- **Key entities & data:**
  - **Regulatory Case** — `case_id`, `incident_id`, `jurisdiction {us_osha | uk_riddor | eu | ca | ...}`, `rule_version`, `case_type` (OSHA case), `classification {death | days_away | restricted_transfer | other_recordable | first_aid_not_recordable | privacy_case}`, `establishment_ref`, `is_recordable`, `is_reportable`, `determination_rationale`, `determined_by`, `determined_at`, `privacy_concern_case` (name withheld from 300).
  - **OSHA 301** — incident report detail (person, event, treatment).
  - **OSHA 300 Log line** — per-establishment, per-year, per-case columns (days away / restricted / transfer counts, injury type classification).
  - **OSHA 300A Summary** — annual establishment totals, hours worked, average employment, certifying official, posting period.
  - **Establishment** — maps to `site_id`; NAICS, EIN, size (drives ITA applicability).
  - **RIDDOR Case / EU equivalents** — reportability category, F2508 reference, deadline.
  - **Rules Engine version** — the versioned logic that computed determinations, with change history.
  - Relationships: Incident **1—N** Regulatory Case (one per jurisdiction); Establishment **1—N** annual Logs; Log **1—N** case lines.

- **Core workflows (state machine):**
  1. `INTAKE` — incident + medical inputs arrive (work-relatedness, new case vs. continuation, treatment level).
  2. `DETERMINE` — rules engine proposes recordability/reportability with rationale; human confirms.
  3. `CLASSIFY` — assign 300 column (death / DAFW / restricted / other), day counts (with running-total logic capped per rule).
  4. `PRIVACY_SCREEN` — flag privacy-concern cases (name withheld from public log).
  5. `LOG` — write to establishment 300; maintain day counts as case evolves.
  6. `ANNUAL_SUMMARIZE` — generate 300A; capture certifying official; manage posting window.
  7. `SUBMIT` — export/transmit for electronic submission (e.g., ITA); RIDDOR/agency filings.
  8. `AMEND` — corrections with full audit (retroactive changes are logged, never silent).

- **User stories:**
  - `US-REC-01 — As a Site EHS Manager, I want a recordability determination proposed with the specific rule and reasoning, so that I make a consistent, defensible call in minutes instead of arguing from memory.`
    - Engine outputs: recordable? which rule test passed/failed? work-relatedness reasoning? treatment-level basis?
    - The human confirms or overrides; overrides require a documented reason. *AI/rules propose; human decides and is recorded as decider.*
  - `US-REC-02 — As a Corporate EHS Director, I want auto-generated 300/301/300A per establishment and per year, so that annual recordkeeping isn't a frantic spreadsheet reconstruction.`
    - Logs generate from the underlying cases; day counts auto-maintained with per-case caps.
    - 300A totals reconcile to the 300 lines automatically; discrepancies flagged.
  - `US-REC-03 — As a Site EHS Manager, I want privacy-concern cases automatically flagged so the employee's name is withheld from the posted 300, so that we protect worker dignity and comply with privacy provisions.`
    - Configured injury/illness types (e.g., certain sensitive cases) auto-suggest privacy handling.
    - Public/posting exports substitute "privacy case" for name; internal record retains identity under RLS.
  - `US-REC-04 — As a Corporate EHS Director, I want to prepare and export the electronic ITA submission for covered establishments, so that federal electronic reporting is one reviewed action, not a re-keying exercise.`
    - Establishment ITA applicability determined by size/industry rules.
    - Export matches the required schema; a human reviews and confirms before transmission. *Guardrail: no silent auto-submission to a government system.*
  - `US-REC-05 — As Legal/Compliance Counsel, I want every recordability decision, override, and amendment versioned with rule provenance, so that we can defend our determinations to an auditor or regulator years later.`
    - Immutable history: what was decided, under which rule version, by whom, and any later amendment with reason.
    - Point-in-time reconstruction of any past log as it stood on a given date.
  - `US-REC-06 — As a Site EHS Manager operating in the UK, I want RIDDOR reportability computed with its own deadlines and categories, so that international sites aren't forced through US logic.`
    - Jurisdiction pack applies the correct tests, categories, and deadlines per site.
    - Multi-jurisdiction orgs run parallel determinations from one incident.
  - `US-REC-07 — As an Auditor, I want to sample any case and see the full chain from incident facts to log line, so that I can verify recordkeeping integrity without a fishing expedition.`
    - One-click drill from a 300 line to its 301, medical basis (access-controlled), and determination rationale.
    - Read-only, timestamped, tamper-evident.

- **AI opportunities:**
  - **Work-relatedness reasoning aid:** given the narrative, lay out the arguments for/against work-relatedness against the rule tests — the human judges. *Guardrail: never the final decider; always shows the rule and uncertainty.*
  - **Anomaly detection on logs:** flag likely mis-classifications (e.g., DAFW recorded with zero days) and cross-site outliers suggesting inconsistent determination culture.
  - **Regulatory-change monitoring:** alert when a jurisdiction's rules change and which stored logic/version is affected. *Guardrail: proposes rule-pack updates for human/legal approval; never silently changes determination logic.*
  - **Narrative privacy-screen:** detect sensitive case types to suggest privacy handling.

- **Key integrations:** HRIS (hours worked, average employment — the denominators; establishment mapping); Occupational-health/EMR (treatment level, restrictions, day counts); government portals (OSHA ITA, HSE RIDDOR); BI/warehouse; document management (300A posting evidence).

- **KPIs / metrics:**
  - *Lagging (these ARE the regulatory metrics):* TRIR, DART, DAFW rate, other-recordable rate, case counts by column.
  - *Leading/quality:* determination consistency across sites; % determinations overridden; time-to-determination; recordkeeping audit findings; on-time 300A posting & ITA submission rate.

- **Regulatory drivers (illustrative):** OSHA 29 CFR 1904 (forms 300/301/300A, recording criteria, day counting, privacy-concern cases, ITA electronic submission); UK RIDDOR 2013; EU member-state reporting; Canadian provincial requirements. *Illustrative, not legal advice — customers configure and validate their own jurisdictional rules.*

- **Provocations & open questions:**
  1. If Onterris' rules engine proposes a recordability call and a regulator later disagrees, where does liability sit — and how do we make the "human confirmed" step meaningful rather than a rubber stamp?
  2. Recordability creates incentive to *under*-record (lower TRIR looks better). Should Onterris actively surface patterns that look like determination-gaming, even to the customer's own auditors — and will customers buy a product that polices them?
  3. Rule versioning is essential for defense, but rules change mid-year and cases span years. How do we decide which rule version governs a case that opened under old rules and closed under new ones?
  4. Privacy-concern handling protects the worker on the public log but the identity still lives in the system. Is "withheld from posting" enough, or should sensitive cases have deeper structural protection?
  5. Should international jurisdiction packs be Onterris-authored (liability, but consistency) or customer/partner-authored (safer for us, riskier for them)? What's the responsible model for a system of record that customers will treat as authoritative?

---

## Module: Behavior-Based Safety, Observations & Good Catches

- **One-liner:** Positive, high-volume observation of work-as-done — safe and at-risk behaviors and conditions — turned into leading indicators and coaching, without becoming a surveillance or quota trap.

- **Why it matters:** Observations are the highest-frequency leading indicator available and, done right, they shift culture from reactive to proactive and from blame to coaching. Done wrong (quotas, gotcha-style, blaming workers for systemic conditions), BBS becomes a hated, gamed compliance exercise. Onterris' stance: observations coach systems and behaviors, celebrate the positive, and feed the same causal taxonomy as investigations so "what we see" and "what hurts us" can be correlated.

- **Primary personas:** Frontline Worker (observer & observed); Supervisor / Team Lead; Site EHS Manager; Safety Committee/Worker Representative; Corporate EHS Director; EHS Data Analyst.

- **Key entities & data:**
  - **Observation** — `observation_id`, `type {behavior | condition | good_catch | safe_recognition}`, `category` (from safety taxonomy), `location_ref`, `observed_at`, `observer_ref` (may be anonymized), `observed_party` (**by default NOT individually identified** — role/crew level, not name), `at_risk_or_safe`, `conversation_had (bool)`, `barrier_to_safe_behavior` (why was the at-risk behavior "rational" to the worker?), `photos[]`, `linked_hazard_id?`.
  - **Observation Campaign** — themed focus (e.g., "line-of-fire month"), scope, target participation (not per-person quota).
  - **Coaching Conversation** — captured qualitatively; emphasis on the *system barrier* that made at-risk behavior easier than safe behavior.
  - **Recognition** — positive-observation acknowledgments feeding a culture feed.
  - Relationships: Observation → may spawn Hazard report / CAPA; aggregates into leading-indicator analytics keyed to the shared taxonomy.

- **Core workflows:**
  1. `CAPTURE` — observer logs behavior/condition, safe or at-risk, ideally with the "why was this the path of least resistance?" barrier note.
  2. `CONVERSATION` — for at-risk, a coaching dialogue (peer-to-peer preferred) is encouraged and logged qualitatively.
  3. `ROUTE` — conditions/systemic barriers become hazard reports or CAPA; behaviors feed trends.
  4. `AGGREGATE` — safe/at-risk ratios, category Paretos, participation by area.
  5. `CLOSE-THE-LOOP` — recognition posted; systemic barriers actioned.

- **User stories:**
  - `US-BBS-01 — As a Frontline Worker, I want to record a peer safety observation focused on the situation, not on naming and shaming a coworker, so that observations build trust instead of resentment.`
    - Default records role/crew and behavior category, not the individual's identity.
    - Capture prompts for the *system barrier* behind at-risk behavior, not just the behavior.
  - `US-BBS-02 — As a Site EHS Manager, I want safe-vs-at-risk trends by category and area, so that I can target coaching and engineering fixes where behavior drift is real.`
    - Pareto and trend of at-risk categories; drill to contributing observations.
    - At-risk clusters can convert to hazard/CAPA in one action.
  - `US-BBS-03 — As a Safety Committee/Worker Representative, I want assurance that observation data is never used for individual discipline, so that workers participate honestly.`
    - Policy-enforced: observation records are structurally de-identified for the observed party by default.
    - Any configuration that enables individual attribution is gated, logged, and visible to worker reps.
  - `US-BBS-04 — As a Corporate EHS Director, I want observation participation as a leading culture metric without per-person quotas, so that I measure engagement without incentivizing junk observations.`
    - Participation measured at team/site level; quality signals (conversation had, barrier identified) weighted over raw count.
    - Sudden volume spikes near reporting periods are flagged as possible gaming.
  - `US-BBS-05 — As a Frontline Worker, I want my "safe recognition" of a coworker doing the right thing to be visible and appreciated, so that safety is about catching people doing it right.`
    - Positive observations feed a recognition feed (opt-in visibility).
    - Balance metric: ratio of positive-to-corrective observations surfaced to leadership.
  - `US-BBS-06 — As an EHS Data Analyst, I want observation categories to share the causal taxonomy with investigations, so that I can test whether what we observe predicts what hurts us.`
    - Observations and incident causal factors join on the shared taxonomy.
    - Correlation views: do rising at-risk observations in a category precede incidents?

- **AI opportunities:**
  - **Barrier extraction:** from a short observation note, suggest the likely *system barrier* (why safe was harder than at-risk) to deepen coaching quality. *Guardrail: never labels a named individual; frames toward systems.*
  - **Gaming detection:** flag low-quality/duplicate/period-end-spike observations.
  - **Predictive correlation:** test and surface whether at-risk observation trends lead incident trends by category/area. *Guardrail: population-level insight only, never individual scoring.*
  - **Coaching prompt generator:** offer non-judgmental conversation openers for at-risk observations.

- **Key integrations:** Mobile capture; Hazard & CAPA modules; comms (recognition feed to Teams/Slack); LMS (link recurring at-risk behavior to targeted micro-training); HRIS for org/crew structure (not individual scoring).

- **KPIs / metrics:**
  - *Leading:* observations per period; safe-to-at-risk ratio; % at-risk with systemic barrier identified; participation by team; positive-to-corrective ratio; observation→action conversion.
  - *Correlation:* predictive lead of at-risk trends over incident trends.

- **Regulatory drivers (illustrative):** Not directly regulated, but supports ISO 45001 worker-participation and consultation (clause 5.4) and continual-improvement expectations. *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. BBS has a well-earned reputation for blaming workers for systemic problems. How opinionated should Onterris be — should it *refuse* to support individual-attribution and quota configurations, even if a customer demands them?
  2. If observation data is truly never usable for discipline, what happens when an observation reveals genuinely reckless behavior? Where does the firewall have to break?
  3. Anonymizing the observed party protects trust but limits pattern-detection at the individual level (which occasionally matters, e.g., an impaired worker). Is that trade-off always right?
  4. Predictive correlation ("at-risk observations predict incidents") is powerful and also the first step toward pre-crime scoring of crews. Where is the ethical stop line?
  5. Does gamified recognition eventually corrupt the signal the way quotas do, just more subtly?

---

## Module: Emergency Response & Crisis Management

- **One-liner:** Preparedness and live coordination for emergencies — drills, evacuation/muster accountability, mass notification, and after-action learning — because the worst day is when the system must work flawlessly.

- **Why it matters:** When a fire, release, active-threat, or natural disaster hits, minutes and headcount accuracy save lives. Preparedness (plans, drills, roles) and live coordination (who's accounted for, who to notify, what to do) are life-critical and heavily regulated. This is also where a "system of record" must degrade gracefully — it has to work when the network is down and hands are shaking.

- **Primary personas:** Emergency Response Coordinator (owner); Frontline Worker (evacuee/responder); Supervisor (muster warden); Site/Plant Manager; Site EHS Manager; Occupational Health Clinician; Environmental Manager (releases); Contractor Coordinator (visitors/contractors on site); Executive Leadership (crisis comms); Security.

- **Key entities & data:**
  - **Emergency Plan** — `plan_id`, `site_id`, `scenario_type {fire | chemical_release | medical | natural_disaster | active_threat | utility_failure | evacuation}`, `procedures`, `roles[]`, `evacuation_routes`, `muster_points[]`, `notification_matrix`, `resources` (extinguishers, spill kits, AEDs), `review_due`.
  - **Emergency Response Team roles** — warden, first-aider, spill responder, incident commander; competency/training links.
  - **Drill** — `drill_id`, `scenario`, `scheduled_at`, `actual_evac_time`, `muster_accountability_result`, `deficiencies[]`, `after_action_ref`; drills generate CAPA.
  - **Live Event / Activation** — `activation_id`, real emergency instance, `roll_call_state`, `unaccounted[]`, `timeline[]`, `notifications_sent[]`.
  - **Muster / Roll-call** — who is on site (from access control / sign-in / contractor logs) vs. who is accounted for at a muster point; the delta is the life-safety number.
  - **Notification** — templated, multi-channel (SMS/push/voice/PA/email), audience-scoped, delivery-confirmed.
  - Relationships: Plan **1—N** Drills; Drill/Activation **1—N** CAPA; Activation may spawn an Incident and Investigation.

- **Core workflows:**
  - **Preparedness loop:** `PLAN` → `TRAIN roles` → `SCHEDULE drill` → `RUN drill` → `MEASURE (evac time, accountability)` → `AFTER-ACTION + CAPA` → `REVISE plan`.
  - **Live activation state machine:** `TRIGGERED` → `NOTIFY (matrix fires)` → `EVACUATE/SHELTER` → `MUSTER (roll-call vs. on-site roster)` → `ACCOUNT (resolve unaccounted)` → `RESPOND` → `STAND-DOWN` → `AFTER-ACTION`.

- **User stories:**
  - `US-ERP-01 — As a Supervisor acting as muster warden, I want a live roll-call on my phone that shows exactly who is unaccounted for, so that responders know who might still be inside.`
    - Muster list is pre-populated from access-control/sign-in and updates as people check in.
    - Works offline/degraded; check-ins sync when possible and reconcile deterministically.
    - Unaccounted list is prominent, with last-known location if available.
  - `US-ERP-02 — As an Emergency Response Coordinator, I want to fire a scenario-scoped mass notification to the right audience in seconds, so that the right people act without alarming the whole company.`
    - Notification matrix targets by site/area/role/shift; multi-channel with delivery confirmation.
    - Templates are pre-approved; a live event can send in ≤2 taps. *Guardrail: destructive/wide-blast messages require confirmation and are logged.*
  - `US-ERP-03 — As an Emergency Response Coordinator, I want to schedule, run, and score drills with measured evacuation time and accountability rate, so that preparedness is proven, not assumed.`
    - Drill captures actual evac time and % accounted; benchmarks against target.
    - Deficiencies auto-generate CAPA; overdue drills are flagged per regulation.
  - `US-ERP-04 — As a Contractor Coordinator, I want on-site contractors and visitors included in muster accountability, so that no one on our site is invisible in an emergency.`
    - Contractor/visitor sign-in feeds the on-site roster and muster list.
    - Accountability delta includes non-employees; their emergency contacts are reachable.
  - `US-ERP-05 — As a Frontline Worker, I want a one-tap "I'm safe" check-in and clear evacuation guidance on my phone, so that in a real emergency I know where to go and can confirm I'm out.`
    - Check-in works with minimal connectivity; guidance shows nearest route/muster point.
    - Accessible design (large targets, high contrast, multilingual, works one-handed).
  - `US-ERP-06 — As an Environmental Manager, I want a chemical-release activation to pull the substance's response data and trigger the correct agency-notification path, so that a spill response is fast, correct, and reportable.`
    - Activation links to chemical catalog/SDS for response guidance and PPE.
    - Reportable-quantity check proposes agency notification timelines. *Guardrail: agency notification is human-confirmed.*
  - `US-ERP-07 — As a Site/Plant Manager, I want an after-action review generated from the activation timeline and accountability data, so that we actually learn from every drill and real event.`
    - Timeline, notifications, and accountability auto-assemble into an after-action draft.
    - Findings route to CAPA and plan revision.

- **AI opportunities:**
  - **After-action synthesis** from the event timeline, notification logs, and accountability data into a draft review.
  - **Drill-scenario generation** tailored to a site's hazards and past deficiencies.
  - **Notification drafting** with tone/clarity checks under stress. *Guardrail: pre-approved templates; human sends; never auto-broadcasts.*
  - **Muster reconciliation:** intelligently reconcile access-control, sign-in, and check-in sources to reduce false "unaccounted." *Guardrail: never auto-marks a missing person as safe — unaccounted must be human-cleared.*
  - **Plan gap-analysis** against scenario best practices and regulatory requirements.

- **Key integrations:** Access control / badge / turnstile systems (on-site roster — critical); visitor/contractor management; mass-notification platforms (SMS/voice/PA); fire/BMS/alarm panels; IoT gas/fire detection (auto-trigger); AED/first-aid asset tracking; local-emergency-services interfaces; wearables (man-down/no-motion detection).

- **KPIs / metrics:**
  - *Leading:* drills completed vs. required; average evacuation time; muster accountability rate; % ER roles trained/current; notification delivery/confirmation rate; plan-review currency; drill CAPA closure.
  - *Lagging:* real-activation response time; accountability gaps during real events.

- **Regulatory drivers (illustrative):** OSHA 1910.38 (Emergency Action Plans), 1910.157 (fire extinguishers/drills), 1910.120 HAZWOPER (emergency response to releases), 1910.156 (fire brigades); NFPA 101/72; EPA RMP emergency-response; local fire codes. *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. Life-safety features must work when the network, power, and cloud are down. How far does a "cloud system of record" go toward local/edge resilience, and what's the honest failure mode we must never have?
  2. Muster accuracy depends on knowing who's on site — but pervasive location tracking is a privacy and labor-relations minefield. What's the minimum tracking that saves lives without becoming surveillance?
  3. Should Onterris ever auto-trigger an activation from IoT detection (faster) given the cost of false alarms and evacuation fatigue? Who bears the liability of an automated evacuation that wasn't needed — or one that was suppressed?
  4. Wearable man-down detection can save a lone worker and also monitor workers continuously. Where is the consented, dignified line?
  5. In a real crisis, people ignore software and act on instinct. What is the *one* thing Onterris must do flawlessly in those first three minutes, and what should it deliberately *not* try to do?

---

## Module: Safety Communications (Toolbox Talks, Stand-Downs & Alerts)

- **One-liner:** Two-way safety communication — toolbox talks, stand-downs, and lessons-learned alerts — with proof of receipt and, crucially, a channel for the workforce to talk *back*.

- **Why it matters:** Lessons learned that don't reach the frontline in time are just paperwork; a fatal-incident alert that circulates a month later after another site has the same event is a systemic failure. Regulators and contracts increasingly require documented safety communication (attendance, acknowledgment). And communication that's one-way (management → worker) misses the point: the frontline sees the next incident coming and needs an easy way to say so. Onterris closes both loops — delivery *and* feedback.

- **Primary personas:** Site EHS Manager (author/curator); Supervisor / Team Lead (deliverer of toolbox talks); Frontline Worker (audience & responder); Corporate EHS Director (org-wide alerts); Contractor (must receive too); Safety Committee/Worker Representative; Executive Leadership (stand-down mandate).

- **Key entities & data:**
  - **Communication** — `comm_id`, `type {toolbox_talk | safety_alert | stand_down | bulletin | policy_update | lesson_learned}`, `title`, `content` (multi-format, multilingual), `severity/priority`, `source_incident_id?`, `target_audience` (site/area/role/crew/contractor), `acknowledgment_required (bool)`, `read_confirmation_type {view | quiz | signature}`, `effective_date`, `expiry/review_date`.
  - **Delivery / Acknowledgment** — per-recipient `delivered_at`, `acknowledged_at`, `comprehension_check_result?`, `signature_ref?` (proof of receipt).
  - **Toolbox Talk Session** — `session_id`, `deliverer_ref`, `attendees[]` (roster + sign-in, incl. contractors), `location`, `discussion_notes`, `worker_feedback[]`.
  - **Feedback / Response** — worker replies, questions, or "this applies to us too / this won't work here" — routed back to author, can spawn hazard reports.
  - Relationships: Communication often **derived-from** an Incident/Investigation (auto lesson-learned); feedback **spawns** Hazard reports; attendance feeds training/competency records.

- **Core workflows:**
  1. `AUTHORING` — create or auto-draft from an incident's lessons; set audience, priority, acknowledgment type.
  2. `TARGET & PUBLISH` — scope audience; multi-channel push; multilingual variants.
  3. `DELIVER` — toolbox-talk session (in-person, roster + sign-in) or direct push (alerts).
  4. `ACKNOWLEDGE` — view/quiz/signature captured per recipient.
  5. `FEEDBACK` — workers respond; questions/objections route to author; can become hazard reports.
  6. `TRACK & ESCALATE` — un-acknowledged recipients chased; coverage dashboard.
  7. `REVIEW/EXPIRE` — content review cycle; supersede outdated guidance.

- **User stories:**
  - `US-COMM-01 — As a Corporate EHS Director, I want to push a serious-incident safety alert to every similar operation within minutes and see who's read it, so that lessons travel faster than the next incident.`
    - Audience targeting by operation type/hazard profile across sites.
    - Real-time read/acknowledgment coverage with un-read follow-up.
  - `US-COMM-02 — As a Supervisor / Team Lead, I want to run a toolbox talk from my phone with a digital sign-in for my crew (including contractors), so that delivery and attendance are proven without paper.`
    - Roster pre-loaded; attendees sign in on device (or scan); contractors included.
    - Discussion notes and worker questions captured in the session record.
  - `US-COMM-03 — As a Frontline Worker, I want to receive safety messages in my language and ask a question or push back right there, so that communication is a conversation, not a lecture I sign to make it disappear.`
    - Multilingual content; comprehension check optional.
    - One-tap question/feedback routes to the author and can become a hazard report.
  - `US-COMM-04 — As a Site EHS Manager, I want lessons-learned alerts auto-drafted from a closed investigation, so that valuable learning isn't lost to the effort of writing it up.`
    - Draft alert assembles the de-identified what/why/what-to-do from the investigation.
    - Human edits and approves before distribution. *Guardrail: de-identification is verified; no medical/PII leaks; author approves.*
  - `US-COMM-05 — As an Executive Leader, I want to launch a company-wide safety stand-down with tracked completion by site, so that a serious event triggers a visible, accountable pause-and-reflect.`
    - Stand-down campaign with per-site completion tracking and content pack.
    - Executive dashboard shows coverage and outstanding sites.
  - `US-COMM-06 — As a Contractor, I want to receive and acknowledge site-specific safety alerts relevant to my crew, so that non-employees aren't the weak link in a hazard everyone else was warned about.`
    - Contractor audiences included in targeting and acknowledgment tracking.
    - Coverage reporting distinguishes employee vs. contractor acknowledgment.
  - `US-COMM-07 — As a Safety Committee/Worker Representative, I want to see aggregated worker feedback and questions from communications, so that I can represent recurring concerns that management messaging isn't addressing.`
    - Feedback themes aggregated (with worker anonymity options).
    - Recurring "this won't work here" signals flagged as adoption risks.

- **AI opportunities:**
  - **Auto-draft lessons-learned** from investigations, de-identified and audience-appropriate. *Guardrail: PII/medical redaction verified; human approves; regulatory/policy content never auto-published.*
  - **Multilingual translation** of safety content with a human/back-translation check for high-stakes messages.
  - **Reading-level & clarity adaptation** for the actual frontline audience.
  - **Feedback theme clustering** to surface recurring worker concerns.
  - **Targeting recommendation:** "this alert is relevant to these 12 operations based on shared hazard profile."
  - **Comprehension-question generation** from content (human-reviewed).

- **Key integrations:** Comms channels (Teams/Slack/SMS/email/digital signage/PA); LMS/training (attendance → competency); HRIS (audience/org structure); contractor management; digital-signage/kiosks for non-desk workers; document management (versioned policy content).

- **KPIs / metrics:**
  - *Leading:* alert reach & time-to-acknowledge; acknowledgment coverage %; toolbox-talk frequency/participation; comprehension-check pass rate; worker feedback volume & response time; lesson-learned cycle time (incident close → alert issued).
  - *Engagement:* two-way ratio (feedback per broadcast) as a culture signal.

- **Regulatory drivers (illustrative):** OSHA hazard-communication and training-documentation expectations; ISO 45001 clause 7.4 (communication) and 5.4 (consultation & participation); contractual safety-communication requirements. *Illustrative, not legal advice.*

- **Provocations & open questions:**
  1. Acknowledgment tracking easily becomes "click to make it go away" theater. What actually proves a message was *understood* and *changed behavior*, versus merely delivered?
  2. Auto-drafting lessons-learned from incidents risks leaking identity or medical detail even when de-identified ("everyone knows who that was"). How aggressively must Onterris guard against re-identification in small sites?
  3. If workers push back ("this control won't work here") and are ignored, we've documented the warning that precedes the next incident. Does capturing dissent create legal exposure that tempts orgs to *not* capture it — and how do we make honesty the safer choice?
  4. How do we reach the genuinely disconnected frontline — no company email, no smartphone, shared kiosks, language barriers — without excluding the workers most exposed to hazards?
  5. Two-way communication invites volume management can't handle. If workers speak up and get silence, we've made futility worse than a one-way channel. What's the minimum responsiveness commitment the platform should enforce?

---

## Cross-module synthesis (this domain)

- **Module count:** 7 modules — Hazard/Near-Miss Reporting; Incident Management; Investigation & RCA; CAPA & Effectiveness Verification; OSHA & Regulatory Recordkeeping; Behavior-Based Safety & Observations; Emergency Response & Crisis; Safety Communications.
- **The golden thread:** a single event flows Hazard → Incident → Investigation → Cause → CAPA → Verification → Recordkeeping → Communication, with every hop preserving lineage in the immutable ledger. This end-to-end traceability — from a gloved worker's 20-second photo to a verified, effective, communicated systemic fix — is the product's core claim to being a *system of record*, not a chatbot.
- **Two-boundary privacy model:** operational record (broadly visible under RLS) vs. medical/identity record (clinician-only, stricter RLS) — structural, not policy.
- **Leading-indicator spine:** near-miss ratio, observation quality, action-closure latency, and communication two-way ratio are surfaced with the same prominence as TRIR, resisting lagging-metric tunnel vision.
- **Differentiation vs. Gensuite/Cority/Benchmark/Intelex:** (1) capture speed & offline reality on the plant floor; (2) effectiveness verification as a hard gate; (3) explainable, versioned recordability rules; (4) dignity/Just-Culture built into the schema; (5) environmental release as a first-class safety event, true to "For Planet & Progress."
