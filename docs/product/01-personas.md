# 01 — Persona Catalog

The canonical people Onterris serves. Every module spec references these by
name. Personas are grouped by how they *use* the system, because that — not job
title — drives design. A single real person often wears several of these hats.

Two cross-cutting attributes shape every screen and every row-level policy:

- **Access sensitivity** — how tightly this persona's data or reach must be
  walled by Row Level Security. Medical, legal, and worker-identifying data are
  the sharp edges.
- **Context of use** — desk, plant floor, field, or boardroom. This decides
  mobile/offline, gl, and information density.

> Design tenet: the platform must feel like *three different products* wearing
> one identity — a 20-second capture tool for the floor, a workflow cockpit for
> the EHS professional, and a defensible reporting surface for leadership and
> auditors — over one shared system of record.

---

## Tier 1 — The floor (high volume, low dwell-time, mostly mobile)

### P1 · Frontline Worker
*Operator, laborer, driver, technician, warehouse associate.*
- **Goals:** go home unharmed; report a hazard or near-miss without friction or
  fear; know today's job is safe (permit valid, PPE right, training current).
- **Pains:** clunky forms, English-only tools, fear of blame, no feedback after
  reporting ("did anything happen?"), no computer, gloves-on/no-signal reality.
- **Jobs-to-be-done:** report hazard/near-miss with a photo in <30s; complete a
  pre-task check; acknowledge a toolbox talk; request/accept a permit; look up
  an SDS; confirm they're trained for a task.
- **Primary modules:** Hazard/Near-miss, Incident capture, Observations, PTW
  (requestor), Training (my record), SDS lookup, Notifications.
- **Access sensitivity:** sees own data + assigned tasks only; must *never* see
  others' medical or personal data.

### P2 · Supervisor / Team Lead
*First-line leader accountable for a crew and a shift.*
- **Goals:** keep the crew safe and productive; close actions before they age;
  approve work quickly without cutting corners.
- **Pains:** juggling production vs. safety; chasing paperwork; being the
  bottleneck for permits and action sign-offs; surprise audits.
- **Jobs-to-be-done:** triage a reported hazard; run a toolbox talk; approve a
  low-risk permit; own/assign corrective actions; conduct a planned inspection;
  investigate a minor incident.
- **Primary modules:** Incident/Investigation, CAPA, PTW (approver), Inspections,
  Observations, Training (team view), MOC (requestor).
- **Access sensitivity:** team-scoped; sees team tasks and non-medical incident
  detail; medical details walled off.

### P3 · Contractor (external) & P3b · Contractor Coordinator (internal)
- **Contractor goals:** get on site fast, know the site rules, do compliant
  work, get paid.
- **Coordinator goals:** only prequalified, insured, trained contractors on
  site; contractor incidents visible; access tied to compliance status.
- **Jobs-to-be-done:** prequalify & upload insurance/certs; complete site
  orientation; request permits; report incidents; badge/access gated on
  compliance; track contractor safety performance.
- **Primary modules:** Contractor Management, PTW, Orientation/Training,
  Incident, Access control.
- **Access sensitivity:** contractors are *external tenants-within-a-tenant* —
  scoped to their own org and assigned work; a hard RLS boundary.

---

## Tier 2 — The professionals (the daily power users)

### P4 · Site EHS Manager  *(the v1 primary persona)*
- **Goals:** zero incidents; a defensible compliance posture; nothing overdue;
  no surprises in an audit.
- **Pains:** data trapped in spreadsheets and email; chasing action owners;
  re-keying for reports; proving compliance after the fact.
- **Jobs-to-be-done:** own the incident→investigation→CAPA loop; run
  inspections and audits; maintain the compliance calendar; brief leadership;
  prepare for regulators.
- **Primary modules:** all of Incident/Risk/Compliance; dashboards; documents.
- **Access sensitivity:** broad within their site; medical data only in
  aggregate/de-identified unless also a clinician.

### P5 · Corporate EHS Director
- **Goals:** consistent programs across sites; roll-up visibility;
  benchmark and drive down risk enterprise-wide; standardize, then improve.
- **Pains:** every site does it differently; apples-to-oranges data; slow
  roll-ups; can't compare sites fairly.
- **Jobs-to-be-done:** define standard forms/workflows/taxonomies; compare
  sites; set targets; corporate audit program; board reporting.
- **Primary modules:** Configuration/standards, Analytics/benchmarking, Audits,
  all module roll-ups.
- **Access sensitivity:** cross-site read; configuration authority; still walled
  from raw medical/legal-privileged data.

### P6 · Occupational Health Clinician  *(nurse / physician)*
- **Goals:** protect worker health; manage cases and surveillance; maintain
  medical confidentiality absolutely.
- **Pains:** medical data mixed into EHS tools it shouldn't be in; manual
  surveillance scheduling; return-to-work coordination.
- **Jobs-to-be-done:** manage injury/illness case files; run medical
  surveillance; fitness-for-duty; return-to-work restrictions (shared as
  *restrictions*, never diagnoses).
- **Primary modules:** Occupational Health, Medical Surveillance, IH (exposure
  linkage), Case Management.
- **Access sensitivity:** **highest.** Sole holder of PHI; a dedicated medical
  data wall enforced in the database, invisible to EHS managers and supervisors.

### P7 · Industrial Hygienist
- **Goals:** understand and reduce exposures; defensible sampling; get ahead of
  chronic-health risk.
- **Jobs-to-be-done:** build sampling plans and SEGs; log exposure results;
  compare to OELs; recommend controls; link exposures to health surveillance.
- **Primary modules:** Industrial Hygiene, Chemical/SDS, Occupational Health
  (exposure→surveillance), Risk.
- **Access sensitivity:** exposure data is sensitive and worker-linked; partial
  medical bridge under controlled policy.

### P8 · Environmental Manager
- **Goals:** stay within permit limits; no releases; timely agency reporting.
- **Jobs-to-be-done:** track permit conditions and limits; monitor
  emissions/water/waste; manage spills; agency submissions; manifests.
- **Primary modules:** Environmental (air/water/waste/permits), Spills,
  Emissions, Compliance calendar.
- **Access sensitivity:** environmental + operational data; broad site read.

### P9 · Sustainability / ESG Lead
- **Goals:** credible, assurance-ready disclosure; real decarbonization; no
  greenwashing exposure.
- **Jobs-to-be-done:** collect Scope 1/2/3 data with lineage; map to frameworks
  (GRI/SASB/TCFD/CSRD/ISSB); manage targets; supplier data; prep assurance.
- **Primary modules:** GHG/Energy/Water/Waste, ESG Reporting, Supplier
  sustainability.
- **Access sensitivity:** enterprise data aggregation; financial-adjacent
  controls and audit trail.

---

## Tier 3 — Oversight, assurance & leadership

### P10 · Internal / External Auditor
- **Goals:** verify the system of record is real, complete, and tamper-evident.
- **Jobs-to-be-done:** pull evidence packages; trace a record's full history;
  sample and test controls; verify CAPA effectiveness; read-only, everywhere in
  scope.
- **Primary modules:** Audit trail, everything (read-only), Evidence/export.
- **Access sensitivity:** broad *read-only*; time-boxed scope; every access
  itself logged.

### P11 · Executive Leadership / Board
- **Goals:** know the enterprise isn't exposed (people, planet, liability);
  a few trustworthy numbers; ESG/climate disclosure they can sign.
- **Pains:** too much detail, too little signal; numbers they can't defend.
- **Jobs-to-be-done:** glance at leading/lagging indicators and trends; approve
  disclosures; see material risks.
- **Primary modules:** Executive dashboards, ESG disclosure, Risk roll-up.
- **Access sensitivity:** aggregated, curated views; no raw personal data.

### P12 · Legal / Compliance Counsel
- **Goals:** manage liability; preserve privilege; regulatory defensibility.
- **Jobs-to-be-done:** flag privileged investigations; manage regulator
  interactions and reportable events; legal holds; obligations register.
- **Primary modules:** Regulatory register, Incident (privileged mode),
  Records/legal hold.
- **Access sensitivity:** privileged-content wall (attorney-client);
  can invoke legal hold that overrides retention.

---

## Tier 4 — Program, response & enablement

### P13 · Site / Plant Manager
- **Goals:** a safe, compliant, productive site they're accountable for.
- **Jobs-to-be-done:** see site health at a glance; unblock actions; own major
  incidents; resource EHS programs.
- **Primary modules:** Site dashboard, Incident (major), Actions, Audits.

### P14 · Safety Committee / Worker Representative
- **Goals:** genuine worker voice; transparency; trust the process isn't blame.
- **Jobs-to-be-done:** review trends and actions; raise concerns; verify
  closure; participate in investigations.
- **Primary modules:** Observations, Incident trends, Actions (transparency).
- **Access sensitivity:** de-identified trends; participation without personal
  data leakage.

### P15 · Emergency Response Coordinator
- **Goals:** ready teams; fast, coordinated response; learn from drills.
- **Jobs-to-be-done:** manage response plans, teams, drills, muster; trigger
  crisis notifications; after-action reviews.
- **Primary modules:** Emergency Response, Notifications, Incident (major).

### P16 · Procurement / Chemical Approver
- **Goals:** nothing hazardous enters site unvetted; supply-chain compliance.
- **Jobs-to-be-done:** approve new chemicals (SDS + exposure + restricted-list
  check); supplier ESG/compliance gates.
- **Primary modules:** Chemical/SDS approval, Supplier sustainability,
  Restricted substances.

### P17 · System Administrator
- **Goals:** configure without code; manage users/roles/sites; keep it secure.
- **Jobs-to-be-done:** SSO/role mapping, org hierarchy, custom fields/forms,
  workflow config, integrations, retention policy.
- **Primary modules:** IAM, Configuration/no-code, Integrations, Security.
- **Access sensitivity:** powerful; admin actions are themselves audited;
  cannot silently read medical/privileged content.

### P18 · EHS Data Analyst
- **Goals:** turn the system of record into insight; find leading indicators.
- **Jobs-to-be-done:** build dashboards, benchmark, model predictors, export to
  BI/warehouse, data-quality stewardship.
- **Primary modules:** Analytics/BI, Data platform/exports, all data (read).

---

## Persona → access-sensitivity summary

| Persona | Reach | Sharpest data wall |
|---|---|---|
| Frontline Worker | Self + assigned | Others' anything |
| Supervisor | Team | Medical detail |
| Contractor / Coordinator | Own org / assigned | Cross-contractor isolation |
| Site EHS Manager | Site | Raw medical, privileged |
| Corporate EHS Director | Cross-site | Raw medical, privileged |
| Occupational Health Clinician | Medical domain | **Holds PHI; walled from EHS** |
| Industrial Hygienist | Exposure domain | Partial medical bridge |
| Environmental / Sustainability | Env/ESG enterprise | Personal data |
| Auditor | Read-only in scope | Write anything |
| Executive / Board | Aggregates | Raw personal data |
| Legal Counsel | Privileged domain | Non-privileged over-reach |
| System Administrator | Config/identity | Silent medical/privileged reads |

The recurring theme — and Onterris's trust differentiator — is that **who can
see what is enforced in the database (RLS), not the UI.** Medical, legal-
privileged, and worker-identifying data are the three walls that must never leak.
