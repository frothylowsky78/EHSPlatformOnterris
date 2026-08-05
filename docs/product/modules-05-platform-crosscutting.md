# 05 — Platform & Cross-Cutting Capabilities

> **Onterris** — an enterprise EHS *system of record*. Backbone: Next.js / Node + Postgres with Row-Level Security. Ethos: **"For Planet & Progress."**
>
> This document specifies the **horizontal foundations** — the rails every EHS module (Incidents, Inspections, Chemical Management, LOTO/Permits, Emissions, Occupational Health, Audits, Training) stands on. Nothing here is a feature for its own sake: each capability is a *shared primitive* that a domain module composes. The thesis is simple and aggressive — **the monoliths (Gensuite, Cority, Intelex, VelocityEHS) win modules and lose the platform.** They bolt configurability on top of rigid schemas, treat mobile as a companion app, and treat AI as a marketing bullet. Onterris inverts that: a governed, multi-tenant, offline-capable, extensible platform where every module inherits identity, workflow, notifications, audit, and intelligence for free.

---

## 0. Platform Design Principles (read this first)

These principles are load-bearing constraints referenced by every module below.

1. **RLS is the isolation guarantee, not a convention.** Tenant, site, and data-wall isolation is enforced in Postgres via Row-Level Security policies keyed off request-scoped session variables (`app.tenant_id`, `app.actor_id`, `app.role_set`, `app.site_scope`, `app.purpose`). Application code *cannot* opt out. A bug in a Node handler must not be able to leak another tenant's row. This is the single most important trust property of the system.
2. **Data walls are first-class, not afterthoughts.** Medical/occupational-health data, legally-privileged data, and general EHS data live behind distinct access purposes. A Site EHS Manager who can see an injury *incident* must not automatically see the *clinical record* it generated. Enforced at the row and column level, logged on every access.
3. **Offline is the default assumption on the plant floor,** not an edge case. Field capture must complete with zero connectivity and reconcile deterministically later. Sync conflicts are a product surface, not a crash.
4. **Everything is configurable without a deploy.** Custom fields, forms, object types, workflows, notification rules, dashboards, and localizations are tenant data, not code. A Corporate EHS Director rolls out a new hazard form to 40 sites without engaging engineering.
5. **AI is grounded or it is silent.** Any AI surface that touches regulatory, medical, or safety guidance must cite retrieved source spans or explicitly decline. Hallucinated OSHA/ISO/REACH guidance is a legal liability, not a UX nuisance. No invented citations, ever.
6. **Every state change is an event.** An append-only event log underlies audit trail, notifications, analytics, integrations, and AI retrieval. Modules emit domain events; the platform fans them out.
7. **Accessibility and localization are non-negotiable.** WCAG 2.2 AA minimum; the frontline workforce is multilingual, gloved, in noise, and often on shared devices.

**Canonical hierarchy (the "org tree"):** `Tenant → Region → Business Unit → Site → Area/Zone → Sub-area`. Assets, people, permits, and permissions all attach to nodes on this tree. Scope inheritance flows down; roll-ups flow up.

---

## Module: Identity, Access & Multi-Tenancy (IAM)

- **One-liner:** The tenant-isolated identity and authorization backbone — SSO, RBAC + ABAC, org hierarchy, data residency, and RLS-enforced data walls — that every other module trusts implicitly.
- **Why it matters:** EHS data is among the most sensitive in an enterprise: injuries, medical restrictions, exposure monitoring, near-miss confessions, whistleblower reports, litigation holds. Get isolation wrong once and you have a breach, a lawsuit, or a chilled reporting culture. Incumbents bolt roles onto a shared schema and pray; Onterris makes the database itself the enforcement boundary.
- **Primary personas:** System Administrator, Legal/Compliance Counsel, Occupational Health Clinician, Corporate EHS Director, Site EHS Manager, external Contractor, Internal/External Auditor.
- **Key entities & data:**
  - `Tenant` (data-residency region, subscription tier, feature flags, retention policy set)
  - `OrgNode` (self-referencing tree: region/BU/site/area; residency override per node)
  - `Principal` (user, service account, contractor, kiosk device)
  - `Identity` / `FederatedIdentity` (Keycloak-issued subject, IdP source, MFA state)
  - `Role`, `Permission`, `RoleBinding` (bound at an org-node scope, time-boxed)
  - `Attribute` (clearance level, certification, purpose grants, project membership)
  - `DataWall` / `PurposeGrant` (medical, legal-privileged, HR-confidential, general-EHS)
  - `AccessDecisionLog` (every allow/deny, with policy id and reason)
- **Core workflows / mechanics:**
  - **SSO/OIDC via Onterris IDP (Keycloak):** Onterris runs Keycloak as its IdP, brokering to customer IdPs (Azure AD/Entra, Okta, Ping, ADFS, Google) over OIDC/SAML. SCIM 2.0 for provisioning/deprovisioning; JIT provisioning with attribute mapping. Contractors get scoped, time-boxed external identities (invite → verify → expire).
  - **RBAC + ABAC hybrid:** Coarse role grants gate *capability* ("can approve permits"); attributes gate *scope and context* ("only at sites where you hold the Authorized Person cert, during your shift, for non-privileged records"). Policy engine compiles role+attribute+scope into the RLS session context on every request.
  - **RLS enforcement:** Each connection sets `app.*` session GUCs from a signed request context. Postgres RLS policies on every tenant table check `tenant_id = current_setting('app.tenant_id')` plus site-scope containment plus purpose match. No table is exempt; the migration linter fails CI if a tenant table lacks an RLS policy.
  - **Data walls / medical-legal separation:** Clinical and privileged tables carry a `purpose` classification. Access requires an explicit `PurposeGrant` in the session context; a general EHS role never carries the medical purpose. "Break-glass" emergency access to medical data is possible but forces a reason, notifies the Clinician + Counsel, and writes an immutable log entry.
  - **Data residency:** Tenant (and optionally OrgNode) pins a storage region; row placement and backups honor it. Cross-region reporting uses aggregated, de-identified projections, never raw row movement.
  - **Delegation & impersonation:** Admins can delegate scoped authority (vacation coverage) and support can impersonate *with consent + full logging*; impersonation is watermarked in the UI and every action is attributed to both principals.
- **User stories:**
  - `US-IAM-01 — As a System Administrator, I want to federate our corporate Entra ID via OIDC through the Onterris IDP, so that employees sign in with existing credentials and MFA without a separate password.`
    - Login completes via OIDC authorization-code + PKCE; no local password is stored for federated users.
    - Group/claim mappings translate to Onterris roles and org-node scopes at first login and on each token refresh.
    - Disabling a user upstream revokes Onterris access within one SCIM sync cycle (≤ configurable, default 15 min) or immediately on next token validation.
  - `US-IAM-02 — As a System Administrator, I want role bindings scoped to org-tree nodes with optional expiry, so that a temporary site lead gets exactly the access they need and it lapses automatically.`
    - A binding of Role×OrgNode×[start,end] is enforced; access outside the window is denied and logged.
    - Scope inheritance: a binding at a Business Unit applies to all child sites unless explicitly excluded.
    - Expired bindings appear in an access-review report and trigger no access.
  - `US-IAM-03 — As Legal/Compliance Counsel, I want privileged investigation records walled off from general EHS roles, so that attorney-client privilege is preserved and cannot be inadvertently waived.`
    - Records flagged privileged are invisible (not merely read-blocked) to principals lacking the legal purpose grant.
    - Any access is logged with principal, purpose, timestamp, and record id, exportable for a privilege log.
    - Bulk export and AI retrieval both respect the wall; privileged content never enters a general-purpose embedding index.
  - `US-IAM-04 — As an Occupational Health Clinician, I want clinical records separated from the EHS incident that spawned them, so that a supervisor sees "restricted duty: yes" but never the diagnosis.`
    - The incident shows a derived, non-clinical status flag; the underlying medical row requires the medical purpose grant.
    - Break-glass access by a non-clinician forces a reason and notifies me and Counsel immediately.
    - Column-level masking hides diagnosis/PHI fields even to roles that can open the medical record for administrative reasons.
  - `US-IAM-05 — As a Contractor Coordinator, I want to invite an external contractor with site- and date-scoped access, so that they can complete their permit and induction and then lose access automatically.`
    - Invite produces a time-boxed external identity with MFA required and no standing access after the end date.
    - Contractor sees only their own company's records plus assigned tasks at the specified site/area.
    - Coordinator can revoke instantly; revocation cascades to mobile/offline tokens on next connectivity.
  - `US-IAM-06 — As a System Administrator, I want a "who can see this record and why" explainer, so that I can answer audit and DSAR questions confidently.`
    - Given any record, the system lists principals with access, the granting role/attribute/purpose, and scope path.
    - The explanation reflects live RLS policy evaluation, not a cached guess.
    - Output is exportable and timestamped for audit evidence.
  - `US-IAM-07 — As an Internal Auditor, I want an access-review campaign that surfaces over-privileged and stale bindings, so that we can enforce least privilege quarterly.`
    - The system generates per-manager attestation packets of their reports' access with last-used dates.
    - Un-attested or rejected bindings are queued for revocation via workflow.
    - Segregation-of-duties conflicts (e.g., same person raises and approves a permit) are flagged.
  - `US-IAM-08 — As a Corporate EHS Director, I want to model our real org hierarchy including matrixed BUs and shared sites, so that reporting roll-ups and access both follow reality.`
    - A site can roll up to multiple parents (geographic + business-line) with distinct scope semantics.
    - Moving a site in the tree re-scopes access and analytics without data migration.
    - Residency pins are preserved when nodes are re-parented across regions (or the move is blocked with a clear reason).
- **AI opportunities:**
  - Anomaly detection over `AccessDecisionLog`: flag improbable access patterns (a night-shift welder reading medical records at 3 a.m.).
  - Natural-language access queries ("show everyone who can approve confined-space permits at Gulf sites") — *grounded strictly in live policy data, never inferred.*
  - Role-mining assistant that proposes least-privilege role definitions from observed usage — recommendations only, human-approved.
  - **Governance line:** AI never *grants* access and never *widens* a data wall; it can only surface, propose, and explain. Access decisions remain deterministic in the policy engine + RLS.
- **Key integrations:** Keycloak (IdP), Azure AD/Entra, Okta, Ping, SCIM 2.0 provisioning, HRIS (worker master + org tree source of truth), corporate MFA, SIEM (log forwarding).
- **KPIs / metrics:** % users via SSO; mean time to deprovision; standing-vs-expiring binding ratio; break-glass events per quarter (with review rate 100%); access-review completion rate; zero cross-tenant leakage incidents (hard target); policy-decision p95 latency < 10 ms.
- **Non-functional requirements:** RLS on 100% of tenant tables (CI-enforced); authz decision p95 < 10 ms cached; support 500+ sites / 250k principals per tenant; residency honored per region with no cross-region raw-row egress; all access logs immutable and 7-year retained; WCAG 2.2 AA login flows including passkeys.
- **Provocations & open questions:**
  - Where exactly is the medical/EHS/legal boundary when a single injury photo shows both a hazard *and* a wound? Do we split the artifact, mask regions, or classify the whole?
  - Should worker-submitted near-miss reports support *true anonymity* (no principal linkage even to admins), and how does that coexist with an immutable, attributable audit trail?
  - Can RLS scale to per-row purpose checks at analytics volumes, or do we need a separate governed read model (and how do we keep the two policies from drifting)?
  - When a customer offboards Onterris, what is the cryptographically-verifiable proof that their tenant's data — including backups and embeddings — is destroyed?
  - Break-glass is necessary but abusable — what is the right friction that saves a life in an emergency without normalizing clinical snooping?

---

## Module: Workflow & Automation Engine (WF)

- **One-liner:** A configurable state-machine, assignment, approval, escalation, and scheduling engine that turns any EHS object into a governed process without code.
- **Why it matters:** Every EHS discipline is a lifecycle — a near-miss becomes an investigation becomes corrective actions becomes verification. Incumbents hard-code these flows; Onterris makes them tenant-editable so a Corporate Director standardizes globally while a site tailors locally. This is the reusable engine behind incidents, CAPAs, permits, inspections, MOC, and audits.
- **Primary personas:** Corporate EHS Director, Site EHS Manager, Supervisor/Team Lead, System Administrator, Procurement/Chemical Approver, EHS Data Analyst.
- **Key entities & data:**
  - `WorkflowDefinition` (versioned; states, transitions, guards, actions, SLAs)
  - `WorkflowInstance` (bound to a domain object; current state, history)
  - `Transition` (from/to, required role/attribute, conditions, side-effects)
  - `Assignment` (assignee resolution: named user, role@scope, round-robin, load-balanced)
  - `Approval` / `ApprovalChain` (serial/parallel, quorum, delegation)
  - `SLA` / `Escalation` (timers, business calendars, ladders)
  - `RecurrenceRule` (RRULE-based scheduled task generation)
  - `AutomationRule` (event → condition → action, tenant-authored)
- **Core workflows / mechanics:**
  - **Visual state-machine designer:** Corporate authors a workflow (states, guarded transitions, entry/exit actions) with versioning and controlled promotion (draft → published → deprecated). Running instances stay on their pinned version; new instances use the latest.
  - **Assignment resolution:** Assignees resolve dynamically — "the on-shift supervisor of the area," "the industrial hygienist for this exposure agent," round-robin within a role at a site, or load-balanced by open workload. Reassignment on absence via delegation calendar.
  - **Approvals:** Serial, parallel, and quorum approvals; conditional chains (cost > $X adds a second approver); auto-approve on timeout only where policy explicitly allows.
  - **SLAs, escalations, business calendars:** Timers respect site working calendars, shifts, and holidays. Breach triggers an escalation ladder (remind → escalate to manager → escalate to director → page). SLAs are per-transition and per-severity.
  - **Recurring tasks & calendars:** RRULE-based generation of inspections, calibrations, drills, permit renewals; auto-materializes tasks into assignees' queues with lead-time and skip/holiday handling.
  - **Guardrails:** Transitions can require preconditions (e.g., "cannot close a corrective action without evidence attached and a verifier sign-off"). This is where EHS rigor lives.
- **User stories:**
  - `US-WF-01 — As a Corporate EHS Director, I want to design a standard incident-investigation workflow once and publish it to all sites, so that every location follows the same rigor while local variants stay controlled.`
    - Definitions are versioned; publishing does not disrupt in-flight instances.
    - Sites may extend (add states) only within governance guardrails set corporately.
    - A diff view shows what a site changed versus the corporate baseline.
  - `US-WF-02 — As a Site EHS Manager, I want corrective actions to auto-assign to the responsible role and escalate on SLA breach, so that nothing stalls silently.`
    - Assignee resolves by role@area even as personnel change.
    - At 75% of SLA the assignee is reminded; at breach the supervisor is escalated; at 150% the site manager.
    - All timers respect the site's working calendar and shift pattern.
  - `US-WF-03 — As a Procurement/Chemical Approver, I want a multi-stage approval for introducing a new chemical, so that IH, environmental, and procurement sign off before it enters a site.`
    - Parallel approvals from IH and Environmental plus serial procurement sign-off.
    - Any rejection returns the request with required-changes notes and re-routes on resubmission.
    - Approval context (SDS, exposure assessment) is attached and immutable once approved.
  - `US-WF-04 — As a Supervisor/Team Lead, I want recurring monthly inspections to appear in my queue with the right checklist, so that I never track due dates in a spreadsheet.`
    - Tasks materialize on schedule with lead time and the correct form version.
    - Missed tasks escalate and are visible in compliance dashboards.
    - Holiday/shutdown calendars shift or skip generation per policy.
  - `US-WF-05 — As a System Administrator, I want a no-code automation-rule builder (event → condition → action), so that we can wire "high-severity incident → notify plant manager + open regulatory-reporting task" without engineering.`
    - Rules trigger on domain events with filter conditions on payload fields.
    - Actions include create task, send notification, set field, call webhook, start sub-workflow.
    - Rules are testable in a dry-run mode against historical events before activation.
  - `US-WF-06 — As an EHS Data Analyst, I want full transition history with timestamps and actors on every instance, so that I can compute true cycle times and find bottlenecks.`
    - Every transition logs actor, from/to, duration in prior state, and reason.
    - Time-in-state is queryable across instances for bottleneck analysis.
    - SLA breaches are tagged and attributable to a state and owner.
  - `US-WF-07 — As a Site EHS Manager, I want delegation coverage so that when an approver is on leave, approvals route to their backup automatically, so that processes don't freeze.`
    - Delegation is date-bounded and scoped to specific approval types.
    - Delegated approvals are attributed to the delegate on behalf of the principal in the audit trail.
    - Overlapping delegations resolve by explicit precedence, never silently drop.
- **AI opportunities:**
  - Bottleneck detection: cluster instances by where they stall and suggest SLA or assignment fixes.
  - Draft a workflow from a plain-English policy description ("we require a 5-why and a verification step") — human reviews before publish.
  - Predict likely-to-breach instances from current-state features and nudge owners early.
  - Suggest optimal assignee by skill/availability/workload — recommendation, never auto-close of safety-critical steps without human sign-off.
- **Key integrations:** Calendar systems (business/holiday calendars), HRIS (org/shift data for assignment), notification engine, event bus, domain modules (as workflow hosts).
- **KPIs / metrics:** Median action-closure time; SLA-breach rate; % auto-assigned vs. manual; recurring-task completion rate; workflow-config self-service rate (changes done without engineering); on-time closure %.
- **Non-functional requirements:** Transition evaluation p95 < 100 ms; support 10k+ concurrent active instances per tenant; deterministic replay of instance history; workflow versions immutable once published; designer usable by non-technical admins (WCAG AA).
- **Provocations & open questions:**
  - How much local deviation from a corporate workflow is healthy tailoring versus dangerous fragmentation — and who arbitrates?
  - Should the engine ever auto-close a safety-critical action on timeout, or is a stalled action always safer than a falsely-closed one?
  - Can we express EHS regulatory deadlines (OSHA recordkeeping, 8-hour fatality reporting) as SLAs without them silently drifting when regulations change?
  - Where is the line between "workflow" and "app" — at what point does the no-code engine need real logic (loops, calculations) and do we risk building a bad programming language?

---

## Module: Notifications & Engagement (NOTIF)

- **One-liner:** A multi-channel, escalation-aware, worker-friendly notification fabric with digests, quiet hours, and delivery guarantees that every module publishes to.
- **Why it matters:** An EHS platform that doesn't reach the right person at the right moment is a filing cabinet. But over-notifying burns out the workforce and trains people to ignore alerts — dangerous in a safety context. Onterris treats attention as a scarce, protected resource with governed escalation.
- **Primary personas:** Frontline Worker, Supervisor/Team Lead, Site EHS Manager, Emergency Response Coordinator, Corporate EHS Director, System Administrator.
- **Key entities & data:**
  - `NotificationTemplate` (localized, channel-variant, with variables)
  - `Channel` (in-app, push, email, SMS, voice/PA, MS Teams/Slack, webhook)
  - `Subscription` / `Preference` (per-user, per-event-type, per-channel, quiet-hours)
  - `EscalationLadder` (steps, wait, acknowledge-to-stop semantics)
  - `Digest` (batched, scheduled roll-ups)
  - `DeliveryReceipt` (sent/delivered/read/acknowledged, per channel)
- **Core workflows / mechanics:**
  - **Multi-channel with fallback:** An event maps to a template rendered per channel; delivery falls back (push → SMS → voice) until acknowledged for critical alerts. Non-critical items batch into digests.
  - **Escalation ladders with acknowledgment:** Emergency alerts (gas release, evacuation) page a rotation; unacknowledged within N seconds escalates to the next responder. Acknowledgment stops the ladder and is logged.
  - **Quiet hours & worker-friendly comms:** Respect shift patterns and quiet hours for non-urgent messages; override only for true emergencies. Language and reading level tuned for the frontline; icon-forward, plain-language, translated.
  - **Digests:** Managers get a morning digest (open actions, overdue items, new incidents) instead of 40 pings. Executives get weekly roll-ups.
  - **Preference center & consent:** Users manage channels and opt-in states; SMS honors carrier compliance (STOP/HELP). Emergency channels are non-optional by policy.
  - **Delivery guarantees & idempotency:** At-least-once delivery with dedupe; receipts feed audit and analytics ("was the evacuation order acknowledged?").
- **User stories:**
  - `US-NOTIF-01 — As an Emergency Response Coordinator, I want a critical alert to escalate through a responder rotation until acknowledged, so that a gas release is never met with silence.`
    - Unacknowledged alerts escalate to the next responder within a configured interval.
    - Acknowledgment by any responder stops escalation and is timestamped and attributed.
    - Delivery + acknowledgment are logged as compliance evidence.
  - `US-NOTIF-02 — As a Frontline Worker, I want notifications in my language at a plain reading level with clear actions, so that I understand what to do without a manual.`
    - Templates render in the worker's preferred language with iconography.
    - Each actionable notification has a single clear primary action deep-linking into the app.
    - Messages avoid jargon and pass a configured reading-level check.
  - `US-NOTIF-03 — As a Site EHS Manager, I want a daily digest of overdue actions and new incidents instead of constant pings, so that I stay informed without alert fatigue.`
    - Non-urgent events batch into a scheduled digest at my chosen time.
    - Urgent events (high-severity incident) still arrive immediately.
    - Digest content respects my site scope and data walls.
  - `US-NOTIF-04 — As a Frontline Worker, I want quiet hours honored for routine messages, so that a training reminder doesn't wake me after a night shift.`
    - Non-urgent notifications defer past quiet hours defined by my shift.
    - Emergency notifications override quiet hours by policy and say why.
    - I can see deferred items in-app without a push.
  - `US-NOTIF-05 — As a System Administrator, I want to configure which events notify which roles on which channels, so that we tune signal-to-noise per site without code.`
    - Event→audience→channel routing is tenant-editable with preview.
    - Changes are versioned and auditable.
    - A "notification simulator" shows who would be notified for a sample event.
  - `US-NOTIF-06 — As a Supervisor/Team Lead, I want to know whether my team acknowledged a safety stand-down, so that I can follow up with those who didn't.`
    - Read/acknowledge receipts are visible per recipient.
    - Non-acknowledgers are listed for targeted follow-up.
    - Acknowledgment is exportable as toolbox-talk evidence.
  - `US-NOTIF-07 — As a Corporate EHS Director, I want executive weekly roll-ups auto-composed from the week's events, so that leadership stays engaged without manual reporting.`
    - Roll-up aggregates KPIs and notable events across scope.
    - AI-drafted narrative is grounded in the underlying data with drill-down links.
    - Delivery respects executive channel preferences.
- **AI opportunities:**
  - Smart batching/prioritization: learn which alerts a role acts on vs. ignores and tune digest composition (with guardrails so safety-critical is never suppressed).
  - Auto-translate and reading-level-adapt worker messages — human-reviewed templates, AI fills variables only within approved templates.
  - Draft executive digest narratives grounded strictly in the period's data with citations to source records.
  - Fatigue detection: warn admins when notification volume to a role predicts disengagement.
  - **Governance line:** AI may re-order and summarize but must never *suppress* an emergency or safety-critical notification; that class is policy-pinned as always-deliver.
- **Key integrations:** Push (APNS/FCM), email (SES/SendGrid), SMS/voice (Twilio), MS Teams/Slack, PA/mass-notification systems, calendar, event bus.
- **KPIs / metrics:** Delivery success rate; median time-to-acknowledge for critical alerts; digest open rate; opt-out rate (a leading indicator of fatigue); % emergency alerts acknowledged; notification-driven action completion.
- **Non-functional requirements:** Critical-path delivery initiated < 5 s from event; at-least-once with idempotent dedupe; graceful degradation if a channel provider is down (auto-failover); WCAG AA in-app center; localization for all worker-facing templates; TCPA/GDPR-compliant consent handling.
- **Provocations & open questions:**
  - How do we prevent the "boy who cried wolf" effect — when everything is urgent, nothing is? Who owns the tenant's severity taxonomy?
  - Should emergency mass-notification be Onterris-native or always delegated to a dedicated system of record for life-safety (and what's our liability either way)?
  - Can a worker on a shared kiosk have meaningful notification privacy, or do we need per-person device pairing?
  - What is the right acknowledgment semantic for a 200-person evacuation — individual receipts, or headcount-by-muster-point?

---

## Module: Mobile & Offline-First Field Capture (MOB)

- **One-liner:** A field-grade mobile experience — offline-by-default capture, QR/NFC scanning, photo/voice, kiosk mode, and deterministic sync — built for gloved hands in noisy, disconnected plants.
- **Why it matters:** EHS happens where the work happens: the plant floor, the tank farm, the tunnel, the rig — places with no signal, hard hats, and gloves. Incumbent "mobile" is usually a responsive web wrapper that dies without connectivity. This is where Onterris wins the frontline. If capture isn't effortless offline, near-misses go unreported and the whole system-of-record is starved of data.
- **Primary personas:** Frontline Worker, Supervisor/Team Lead, Contractor, Industrial Hygienist, Occupational Health Clinician (field triage), Emergency Response Coordinator.
- **Key entities & data:**
  - `OfflineRecord` (locally-persisted draft with client-generated ULID, schema version)
  - `SyncQueue` / `SyncOperation` (ordered, retryable, conflict-tagged)
  - `MediaAsset` (photo/video/voice with on-device compression + EXIF/geo/time)
  - `ScanEvent` (QR/NFC/barcode → asset/location resolution)
  - `DeviceRegistration` (device id, kiosk mode, paired user, encryption state)
  - `ConflictResolution` (strategy + audit of merges)
- **Core workflows / mechanics:**
  - **Offline-first data model:** Every capture form works fully offline against a local store (IndexedDB/SQLite). Records get client ULIDs, carry the form's schema version, and validate locally. The UI never blocks on the network.
  - **Deterministic sync & conflict handling:** On connectivity, a sync engine replays operations in order with server reconciliation. Conflicts (server changed the same field) surface as a resolvable diff, never a silent overwrite or crash. Last-writer-wins is *not* the default for safety data; field-level merge + human resolution for conflicts on critical fields.
  - **QR/NFC/barcode scanning:** Scan an asset tag or location placard to auto-context a form ("inspecting Pump P-101 in Area 4"). NFC for durable asset tags; QR for printed placards; supports offline resolution against a synced asset cache.
  - **Rich capture:** Photo/video with on-device annotation (circle the hazard), voice notes with on-device transcription queued for server refinement, geo/time stamping, and low-light/high-noise-tolerant UX.
  - **Kiosk & shared-device mode:** A wall-mounted or shared tablet where workers badge/scan in, submit a report, and auto-sign-out — no personal login friction, no lingering session. Anonymous near-miss submission supported.
  - **Wearables & sensors:** Ingest from wearables (gas, heart-rate, fall, noise dosimetry) and surface alerts; hands-free capture via voice for confined-space or at-height work.
  - **Resilience:** Local encryption at rest, capped local retention, background sync, resumable uploads for large media on flaky links, and a visible sync/health indicator so workers trust their data is safe.
- **User stories:**
  - `US-MOB-01 — As a Frontline Worker, I want to report a near-miss with a photo and voice note while completely offline, so that I capture it at the moment without hunting for signal.`
    - The full form, photo annotation, and voice capture work with airplane mode on.
    - The record persists locally and shows a clear "will sync" status.
    - On reconnect it uploads automatically with media intact and appears server-side unchanged in meaning.
  - `US-MOB-02 — As a Frontline Worker, I want to scan an asset's QR/NFC tag to start the right inspection pre-filled with that asset and location, so that I don't retype IDs with gloves on.`
    - Scanning resolves the asset/location from an offline cache and pre-fills context.
    - Unknown tags offer a "register this asset" fallback.
    - Scan events are logged for chain-of-custody on inspections.
  - `US-MOB-03 — As a Supervisor/Team Lead, I want a shared kiosk at the shop entrance for quick hazard reports, so that workers without smartphones still participate.`
    - Kiosk mode auto-signs-out after submission and never retains PII on screen.
    - Anonymous submission is available and clearly marked.
    - Kiosk works offline and batches submissions.
  - `US-MOB-04 — As a Frontline Worker, I want sync conflicts explained in plain terms with a clear choice, so that I never lose my field data or overwrite someone else's.`
    - Conflicts on critical fields present a side-by-side diff with a guided choice.
    - No safety-critical field is silently overwritten by last-writer-wins.
    - My local copy is retained until I confirm resolution.
  - `US-MOB-05 — As an Industrial Hygienist, I want to capture exposure-monitoring readings and pair them to a sampled worker and location offline, so that field sampling in a remote area isn't lost.`
    - Readings bind to worker/location/agent offline with validation.
    - Wearable/dosimeter values can be attached or entered manually.
    - Data reconciles into the exposure record with full provenance on sync.
  - `US-MOB-06 — As a Contractor, I want to complete site induction and a permit checklist on my own phone offline, so that I'm cleared to work even in a no-signal area.`
    - Induction and checklist run offline within my scoped access.
    - Completion syncs and unlocks the permit per workflow rules.
    - My access and local data expire per contractor policy.
  - `US-MOB-07 — As an Emergency Response Coordinator, I want mustering headcount capture that works offline and reconciles across responders, so that we can account for everyone during a comms outage.`
    - Muster scans/entries work offline on multiple devices.
    - Reconciliation merges headcounts across responders deterministically.
    - Discrepancies (unaccounted persons) are flagged prominently.
  - `US-MOB-08 — As a System Administrator, I want device and offline-data policies (encryption, retention caps, remote wipe), so that a lost plant tablet isn't a data breach.`
    - Local data is encrypted at rest; retention caps purge old drafts.
    - Lost/stolen devices can be remotely revoked and wiped on next contact.
    - Offline tokens honor upstream deprovisioning within policy window.
- **AI opportunities:**
  - On-device voice-to-text and photo hazard tagging (detect missing PPE, spill, exposed wiring) to speed capture — suggestions flagged for human confirmation, never auto-filed as fact.
  - Smart form pre-fill from scan context and history.
  - On-device redaction of faces/PII in photos before sync (privacy at the edge).
  - Sync-conflict resolution suggestions (which value is likely correct) — advisory only.
  - **Governance line:** AI vision suggestions on safety hazards are decision-support, explicitly labeled as machine-guessed; a worker or supervisor confirms before the platform treats a hazard as identified.
- **Key integrations:** Device MDM, camera/NFC/BLE hardware, wearable/IoT sensor SDKs, mapping/GIS for location, asset registry, LMS (for induction content).
- **KPIs / metrics:** Time-to-capture (target < 60 s for a near-miss); % reports created offline; sync success rate; sync-conflict rate and resolution time; mobile MAU on the frontline; near-miss reporting rate (leading indicator); crash-free sessions.
- **Non-functional requirements:** Full core capture functional at zero connectivity; sync resumable over 2G-class links; local encryption at rest; battery- and data-frugal; usable with gloves (large targets, WCAG AA + field ergonomics); works on low-end Android common in industrial fleets; supports 30-day offline windows for remote sites.
- **Provocations & open questions:**
  - What's the maximum acceptable offline window before local data becomes a liability rather than an asset (remote rigs go weeks offline)?
  - For truly anonymous near-miss reporting, how do we prevent the sync/device metadata from de-anonymizing the reporter?
  - Should on-device AI hazard detection ever *block* a form submission, or only advise — where's the line between help and paternalism that suppresses reporting?
  - Native app vs. PWA: which better serves a fragmented, low-end, MDM-locked industrial device fleet, and what do we lose either way?
  - How do we make workers *trust* that their offline report is safe and will arrive, so they don't re-report or give up?

---

## Module: Analytics, Dashboards & BI (BI)

- **One-liner:** Role-based dashboards and a governed analytics layer delivering leading and lagging indicators, benchmarking, predictive signals, and exports — all inside the same RLS trust boundary.
- **Why it matters:** EHS leadership is drowning in lagging indicators (TRIR after someone's hurt) and starved of leading ones (are we preventing the next injury?). Executives and boards need trustworthy, drill-downable numbers; analysts need self-serve without exfiltrating data into ungoverned spreadsheets. Onterris keeps analytics *inside* the security perimeter.
- **Primary personas:** Executive Leadership/Board, Corporate EHS Director, EHS Data Analyst, Site/Plant Manager, Sustainability/ESG Lead, Safety Committee/Worker Representative.
- **Key entities & data:**
  - `Metric` / `MetricDefinition` (formula, grain, leading/lagging class, governed)
  - `Dashboard` / `Widget` (role-scoped, drill paths)
  - `Benchmark` (internal cross-site, external/industry cohort — anonymized)
  - `Indicator` (leading: observations, near-misses, training currency; lagging: TRIR, LTIR, DART, spill count)
  - `SavedQuery` / `Export` (governed, watermarked)
  - `PredictiveModel` (features, score, explanation)
  - Governed **read model** / semantic layer over the event log
- **Core workflows / mechanics:**
  - **Role-based dashboards:** Ship curated dashboards per persona — a frontline "my safety" view, a supervisor queue, a site-manager scorecard, a corporate heatmap, an executive/board one-pager, an ESG disclosure view — each RLS-scoped so numbers reflect only what the viewer may see.
  - **Leading + lagging indicator framework:** First-class distinction. Leading (participation, near-miss rate, action-closure timeliness, training currency, inspection findings) predict; lagging (TRIR, LTIR, DART, recordables, spills, emissions exceedances) confirm. Standard EHS formulas built-in and versioned.
  - **Benchmarking:** Internal site-vs-site normalized by hours worked; optional external anonymized cohort benchmarking (opt-in, k-anonymized) — "how do our confined-space incidents compare to peer chemical plants?"
  - **Predictive / leading-indicator analytics:** Risk scoring that flags sites/areas/crews trending toward incidents from leading signals (rising overdue actions + falling near-miss reporting + high overtime = risk). Explanations attached; models governed and monitored for drift/bias.
  - **Self-serve exploration with governance:** Analysts build queries against the semantic layer; RLS still applies; exports are watermarked, logged, and can be blocked for sensitive classes (no exporting raw medical rows).
  - **Exports & scheduled distribution:** PDF/Excel/CSV, scheduled email of dashboards, and push to the data warehouse for the customer's own BI (Power BI/Tableau) via governed shares.
- **User stories:**
  - `US-BI-01 — As an Executive/Board member, I want a one-page enterprise EHS scorecard with drill-down, so that I can govern risk and answer to the board with confidence.`
    - Scorecard shows leading + lagging KPIs across the enterprise with trend and target.
    - Every number drills to source records I'm permitted to see.
    - Figures are as-of-timestamped and reproducible for board minutes.
  - `US-BI-02 — As an EHS Data Analyst, I want to build custom cross-site analyses on a governed semantic layer, so that I stop exporting to spreadsheets that leak and drift.`
    - Queries run against defined metrics with consistent formulas.
    - RLS and data walls apply to my analysis exactly as in the app.
    - Results are shareable as governed dashboards, not loose files.
  - `US-BI-03 — As a Corporate EHS Director, I want leading indicators dashboarded alongside lagging ones, so that we manage prevention, not just count injuries.`
    - Leading vs. lagging widgets are clearly distinguished.
    - I can correlate leading trends with subsequent lagging outcomes over time.
    - Sites trending on leading risk are surfaced before an incident.
  - `US-BI-04 — As a Site/Plant Manager, I want my site scorecard benchmarked against comparable sites, so that I know if I'm leading or lagging the network.`
    - Benchmarks normalize by hours worked and exposure.
    - Peer comparison respects confidentiality (no other site's raw data).
    - I can see which practices correlate with better-performing peers.
  - `US-BI-05 — As a Sustainability/ESG Lead, I want emissions, waste, water, and safety metrics assembled into disclosure-ready views (GRI/SASB/CSRD), so that reporting is auditable, not hand-assembled.`
    - Metrics map to disclosure frameworks with lineage to source data.
    - Figures are locked and versioned per reporting period.
    - Assurance/auditor access is scoped and evidenced.
  - `US-BI-06 — As an EHS Data Analyst, I want predictive risk scores with explanations, so that I can direct resources to the highest-risk areas before incidents.`
    - Each score exposes contributing factors (feature attributions).
    - Model performance and drift are monitored and visible.
    - Scores are advisory and never auto-trigger punitive action against workers.
  - `US-BI-07 — As a Safety Committee/Worker Representative, I want transparent access to site safety trends, so that worker representatives can hold leadership accountable with the same numbers.`
    - Committee dashboards show agreed metrics without exposing individual medical data.
    - Data is presented with plain-language explanation.
    - Access is scoped and logged like any other role.
  - `US-BI-08 — As a System Administrator, I want export controls and watermarking on sensitive analytics, so that data leaving the platform is governed and traceable.`
    - Exports of restricted classes (medical, privileged) are blocked or masked.
    - Permitted exports are watermarked with actor/time and logged.
    - Scheduled distributions honor recipients' scopes.
- **AI opportunities:**
  - **"Ask your EHS data"** natural-language querying over the governed semantic layer — generates queries against *defined metrics only*, shows the query it ran, and never fabricates numbers; if a metric isn't defined it says so.
  - Auto-generated narrative insights ("recordables down 12% QoQ driven by Site B") grounded in and linked to the underlying figures.
  - Anomaly and trend-break detection with plain-language flags.
  - Predictive leading-indicator models with explainability and bias monitoring.
  - **Governance line:** No AI-invented statistics. Every AI-surfaced number traces to a governed metric and query; narratives cite the data; predictions are labeled advisory and audited for fairness (never used to discipline individuals automatically).
- **Key integrations:** Data warehouse/lakehouse (Snowflake/BigQuery/Databricks) governed shares, Power BI/Tableau connectors, ERP (hours worked, production for normalization), external benchmarking cohorts, ESG disclosure frameworks.
- **KPIs / metrics (of the module itself):** Dashboard adoption by role; self-serve query volume vs. spreadsheet exports (want the former up, latter down); time-to-insight; predictive-model precision/recall and drift; export-policy violations (target 0); board-report reproducibility.
- **Non-functional requirements:** Dashboard load p95 < 2 s on standard datasets; analytics honor RLS/data walls identically to transactional access; semantic-layer metric definitions versioned; predictive models monitored for drift and bias; exports fully logged; accessible charts (WCAG AA, non-color-dependent encodings, screen-reader summaries).
- **Provocations & open questions:**
  - Leading indicators are seductive but noisy — how do we avoid managing to a proxy metric that gets gamed (report fewer near-misses to look safer)?
  - Predictive risk scoring on crews edges toward surveillance — how do we get prevention value without punishing or profiling workers?
  - Should external benchmarking be a network effect Onterris monetizes, and how do we make it truly anonymous and trustworthy to participants?
  - Where must analytics enforce data walls even in aggregate — can a small-site medical-restriction count re-identify an individual?
  - Do we let AI *write* metric definitions, or is the semantic layer a human-curated source of truth precisely so numbers can't drift?

---

## Module: Document & Policy Control (DOC)

- **One-liner:** Controlled-document management — versioning, approvals, acknowledgements, SOPs, and records retention — so the right, current, signed-off procedure is always at the point of work.
- **Why it matters:** In EHS, using the wrong version of a lockout procedure or an expired SDS can kill someone or fail an audit. Controlled documents with enforced review cycles, acknowledgement tracking, and defensible retention are table stakes for ISO 45001/14001 and regulatory audits — and a place incumbents are clunky and Onterris can be elegant.
- **Primary personas:** Site EHS Manager, Corporate EHS Director, Frontline Worker, Internal/External Auditor, Legal/Compliance Counsel, System Administrator, Contractor.
- **Key entities & data:**
  - `ControlledDocument` (type: SOP, policy, SDS, JHA, permit template, form)
  - `DocumentVersion` (immutable, effective/expiry dates, change summary)
  - `ReviewCycle` (periodic review owner + cadence)
  - `Acknowledgement` (who read/attested which version, when, e-signature)
  - `RetentionRule` / `LegalHold` (retention class, disposition, hold override)
  - `DistributionList` / `Availability` (which roles/sites see which docs)
- **Core workflows / mechanics:**
  - **Versioning & controlled state:** Documents move draft → review → approved → published → superseded → archived. Only one effective version per context; superseded versions are retained but clearly marked "not for use." Point-of-work always shows the current controlled version.
  - **Review cycles:** Each document has a review owner and cadence; the workflow engine raises review tasks before expiry. Overdue reviews flag the document as at-risk.
  - **Acknowledgements & e-sign:** Assign a document to a population; track read/attest with e-signature (21 CFR Part 11-grade where needed). Re-acknowledgement required on material version change. Dashboards show acknowledgement coverage.
  - **Retention & legal hold:** Records carry retention classes with defensible disposition (destroy after N years) and are subject to legal holds that override disposition. Disposition is logged; nothing sensitive is silently deleted.
  - **Point-of-work delivery:** Scan an asset/area to retrieve the current SOP/SDS; offline-cached for the field; multilingual.
  - **Controlled forms link:** Form templates (from the no-code designer) are themselves controlled documents — a change to a hazard checklist is a versioned, approved event.
- **User stories:**
  - `US-DOC-01 — As a Frontline Worker, I want to scan equipment and get the current approved lockout procedure offline, so that I never work from a stale printout.`
    - Scanning returns the single effective version, cached for offline.
    - Superseded versions are inaccessible or clearly marked not-for-use.
    - The procedure renders in my language.
  - `US-DOC-02 — As a Site EHS Manager, I want to assign an updated SOP for acknowledgement and track who has signed, so that I can prove competency coverage in an audit.`
    - Assignment targets a role/site population; coverage is dashboarded.
    - Material changes force re-acknowledgement.
    - E-signatures are captured with actor/time and are tamper-evident.
  - `US-DOC-03 — As a Corporate EHS Director, I want enforced periodic review cycles on all controlled documents, so that nothing silently expires.`
    - Review tasks auto-raise ahead of expiry to the review owner.
    - Overdue documents are flagged and escalated.
    - A control register shows status across the estate.
  - `US-DOC-04 — As Legal/Compliance Counsel, I want legal holds that suspend retention disposition, so that documents relevant to litigation are preserved defensibly.`
    - Applying a hold blocks disposition on matching records.
    - Hold scope and lifecycle are logged; release is controlled.
    - Attempted deletion under hold is prevented and audited.
  - `US-DOC-05 — As an Internal/External Auditor, I want to see a document's full version history with approvals and acknowledgements, so that I can verify control effectiveness.`
    - History shows every version, approver, effective dates, and change summary.
    - Acknowledgement records tie people to versions.
    - Evidence is exportable in an audit-ready package.
  - `US-DOC-06 — As a System Administrator, I want retention classes and disposition schedules configured per record type and jurisdiction, so that we meet varied legal requirements without manual tracking.`
    - Retention rules are tenant/jurisdiction-configurable.
    - Disposition runs on schedule with a reviewable log, honoring holds.
    - Region-specific rules (e.g., OSHA 30-year exposure records) are supported.
  - `US-DOC-07 — As a Contractor, I want access to only the SOPs and safety data relevant to my scoped work, so that I have what I need without seeing everything.`
    - Distribution respects contractor scope and dates.
    - Required acknowledgements gate permit/work authorization.
    - Access expires with the engagement.
- **AI opportunities:**
  - Summarize a long SOP into a point-of-work quick card and translate — grounded in and linked to the controlled source, labeled as an aid not the controlled text.
  - Flag documents overdue or inconsistent with a newly-changed regulation ("this confined-space SOP predates the referenced standard's revision") — surfaced for human review, cites the regulatory change.
  - Detect near-duplicate/conflicting procedures across sites for harmonization.
  - Draft change summaries and redline explanations between versions.
  - **Governance line:** AI never edits a controlled document into effect; it drafts and suggests, and the approval workflow (human) publishes. AI summaries are explicitly marked as non-controlled aids; the signed version is authoritative.
- **Key integrations:** SharePoint/Google Drive/DMS (migration + sync), SDS data providers (chemical), LMS (competency link), e-signature providers, asset registry (point-of-work retrieval).
- **KPIs / metrics:** Acknowledgement coverage %; % documents within review cycle; time to publish; stale-document count (target ↓); disposition-on-schedule rate; audit findings on document control (target 0).
- **Non-functional requirements:** Immutable version store; e-signatures Part-11-grade where configured; offline point-of-work retrieval; retention actions logged and irreversible-with-evidence; full-text + semantic search; WCAG AA; localization of worker-facing docs.
- **Provocations & open questions:**
  - When a regulation changes, how proactively should the platform flag every dependent SOP — and who's liable if it misses one?
  - Is an AI-summarized SOP quick-card a safety aid or a liability if it subtly misstates the controlled procedure?
  - How do we reconcile "immutable audit trail" with GDPR erasure rights when a controlled record contains personal data?
  - Should acknowledgement be a checkbox (cheap, gameable) or a comprehension check (rigorous, resented) — and can it vary by document criticality?

---

## Module: AI Copilots & Platform Intelligence (AI)

- **One-liner:** A retrieval-grounded EHS assistant and intelligence layer — cite-only Q&A, summarization, drafting, anomaly detection, and "ask your EHS data" — governed so it never invents regulatory, medical, or safety guidance.
- **Why it matters:** EHS is exactly where a confidently-wrong AI answer is dangerous: fabricated OSHA citations, invented exposure limits, or a hallucinated lockout step create legal liability and physical risk. The opportunity is enormous — copilots that draft investigations, surface patterns, and let anyone query their data — but only if grounding and governance are the foundation, not a disclaimer. This is Onterris's sharpest differentiator versus bolt-on incumbent AI.
- **Primary personas:** Site EHS Manager, EHS Data Analyst, Frontline Worker, Corporate EHS Director, Industrial Hygienist, Legal/Compliance Counsel, System Administrator, Executive Leadership.
- **Key entities & data:**
  - `KnowledgeSource` (controlled docs, regulations, SDS, historical records — each with access class)
  - `RetrievalIndex` (per-tenant, purpose-partitioned embeddings; medical/legal walled)
  - `Citation` (source id + span, verifiable)
  - `AIInteraction` (prompt, retrieved context, response, citations, feedback) — fully logged
  - `Guardrail` / `Policy` (allowed actions, refusal rules, grounding thresholds)
  - `Assistant`/`Copilot` (scoped surface: investigation copilot, IH copilot, data copilot)
- **Core workflows / mechanics:**
  - **Retrieval-grounded Q&A (cite-only):** Answers are composed only from retrieved tenant/regulatory sources with inline citations to source spans. If retrieval confidence is below threshold or no source supports an answer, the assistant declines and offers to escalate — it does not guess. **No invented citations, ever;** every citation is a real, clickable, verifiable reference.
  - **Purpose-partitioned retrieval respects RLS/data walls:** The index is partitioned by access purpose. A user's query only retrieves from sources they're permitted to see; medical and privileged content are in separate, walled indices reachable only with the matching purpose grant. The AI cannot become a side-channel around RLS.
  - **Drafting & summarization:** Draft incident narratives, 5-why analyses, CAPA suggestions, toolbox talks, executive summaries — all grounded, all human-edited before they become records. Clear "AI-drafted, unverified" state until a human accepts.
  - **Anomaly detection:** Surface unusual patterns across incidents, access logs, sensor streams, and workflow stalls, with explanations and links to evidence.
  - **"Ask your EHS data":** NL → governed semantic-layer query; shows the query and the real numbers; never fabricates statistics (see BI module).
  - **Governance & safety stance:** Every interaction is logged (prompt, retrieved context, output, citations, user feedback). Guardrails enforce refusal on out-of-scope legal/medical advice, prohibit ungrounded regulatory claims, and route high-stakes outputs (regulatory reportability, medical) to mandatory human review. Model/version, prompt templates, and guardrails are themselves version-controlled and auditable. Bias and drift monitored. Human-in-the-loop is mandatory for anything that becomes an official record or a decision affecting a worker.
- **User stories:**
  - `US-AI-01 — As a Site EHS Manager, I want to ask "what does our confined-space policy require before entry?" and get an answer with citations, so that I trust it and can verify the source.`
    - Every claim links to the specific controlled-document/regulation span it came from.
    - If no source supports an answer, the assistant declines rather than guessing.
    - Retrieval respects my access scope; I never see sources I'm not permitted to.
  - `US-AI-02 — As a Frontline Worker, I want to ask a safety question in my language and get a plain, cited answer, so that I get help fast without a hallucinated instruction.`
    - Answers are grounded in approved procedures and translated.
    - Safety-critical steps direct me to the controlled SOP, not a paraphrase presented as authoritative.
    - Unanswerable or ambiguous safety questions escalate to a human.
  - `US-AI-03 — As a Site EHS Manager, I want an AI-drafted incident narrative and 5-why from the captured facts, so that I write reports faster while staying accountable for accuracy.`
    - Drafts are clearly marked AI-generated and unverified until I accept.
    - The draft cites the captured facts it used and invents no details.
    - My edits and final acceptance are attributed to me in the audit trail.
  - `US-AI-04 — As an EHS Data Analyst, I want to ask my data in natural language and see the exact query and real figures, so that I can trust and reproduce the result.`
    - The assistant shows the governed query it generated and the source metrics.
    - Numbers come only from the semantic layer; none are fabricated.
    - Undefined metrics yield "not available," not an invented value.
  - `US-AI-05 — As Legal/Compliance Counsel, I want assurance that the AI never exposes privileged or medical content across walls and never gives regulatory advice as fact, so that we don't create liability.`
    - Retrieval is purpose-partitioned; walled content is unreachable without the grant.
    - The assistant refuses to render legal/medical determinations, routing to qualified humans.
    - All interactions are logged and reviewable for compliance.
  - `US-AI-06 — As a System Administrator, I want to configure, version, and audit AI guardrails and see every interaction, so that we govern the AI like any other controlled system.`
    - Guardrails, prompt templates, and model versions are versioned and auditable.
    - Interaction logs (prompt, context, output, citations, feedback) are queryable.
    - I can disable or scope any copilot per site/role and see the change history.
  - `US-AI-07 — As a Corporate EHS Director, I want anomaly alerts across sites with explanations and evidence links, so that emerging risks get attention before they escalate.`
    - Anomalies come with contributing factors and links to underlying records.
    - Alerts are advisory and never auto-trigger action against individuals.
    - False-positive feedback tunes future sensitivity.
  - `US-AI-08 — As an Industrial Hygienist, I want the assistant to summarize an exposure agent's controls and cited limits from our approved sources, so that I get a fast, verifiable briefing.`
    - Exposure limits and controls cite the source (SDS, standard, internal assessment).
    - The assistant distinguishes regulatory limits from internal guidance with citations.
    - It declines to invent a limit when no source is available.
- **AI opportunities:** (this module *is* the AI opportunity; key governed surfaces)
  - Investigation copilot, IH/exposure copilot, data copilot, document quick-cards, executive narratives, contractor onboarding Q&A — each grounded and scoped.
  - Cross-record pattern mining and leading-indicator hypotheses (human-validated).
  - **Governance line (the whole point):** cite-only or silent; purpose-partitioned retrieval that cannot bypass RLS/data walls; mandatory human-in-the-loop for records and worker-affecting decisions; no invented citations or statistics; every interaction logged; guardrails and models version-controlled; bias/drift monitored; refusal is a first-class, well-designed outcome.
- **Key integrations:** LLM providers (governed, with data-residency and no-training guarantees), regulatory content providers (OSHA/EPA/EU-OSHA/ISO libraries), SDS databases, the platform semantic layer, event bus (for anomaly streams), vector store (per-tenant, walled).
- **KPIs / metrics:** Grounding rate (% answers with valid citations, target ~100% for regulatory/safety); hallucination/incorrect-citation rate (hard target ~0); deflection-to-human on low-confidence; user trust/acceptance of drafts; time saved on report drafting; anomaly precision/recall; interaction-log completeness (100%).
- **Non-functional requirements:** Per-tenant data isolation for prompts/embeddings (no cross-tenant leakage, no training on tenant data without consent); retrieval honors RLS/purpose partitions; response p95 target for interactive use; full interaction logging + retention; model/guardrail versioning; bias/drift monitoring; graceful degradation (assistant offline ≠ platform down); accessible chat UI.
- **Provocations & open questions:**
  - "Cite-only or silent" is our promise — but regulations conflict and context matters; when is *declining* itself a disservice, and how do we escalate rather than stonewall?
  - Who is liable when a grounded, correctly-cited AI answer is followed and something still goes wrong — does citation transfer or share responsibility?
  - Can we ever let AI auto-classify incident severity or regulatory reportability, given the downstream legal stakes, or must a human always decide?
  - How do we keep the regulatory retrieval corpus current across dozens of jurisdictions without the AI silently citing a superseded standard?
  - Does exposing "the exact query and the sources" build enough trust to overcome justified skepticism of AI in a life-safety context — or do we need third-party assurance of the grounding?
  - Should tenants be able to bring their own model, and how do we uphold our grounding/governance guarantees if they do?

---

## Module: Integrations & Data Platform (INT)

- **One-liner:** The event-driven integration backbone — ERP/HRIS/LMS/IoT/GIS connectors, open API, webhooks, event bus, and a governed data warehouse/lakehouse — that makes Onterris a hub, not another silo.
- **Why it matters:** EHS data is worthless in isolation: incidents need worker/org data from HRIS, normalization needs hours-worked from ERP, competency needs LMS, exposure needs IoT sensors, spills need GIS. Incumbents' closed, brittle integrations are a top buyer complaint. An open, event-first platform lets every module both consume and publish, and lets customers own their data.
- **Primary personas:** System Administrator, EHS Data Analyst, Integration/IT engineer (via Admin), Sustainability/ESG Lead, Industrial Hygienist, Corporate EHS Director.
- **Key entities & data:**
  - `Connector` (typed: HRIS, ERP, LMS, IoT, GIS, IdP, DMS) with config + credentials (vaulted)
  - `IntegrationMapping` (external ↔ Onterris field mapping, transforms)
  - `EventStream` / `DomainEvent` (append-only, versioned schema, the platform's spine)
  - `Webhook` / `Subscription` (outbound, signed, retried)
  - `APIClient` / `Scope` / `Token` (OAuth2 client-credentials, scoped)
  - `SyncJob` / `SyncRun` (status, reconciliation, dead-letter)
  - `DataShare` (governed warehouse/lakehouse export)
- **Core workflows / mechanics:**
  - **Event bus as the spine:** Every domain state change emits a versioned event; internal consumers (notifications, analytics, AI, audit) and external subscribers (webhooks) fan out from it. This is what makes the platform composable and extensible.
  - **Inbound master-data sync:** HRIS is the source of truth for workers and org tree (SCIM/API); ERP feeds hours-worked, cost centers, assets; LMS feeds competencies/training currency. Mappings are configurable; conflicts and reconciliation are surfaced, not silent.
  - **IoT/sensor ingestion:** Streaming ingest from gas detectors, dosimeters, environmental monitors, and wearables into exposure/incident/asset records with thresholding and alerting; buffering for intermittent connectivity.
  - **GIS:** Location/spatial context for spills, emissions sources, and site mapping; overlay incidents on facility maps.
  - **Open API & webhooks:** A documented, versioned REST/GraphQL API with OAuth2 scopes so customers and partners build on Onterris; signed, retried webhooks for outbound events. RLS applies to API access identically.
  - **Data warehouse/lakehouse & governed shares:** Curated, RLS-respecting exports to the customer's Snowflake/BigQuery/Databricks for their own BI and data science, with lineage.
  - **Reliability:** Idempotent processing, dead-letter queues, replay, schema-version negotiation, credential vaulting, and per-connector health monitoring.
- **User stories:**
  - `US-INT-01 — As a System Administrator, I want HRIS to be the source of truth for workers and the org tree, so that joiners/movers/leavers flow automatically without manual upkeep.`
    - Inbound sync creates/updates/deactivates principals and org nodes.
    - Field mappings and transforms are configurable with a preview.
    - Conflicts and failures surface in a reconciliation queue, not silently.
  - `US-INT-02 — As an EHS Data Analyst, I want hours-worked and production volume from ERP, so that safety rates normalize correctly.`
    - ERP feeds populate normalization denominators per site/period.
    - Data gaps are flagged rather than silently defaulting to zero.
    - Lineage from source to metric is inspectable.
  - `US-INT-03 — As an Industrial Hygienist, I want gas-detector and dosimeter streams ingested and thresholded, so that exposure exceedances alert in near real time.`
    - Sensor data ingests with device/location/agent binding.
    - Threshold breaches trigger notifications and create exposure records.
    - Intermittent connectivity is buffered without data loss.
  - `US-INT-04 — As a System Administrator, I want an open, scoped API and signed webhooks, so that our IT team can build integrations without waiting on the vendor.`
    - API access is OAuth2 client-credentials with least-privilege scopes and RLS enforced.
    - Webhooks are signed, retried, and observable with delivery logs.
    - API and event schemas are versioned with deprecation policy.
  - `US-INT-05 — As a Corporate EHS Director, I want LMS training/competency to flow in, so that work authorization can check certifications automatically.`
    - Competency records sync and expire per LMS source.
    - Permits/tasks can gate on current certification.
    - Expiring certifications trigger renewal workflows.
  - `US-INT-06 — As an EHS Data Analyst, I want governed exports to our lakehouse, so that our data-science team works on EHS data without ungoverned extracts.`
    - Shares respect RLS/data walls and carry lineage.
    - Medical/privileged classes are excluded or masked by policy.
    - Refresh cadence and schema are documented and versioned.
  - `US-INT-07 — As a System Administrator, I want connector health monitoring with alerts and replay, so that a broken sync is caught and recovered, not discovered in an audit.`
    - Each connector reports health, last-success, and error rates.
    - Failed events route to a dead-letter queue and can be replayed idempotently.
    - Credential expiry warns ahead of failure.
  - `US-INT-08 — As a Sustainability/ESG Lead, I want emissions and utility data ingested from meters and vendor systems, so that disclosure figures are sourced, not estimated by hand.`
    - Metered/vendor data ingests with units and provenance.
    - Gaps and estimates are flagged and distinguished from measured values.
    - Data feeds disclosure-ready metrics with lineage.
- **AI opportunities:**
  - Suggest field mappings between an external schema and Onterris objects (human-confirmed).
  - Detect integration anomalies (a feed's volume drops 90% overnight) and alert.
  - Entity resolution across systems (same worker/asset under different IDs) — proposed matches, human-verified for sensitive links.
  - Natural-language "explain this data's lineage."
  - **Governance line:** AI-proposed mappings and entity matches are advisory; a human approves anything that links people or moves data across a wall. AI never auto-creates a data share that crosses a purpose boundary.
- **Key integrations:** Workday/SAP SuccessFactors/UKG (HRIS), SAP/Oracle/NetSuite (ERP), Cornerstone/SAP LMS, MQTT/OPC-UA/vendor IoT clouds, Esri/Mapbox (GIS), Snowflake/BigQuery/Databricks, Kafka/event streaming, secrets vault.
- **KPIs / metrics:** Connector uptime; sync success rate; mean time to detect/recover a broken integration; API adoption (active clients, call volume); event-delivery success; % data machine-sourced vs. manually entered (want ↑).
- **Non-functional requirements:** Event schemas versioned + backward-compatible; idempotent, at-least-once delivery with DLQ + replay; credentials vaulted; API rate-limited + RLS-enforced; residency honored on exports; handle high-frequency IoT ingest with backpressure; 99.9%+ integration-plane uptime.
- **Provocations & open questions:**
  - If HRIS is the source of truth for identity, how do we handle contractors and temp workers who often aren't in it?
  - How open is too open — does a public API create a data-exfiltration surface that undermines our RLS story, and how do we bound it?
  - Should Onterris be the EHS system of record *and* a data hub other systems read from, or does hub ambition dilute the core?
  - IoT at scale means device identity and trust — how do we keep a spoofed sensor from injecting false "all clear" readings during a real exposure event?
  - Who owns entity-resolution decisions that link a worker across systems, given the privacy stakes of getting it wrong?

---

## Module: Assets, Locations & Equipment Registry (ASSET)

- **One-liner:** The shared registry of physical things and places — assets, equipment, locations, and emission sources — that inspections, LOTO, permits, exposure, and emissions all attach to.
- **Why it matters:** Nearly every EHS activity is *about a thing in a place*: inspect this pump, lock out that valve, permit work in this vessel, monitor emissions from that stack, sample exposure in this area. Without one authoritative registry, every module reinvents assets and locations and they never reconcile. This backbone is why Onterris's modules stay coherent where incumbents fragment.
- **Primary personas:** Site EHS Manager, Supervisor/Team Lead, Frontline Worker, Environmental Manager, Industrial Hygienist, System Administrator, Contractor Coordinator.
- **Key entities & data:**
  - `Location` (node on the org tree's physical extension: site→building→area→zone; geo/GIS)
  - `Asset` / `Equipment` (id, type, criticality, hierarchy/parent, tag: QR/NFC/barcode)
  - `EmissionSource` (stack, vent, tank — for environmental modules)
  - `AssetClass` / `Specification` (typed attributes via the object designer)
  - `MaintenanceLink` / `CMMS reference` (external asset system linkage)
  - `AssetRelationship` (isolation points for LOTO, energy sources, containment)
  - `AssetHistory` (inspections, incidents, permits, exposure events touching it)
- **Core workflows / mechanics:**
  - **Single registry, many consumers:** One asset/location record is referenced by inspections, LOTO isolation points, permits, exposure samples, incidents, and emission inventories. Scanning a tag resolves to it everywhere.
  - **Hierarchy & relationships:** Assets nest (system→equipment→component) and relate (energy sources and isolation points for LOTO; containment for spills). Locations extend the org tree physically with geo/GIS coordinates.
  - **Tagging & scanning:** QR/NFC/barcode tags bind physical to digital; offline-cached resolution on mobile; tag lifecycle (issue, replace, retire).
  - **Typed attributes via object designer:** Asset classes carry configurable attributes (pressure rating, energy sources, emission factors) without schema changes.
  - **CMMS/ERP linkage:** Reference (not duplicate) the maintenance system's asset master where one exists; sync criticality and status; avoid becoming a second source of truth for maintenance.
  - **Asset-centric history:** Every EHS event touching an asset accretes to its timeline — a "safety record" for the pump: last inspection, open findings, incidents, active permits, exposure results.
- **User stories:**
  - `US-ASSET-01 — As a Site EHS Manager, I want one authoritative asset/location registry that every module references, so that an inspection, a permit, and an incident all point to the same pump.`
    - A single asset id is referenced across modules; no duplicate registries.
    - Editing an asset reflects everywhere it's referenced.
    - Merges/dedupe of accidental duplicates are supported with an audit trail.
  - `US-ASSET-02 — As a Frontline Worker, I want to scan an asset tag and see its safety history and open items, so that I know its status before I work on it.`
    - Scanning resolves the asset (offline-capable) and shows open findings/permits/incidents.
    - I can start a relevant action (inspection, report) in context.
    - Unknown/retired tags are clearly indicated.
  - `US-ASSET-03 — As a System Administrator, I want to define asset classes with custom typed attributes, so that we model our equipment without engineering changes.`
    - New asset classes and attributes are created via the object designer.
    - Attributes support validation, units, and pick-lists.
    - Existing records migrate or default sensibly on schema change.
  - `US-ASSET-04 — As a Supervisor/Team Lead, I want LOTO isolation points modeled as asset relationships, so that lockout procedures reference the right energy sources.`
    - Energy sources and isolation points are related to the asset.
    - LOTO procedures pull from these relationships.
    - Changes to isolation points version the affected procedures.
  - `US-ASSET-05 — As an Environmental Manager, I want emission sources registered as assets with emission-factor attributes, so that inventories and permits reference authoritative sources.`
    - Emission sources carry typed attributes (factors, capacity, permit ids).
    - Emissions calculations reference the registry, not spreadsheets.
    - Source changes are versioned for regulatory traceability.
  - `US-ASSET-06 — As a System Administrator, I want to link (not duplicate) our CMMS asset master, so that Onterris and maintenance stay reconciled on one source of truth.`
    - Assets reference external CMMS ids with synced status/criticality.
    - Onterris does not become a competing maintenance master.
    - Sync conflicts surface for resolution.
  - `US-ASSET-07 — As an Industrial Hygienist, I want exposure samples bound to locations and assets, so that spatial exposure patterns are analyzable.`
    - Samples reference precise location/asset with geo context.
    - Exposure results accrete to the asset/location history.
    - Spatial analysis (heatmaps) draws on this binding.
- **AI opportunities:**
  - Auto-suggest asset classification and attributes from a photo or nameplate OCR (human-confirmed).
  - Detect duplicate/near-duplicate asset records for merge.
  - Predict asset risk from its EHS history (frequent findings/incidents) as a leading indicator.
  - Reconcile asset identities across CMMS/ERP/Onterris (proposed matches, human-verified).
  - **Governance line:** AI proposes classifications and matches; humans confirm anything that affects safety-critical relationships (isolation points, containment).
- **Key integrations:** CMMS/EAM (Maximo, SAP PM), ERP asset master, GIS, IoT (asset-attached sensors), QR/NFC provisioning, the object designer (CFG).
- **KPIs / metrics:** % EHS events linked to a registry asset/location (want ↑); duplicate-asset rate (↓); scan-resolution success; registry coverage vs. physical estate; asset-history completeness.
- **Non-functional requirements:** Offline scan resolution; typed-attribute extensibility without downtime; referential integrity across modules; geo/GIS support; scale to 100k+ assets per tenant; RLS-scoped by site; tag lifecycle management.
- **Provocations & open questions:**
  - Where's the boundary between Onterris's asset registry and the CMMS/EAM — how much do we own before we're building a maintenance system we shouldn't?
  - How do we handle mobile/temporary assets (a rented crane, a portable generator) that move between sites and tenants?
  - Should an asset's "safety record" be portable when equipment is sold or transferred between companies — is there a chain-of-custody story?
  - How granular is too granular — do we register every valve, and if not, how do LOTO isolation points reference things not in the registry?

---

## Module: Configuration, Extensibility & No-Code (CFG)

- **One-liner:** The no-code fabric — custom fields, form/object designer, localization, and accessibility primitives — that lets tenants tailor Onterris and future modules reuse without engineering.
- **Why it matters:** The #1 buyer frustration with incumbents is rigidity: every change is a professional-services engagement. Onterris's wedge is genuine self-service configurability with governance. This module is *why* every other module is extensible — custom fields, forms, and object types are platform primitives, not per-module features.
- **Primary personas:** System Administrator, Corporate EHS Director, Site EHS Manager, EHS Data Analyst, Frontline Worker (as consumer of localized/accessible forms).
- **Key entities & data:**
  - `CustomField` (typed, validated, scoped to object + org node, versioned)
  - `FormDefinition` (layout, conditional logic, sections, versioned; a controlled document)
  - `ObjectType` (tenant-defined entity with fields, relationships, lifecycle)
  - `PickList` / `Taxonomy` (managed reference data, localized)
  - `Localization` / `TranslationBundle` (per-locale strings, RTL support)
  - `AccessibilityProfile` (font scale, contrast, simplified mode)
  - `ConfigChange` (versioned, promotable dev→staging→prod, auditable)
- **Core workflows / mechanics:**
  - **Custom fields & object designer:** Add typed, validated fields to any object; create entirely new tenant object types with relationships and lifecycles — all as data. Fields inherit RLS, audit, and workflow automatically. This is the extensibility guarantee: a future module reuses these rails.
  - **Form designer with conditional logic:** Drag-and-drop forms with sections, conditional visibility ("if 'injury=yes' show body-map"), validation, calculated fields, and mobile-optimized layouts. Forms are versioned controlled documents.
  - **Config governance & promotion:** Changes are versioned and promoted through environments (sandbox → prod) with approval; a global baseline plus site overrides with diff/inheritance. Never edit prod config blind.
  - **Localization/i18n:** Every label, pick-list, and template is translatable; locale-aware formatting; RTL; worker-preferred language throughout. Translation workflow with review.
  - **Accessibility primitives:** WCAG 2.2 AA baseline; large-target/high-contrast/simplified "field mode"; screen-reader semantics; adjustable font scaling — usable by an aging, multilingual, gloved workforce.
  - **Safe extensibility:** Custom fields/objects cannot break RLS, audit, or the type system; validations and migrations are guarded so a tenant can't corrupt their own data.
- **User stories:**
  - `US-CFG-01 — As a System Administrator, I want to add custom fields to any object without engineering, so that we capture what our operation needs the day we need it.`
    - New typed, validated fields appear on forms, reports, and API immediately.
    - Fields inherit RLS, audit, and workflow with no extra work.
    - Field changes are versioned and reversible.
  - `US-CFG-02 — As a Corporate EHS Director, I want to design a standard hazard-observation form and roll it to all sites with controlled local variation, so that we standardize globally and flex locally.`
    - A global baseline form publishes to sites; sites may override within guardrails.
    - A diff shows each site's deviation from baseline.
    - Form versions are controlled documents with approval.
  - `US-CFG-03 — As a System Administrator, I want to promote configuration changes through sandbox to production with approval, so that we never break the live system experimenting.`
    - Config changes are versioned and promoted, not edited live.
    - Promotion requires approval and produces an audit record.
    - Rollback restores a prior config version cleanly.
  - `US-CFG-04 — As a Site EHS Manager, I want forms with conditional logic and calculations, so that workers only see relevant fields and severity computes automatically.`
    - Conditional visibility and validation work on web and offline mobile.
    - Calculated fields (e.g., risk score) evaluate consistently client and server.
    - Complex forms remain usable and accessible on a phone.
  - `US-CFG-05 — As a System Administrator, I want to define a brand-new object type for a program we run that Onterris doesn't ship, so that we extend the platform ourselves.`
    - New object types get fields, relationships, lifecycle, RLS, and audit automatically.
    - They appear in search, reporting, API, and workflow like native objects.
    - Guardrails prevent breaking referential integrity or isolation.
  - `US-CFG-06 — As a Corporate EHS Director, I want everything localized into our workforce's languages, so that no worker is excluded by language.`
    - Labels, pick-lists, and notifications translate per locale, including RTL.
    - A translation workflow supports review before publish.
    - Untranslated strings fall back gracefully and are reported.
  - `US-CFG-07 — As a Frontline Worker with low vision, I want a high-contrast, large-target field mode, so that I can use Onterris safely on the floor.`
    - A simplified accessible mode meets WCAG 2.2 AA with larger targets.
    - Settings persist per user across devices.
    - Screen readers correctly announce forms and status.
  - `US-CFG-08 — As an EHS Data Analyst, I want custom fields to be first-class in analytics and export, so that tailored data isn't stranded outside reporting.`
    - Custom fields are queryable in the semantic layer and exports.
    - Their types drive appropriate aggregation and validation.
    - Historical values remain analyzable across field version changes.
- **AI opportunities:**
  - Generate a draft form or object model from a plain-English description ("we need a stop-work authority log with these fields") — human reviews before publish.
  - Suggest field types, validations, and pick-list values from sample data or intent.
  - Auto-translate localization bundles with human review; flag ambiguous safety terms for expert check.
  - Recommend consolidating redundant custom fields across sites.
  - **Governance line:** AI-generated config is a draft requiring human approval and promotion; it never publishes to production autonomously, and safety-term translations are human-verified.
- **Key integrations:** Translation management systems, the workflow engine (forms host workflows), document control (forms as controlled docs), analytics semantic layer, design-system/component library.
- **KPIs / metrics:** Config self-service rate (changes without engineering — the headline metric vs. incumbents); time-to-configure a new form; localization coverage; accessibility conformance score; config-related production incidents (↓); custom-object adoption.
- **Non-functional requirements:** Config changes are data (no deploy); custom fields/objects inherit RLS + audit automatically; conditional logic evaluates identically online/offline; WCAG 2.2 AA across all generated UI; i18n incl. RTL; config versioned + promotable + rollback; changes take effect without downtime.
- **Provocations & open questions:**
  - How much configurability before a tenant builds themselves into an unmaintainable, un-upgradable mess — where's the guardrail between flexibility and chaos?
  - If custom object types are first-class, are we quietly building a low-code application platform, and should we embrace or resist that scope?
  - When Onterris ships a new standard field that overlaps a tenant's custom one, how do we reconcile without breaking their data or reports?
  - Can no-code conditional logic express real EHS complexity (regulatory decision trees) without becoming a programming language non-programmers can't safely use?
  - Who governs a tenant's taxonomy sprawl (500 incident categories) that quietly wrecks analytics comparability?

---

## Module: Audit Trail, Security & Platform Compliance (SEC)

- **One-liner:** The immutable audit trail, security controls, data lineage, and lifecycle/retention machinery that make Onterris itself defensible — SOC 2, evidence-grade logs, and provable data governance.
- **Why it matters:** An EHS system of record is only trusted if *it* is trustworthy. Regulators, auditors, and litigators will interrogate the platform's own controls: who changed what, when, can records be tampered, is data destroyed when it should be, is it retained when it must be. This module is the meta-layer that makes every other module's data evidentiary. Incumbents treat platform compliance as a certificate; Onterris treats it as a live, queryable capability.
- **Primary personas:** System Administrator, Internal/External Auditor, Legal/Compliance Counsel, Corporate EHS Director, Occupational Health Clinician, Executive Leadership.
- **Key entities & data:**
  - `AuditEvent` (append-only: actor, action, object, before/after, purpose, timestamp, request context)
  - `ImmutableLog` (hash-chained/WORM; tamper-evident)
  - `DataLineage` (source → transform → destination graph for every metric/record)
  - `RetentionPolicy` / `DispositionRun` / `LegalHold`
  - `SecurityControl` / `ControlEvidence` (mapped to SOC 2 / ISO 27001)
  - `DSAR` / `ErasureRequest` (privacy-rights handling)
  - `Incident (security)` / `Alert` (SIEM integration)
- **Core workflows / mechanics:**
  - **Immutable, tamper-evident audit trail:** Every state change across every module writes an append-only, hash-chained audit event (actor, before/after, purpose, context). Nobody — not even an admin — can silently edit or delete history; corrections are new events. This is the evidentiary backbone.
  - **Data lineage:** Every derived figure and record traces its provenance (which source, which transform, which sync) — essential for ESG assurance, regulatory reporting, and defending a number in litigation.
  - **Retention & lifecycle (defensible):** Retention classes drive scheduled disposition; legal holds override; erasure requests are handled with a reconciliation between GDPR/CCPA rights and immutable-audit/regulatory-retention obligations (e.g., anonymize vs. delete, with the audit event itself preserved).
  - **Platform security & SOC 2:** Encryption in transit/at rest, key management, secrets vaulting, least-privilege, continuous control monitoring with evidence collection mapped to SOC 2 Type II / ISO 27001; vulnerability and pen-test cadence; SIEM forwarding of security events.
  - **Compliance-of-the-platform surfaces:** An auditor portal to self-serve evidence (access reviews, change history, control status) without engineering hand-holding.
  - **Data-wall enforcement observability:** Every medical/legal access (and break-glass) is logged and reviewable, proving the walls hold.
- **User stories:**
  - `US-SEC-01 — As an Internal/External Auditor, I want a complete, tamper-evident history of any record, so that I can trust and verify the system of record.`
    - Every change is captured with actor, before/after, purpose, and timestamp.
    - The log is hash-chained/WORM so tampering is detectable.
    - History is queryable and exportable as audit evidence.
  - `US-SEC-02 — As Legal/Compliance Counsel, I want data lineage for any reported figure, so that we can defend it under scrutiny.`
    - Any metric/record traces to sources and transforms.
    - Lineage is reproducible as-of a point in time.
    - Lineage export is audit- and litigation-ready.
  - `US-SEC-03 — As a System Administrator, I want retention and disposition automated with legal-hold override, so that we neither over-retain nor destroy something under hold.`
    - Disposition runs on schedule with a reviewable log.
    - Legal holds block disposition on matching records.
    - Region/record-type-specific retention (e.g., 30-year exposure records) is honored.
  - `US-SEC-04 — As Legal/Compliance Counsel, I want DSAR/erasure requests handled while preserving mandatory records, so that we satisfy privacy law without breaking regulatory retention or the audit trail.`
    - Erasure anonymizes personal data where deletion conflicts with retention/audit duties.
    - The reconciliation logic and its decisions are documented and auditable.
    - The audit event of the erasure itself is preserved.
  - `US-SEC-05 — As a System Administrator, I want SOC 2 control evidence collected continuously, so that audits are a report, not a fire drill.`
    - Controls map to SOC 2/ISO with automated evidence capture.
    - Control status is dashboarded with exceptions flagged.
    - Auditors self-serve evidence via a scoped portal.
  - `US-SEC-06 — As an Occupational Health Clinician, I want every access to medical data logged and reviewable, so that I can prove the medical wall held.`
    - All medical-data access (incl. break-glass) is logged with actor/purpose.
    - Reviews surface anomalous access for follow-up.
    - Logs are immutable and retained per policy.
  - `US-SEC-07 — As an Executive/Board member, I want assurance the platform meets our security and compliance obligations, so that adopting Onterris doesn't add enterprise risk.`
    - Security posture (certs, control status, incidents) is summarized for governance.
    - Data residency and isolation guarantees are evidenced.
    - Third-party assurance reports are accessible.
  - `US-SEC-08 — As a System Administrator, I want security events forwarded to our SIEM, so that Onterris activity is monitored alongside our other systems.`
    - Auth, access, and admin events stream to the SIEM in a standard format.
    - Alerting on suspicious patterns integrates with our SOC.
    - Forwarding is reliable with backfill on outage.
- **AI opportunities:**
  - Anomaly detection over audit/access logs (impossible-travel logins, unusual bulk exports, off-pattern medical access).
  - Auto-map controls to evidence and flag gaps for SOC 2/ISO readiness.
  - Summarize an entity's audit history in plain language for an investigator — grounded strictly in log records.
  - Draft DSAR responses from a governed template — human-reviewed.
  - **Governance line:** AI over audit/security data is read-only and advisory; it never alters logs, never auto-resolves a security alert, and its summaries cite the underlying immutable events. Nothing about the audit trail is AI-mutable.
- **Key integrations:** SIEM (Splunk/Sentinel), secrets/KMS, GRC platforms, e-discovery tools, identity (IAM module), data warehouse (lineage), privacy-request tooling.
- **KPIs / metrics:** Audit-trail completeness (100% of state changes); tamper-detection integrity; disposition-on-schedule rate; DSAR turnaround; SOC 2 control pass rate; security-incident MTTD/MTTR; break-glass review rate (100%).
- **Non-functional requirements:** Append-only, hash-chained/WORM audit store; audit write on 100% of mutations with no measurable UX penalty; encryption in transit + at rest with managed keys; residency honored for logs; 7-year+ retention for regulated classes; immutable logs survive tenant offboarding evidence needs; high-availability of the audit path (a failed audit write blocks the mutation).
- **Provocations & open questions:**
  - Immutable audit vs. the right to erasure is a genuine legal tension — where exactly do we draw the anonymize-vs-delete line, per jurisdiction?
  - If a failed audit write must block the mutation (fail-closed), how do we keep the plant floor running when the audit path degrades?
  - How do we prove data destruction at offboarding across backups, replicas, and embeddings in a way an auditor accepts?
  - Should the audit trail be exportable to a customer-controlled immutable store (their own WORM/blockchain) so trust doesn't rest solely on Onterris?
  - Who audits the auditors — how does a customer verify our SOC 2 claims beyond a PDF, and could we offer continuous, verifiable control attestation?

---

## Cross-Capability Summary

**Capabilities specified (10):**
1. Identity, Access & Multi-Tenancy (IAM)
2. Workflow & Automation Engine (WF)
3. Notifications & Engagement (NOTIF)
4. Mobile & Offline-First Field Capture (MOB)
5. Analytics, Dashboards & BI (BI)
6. Document & Policy Control (DOC)
7. AI Copilots & Platform Intelligence (AI)
8. Integrations & Data Platform (INT)
9. Assets, Locations & Equipment Registry (ASSET)
10. Configuration, Extensibility & No-Code (CFG)
11. Audit Trail, Security & Platform Compliance (SEC)

**How these rails compose (the platform thesis):** A domain module (e.g., Incident Management) is *assembled* from these primitives — it declares its objects/fields (CFG), attaches them to assets/locations (ASSET), governs their lifecycle (WF), scopes them by RLS and data walls (IAM/SEC), notifies people (NOTIF), captures in the field offline (MOB), reports on them (BI), grounds an assistant in them (AI), syncs them with enterprise systems (INT), and logs every change immutably (SEC). This is the structural reason Onterris out-configures and out-UXes monolithic incumbents: the horizontal foundation is built once, governed centrally, and reused everywhere.

---

*End of Module 05 — Platform & Cross-Cutting Capabilities.*
