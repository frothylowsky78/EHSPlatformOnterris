# 04 — Environmental Management & Sustainability/ESG

> **Domain owner:** Environmental Management & Sustainability/ESG
> **Platform backbone:** Next.js/Node + Postgres with Row Level Security (RLS)
> **Ethos:** *For Planet & Progress* — sustainability is a first-class differentiator, not a bolt-on.
> **Core stance:** Treat every environmental and ESG datum as **audit-grade, financial-adjacent data** — with lineage, controls, versioning, methodology transparency, and assurance-readiness. This is the credibility differentiator and Onterris's structural anti-greenwashing posture.

---

## 0. Domain Framing & Cross-Cutting Architecture

Before the module specs, four cross-cutting concerns bind this domain together. They are not modules; they are the *substrate* every module inherits. If Onterris gets these right, it is a system of record. If it gets them wrong, it is a spreadsheet with a login.

### 0.1 The Data Lineage & Assurance Spine (the differentiator)
Every reported number in Onterris must be **reconstructable from source to disclosure** by an auditor who was not in the room. Concretely, every calculated metric (e.g., a tCO2e figure) resolves to a **lineage graph**:

```
Source document / meter reading / invoice / manifest
   → Activity data record (value, unit, period, facility, evidence blob)
      → Unit conversion (factor, source, version)
         → Emission / impact factor (source, version, GWP set, publication date)
            → Calculation method (formula, methodology reference, engine version)
               → Calculated result (value, uncertainty, timestamp, actor)
                  → Aggregation / roll-up (org hierarchy, consolidation approach)
                     → Disclosure line item (framework, datapoint ID, assurance status)
```

- **Immutability & versioning:** Activity data and factors are append-only with effective-dating. A restatement never overwrites history; it creates a new version and a *restatement record* explaining the delta (see §0.4).
- **Evidence-linked:** Every activity data record can carry evidence (utility bill PDF, lab report, manifest scan, meter export). No evidence, no "assurance-ready" status.
- **Uncertainty is a first-class field**, not a footnote. Every value carries a data-quality tier and, where relevant, an uncertainty band.

### 0.2 Emission-Factor & Methodology Registry (shared service)
A **versioned, governed library** of emission factors, GWP sets, unit conversions, and calculation methodologies — used by GHG, Energy, Water, Waste, Spills, and Supplier modules alike.

- Factors carry: `source` (e.g., EPA eGRID, IEA, DEFRA/UK Gov, IPCC AR5/AR6, ecoinvent, supplier-specific), `version`, `geography`, `valid_from`/`valid_to`, `GWP_set`, `activity_basis`, `uncertainty`, and `license/attribution`.
- **No fabricated factors, ever.** AI and users may *suggest* a factor; a human with the Environmental Manager or Sustainability/ESG Lead role must *approve* it into the governed set, and the approval is itself an audit record.
- **GWP sets are explicit and switchable** (AR4 vs AR5 vs AR6, 100-yr vs 20-yr) because frameworks and regulators diverge. Switching GWP is a governed restatement event, not a silent recompute.

### 0.3 Organizational Boundary & Consolidation Model
ESG numbers are meaningless without a boundary. Onterris models a **temporal organizational hierarchy**: legal entities, operational sites, assets/sources, and equity/control relationships, all effective-dated so acquisitions, divestitures, and reorganizations are handled correctly.

- **Consolidation approaches** (GHG Protocol): operational control, financial control, equity share — selectable per program and per reporting boundary, with the same underlying activity data.
- **RLS enforces boundary-aware visibility**: a Site EHS Manager sees their site; a Corporate EHS Director sees the enterprise roll-up; an External Auditor sees a scoped, read-only, evidence-complete slice.

### 0.4 Restatement, Materiality & Controls Framework
Because these numbers feed regulated disclosures (CSRD, SEC climate rule where applicable, etc.), Onterris embeds a **controls layer** analogous to financial internal controls (think SOX-for-carbon):

- **Restatement workflow** with materiality thresholds, approver routing, and disclosed rationale.
- **Segregation of duties**: the person who enters activity data cannot be the sole approver of the disclosure derived from it.
- **Control tests** (completeness, accuracy, cutoff, boundary) that can be evidenced to an assurance provider.
- **Assurance packages**: a one-click export of a disclosure line item's full lineage, evidence, controls, and sign-offs for limited or reasonable assurance engagements.

---

## Module Index

| # | Module | Code | One-liner |
|---|--------|------|-----------|
| 1 | Air Emissions & GHG Accounting | `GHG` | Scope 1/2/3 inventory with factor-traceable, assurance-ready carbon accounting. |
| 2 | Energy Management & Decarbonization | `ENGY` | Consumption, intensity, renewables, and efficiency-project tracking tied to Scope 2. |
| 3 | Water Management & Stewardship | `WATER` | Withdrawal, discharge, quality, and water-stress-weighted accounting. |
| 4 | Waste & Circularity | `WASTE` | Cradle-to-grave hazardous/non-haz tracking, diversion, and circularity. |
| 5 | Spills & Environmental Releases | `SPILL` | Release reporting, thresholds, SPCC, and reportable-quantity determination. |
| 6 | Environmental Permits, Limits & Monitoring | `EPRM` | Permit conditions, limit exceedances, sampling calendars, agency reporting. |
| 7 | ESG Disclosure, Frameworks & Assurance | `ESG` | Multi-framework disclosure engine with controls, materiality, and assurance-readiness. |
| 8 | Supplier & Value-Chain Sustainability | `SUP` | Scope 3 supplier data collection, ESG scorecards, primary-data uplift. |
| 9 | Biodiversity, Nature & Land Stewardship | `NAT` | Nature dependencies/impacts, land footprint, and TNFD-aligned disclosure. |

**Targets:** 9 modules; user-story count summarized at the end (see §Summary).

---

## Module 1 — Air Emissions & GHG Accounting

### Module: Air Emissions & Greenhouse Gas Accounting
- **One-liner:** A factor-traceable, methodology-transparent GHG inventory across Scope 1, 2, and 3 plus criteria/hazardous air pollutants, built so every tCO2e survives reasonable assurance.

- **Why it matters**
  - *Regulatory:* GHG Protocol is the de facto standard; EPA GHGRP (40 CFR Part 98) mandates reporting above thresholds; CSRD/ESRS E1 and ISSB S2 require Scope 1/2/3; SEC/California SB 253 push mandatory Scope 1/2 (and 3 for SB 253). Criteria pollutants and HAPs tie to Title V and NSR/PSD permitting.
  - *Investor/stakeholder:* Carbon numbers now move cost of capital, CDP scores, and index inclusion. Investors increasingly demand assured, restatement-disciplined figures — estimates dressed as facts are a litigation and reputational risk.
  - *Planetary:* This is the primary ledger of an organization's contribution to climate change. Accuracy here is the precondition for credible decarbonization. Under-counting is greenwashing; over-counting misallocates decarbonization capital.

- **Primary personas:** Environmental Manager (owner), Sustainability/ESG Lead, EHS Data Analyst, Site EHS Manager, Corporate EHS Director, Internal/External Auditor, Executive Leadership/Board, Procurement/Chemical Approver (for Scope 3).

- **Key entities & data**
  - `EmissionSource` — stationary/mobile/fugitive/process; linked to `Asset`, `Facility`, permit conditions.
  - `ActivityData` — value, unit, period, source type (metered/invoiced/estimated), evidence blob, data-quality tier, actor, timestamp. *Lineage-anchored (see §0.1).*
  - `EmissionFactor` — from the governed Registry (§0.2): source, version, geography, GWP set, valid_from/to, uncertainty, basis (per-unit-fuel, per-kWh, per-$ spend).
  - `GWPSet` — AR4/AR5/AR6, 100-yr/20-yr; explicit, switchable, restatement-gated.
  - `CalculationMethod` — combustion (mass-balance vs. factor-based), fugitive (leak-detection vs. screening factors), CEMS-direct; formula + methodology reference + engine version.
  - `EmissionResult` — CO2, CH4, N2O, HFCs, PFCs, SF6, NF3 disaggregated; CO2e computed; uncertainty band; scope classification.
  - `Scope3Category` — the 15 GHG Protocol categories, each with method (spend-based, average-data, supplier-specific, hybrid) and data-quality flag.
  - `Pollutant` (criteria/HAP) — NOx, SOx, PM2.5/PM10, VOC, CO, Pb, and HAP speciation; ties to `EPRM`.
  - `InventoryPeriod` / `Baseline` — base year, recalculation policy, significance threshold.
  - Relationships: `EmissionSource → ActivityData → (CalculationMethod × EmissionFactor × GWPSet) → EmissionResult → roll-up by OrgBoundary`.

- **Core workflows**
  1. **Collection:** Ingest activity data (utility/fuel invoices, meter feeds, refrigerant logs, fleet telematics, ERP procurement). Auto-tag source type & data-quality tier; attach evidence.
  2. **Calculation:** Engine selects method + factor + GWP set per source; computes disaggregated GHGs then CO2e; records the full lineage graph and uncertainty.
  3. **Validation:** Anomaly detection vs. prior periods & expected ranges; completeness checks (missing months, missing sites); segregation-of-duties review; exception queue.
  4. **Consolidation:** Roll up by chosen consolidation approach; apply equity share where relevant.
  5. **Disclosure hand-off:** Push assured figures to the ESG module (§7) with datapoint mapping.
  6. **Audit trail & assurance:** Every step versioned; assurance package exportable; restatements follow §0.4.

- **User stories**

  `US-GHG-01 — As an Environmental Manager, I want to calculate Scope 1 combustion emissions from fuel invoices using a governed emission factor, so that each tCO2e is traceable to its source factor and version.`
  - Selecting a source auto-suggests the applicable method and factor from the Registry; the version and publication date are shown inline.
  - The result stores CO2/CH4/N2O disaggregated and CO2e with the GWP set used.
  - Changing the factor version creates a new result version and prompts a restatement note if a prior period is affected.
  - No result can be finalized without linked evidence for the underlying activity data.

  `US-GHG-02 — As an EHS Data Analyst, I want the system to flag activity-data anomalies against historical baselines, so that data-entry errors are caught before they enter the inventory.`
  - Anomalies (e.g., >X% deviation, negative values, unit mismatches) raise an exception with the specific rule cited.
  - Exceptions route to a reviewer and block roll-up until resolved or explicitly accepted with rationale.
  - Accepted anomalies are logged with actor, timestamp, and justification.

  `US-GHG-03 — As a Sustainability/ESG Lead, I want to switch the GWP set (AR5 → AR6) as a governed restatement, so that disclosures track the framework we report under without silently changing history.`
  - Switching GWP requires elevated permission and produces a restatement record with before/after totals.
  - Prior published figures remain retrievable under their original GWP set.
  - Downstream disclosures show which GWP set underlies each period.

  `US-GHG-04 — As a Sustainability/ESG Lead, I want Scope 2 reported under both location-based and market-based methods, so that we meet GHG Protocol dual-reporting and reflect our renewable procurement.`
  - Location-based uses grid-average factors (e.g., eGRID/IEA) by geography and period.
  - Market-based uses contractual instruments (RECs/GOs/PPAs) with a residual-mix fallback where instruments are absent.
  - Both totals are stored and disclosed side by side; instrument evidence is linked.

  `US-GHG-05 — As a Procurement/Chemical Approver, I want spend-based Scope 3 Category 1 estimates generated from ERP purchase data, so that we have a defensible first-pass upstream inventory.`
  - Spend lines map to a categorized factor set (e.g., EEIO) with a documented mapping table.
  - Each estimate is tagged data-quality "spend-based" and flagged as an uplift candidate for supplier-specific data (§8).
  - The mapping and factor source are exportable for assurance.

  `US-GHG-06 — As a Corporate EHS Director, I want an enterprise Scope 1/2/3 roll-up under a selected consolidation approach, so that the board sees a boundary-consistent total.`
  - Roll-up respects operational-control vs. equity-share selection and effective-dated org changes.
  - Acquisitions/divestitures within the period are prorated per policy and disclosed.
  - The roll-up shows completeness (% of sites reporting) and estimate-vs-measured split.

  `US-GHG-07 — As an External Auditor, I want a read-only assurance package for any GHG line item, so that I can trace it from disclosure back to source evidence without platform assistance.`
  - Package includes activity data, evidence blobs, factor versions, method, GWP set, actors, and sign-offs.
  - The lineage graph is navigable and exportable (PDF + structured file).
  - Access is scoped by RLS to the engagement boundary and logged.

  `US-GHG-08 — As an Environmental Manager, I want fugitive refrigerant emissions calculated from service/leak logs, so that HFC/PFC losses are captured in Scope 1.`
  - Refrigerant charge, recovery, and top-up events compute leakage by mass-balance.
  - Each refrigerant maps to its GWP from the active GWP set.
  - Missing service records trigger a completeness exception.

  `US-GHG-09 — As an EHS Data Analyst, I want to record measured uncertainty/data-quality tiers on every emission result, so that we can report a defensible uncertainty range rather than false precision.`
  - Each result carries a data-quality tier (measured/calculated/estimated) and an uncertainty band.
  - Aggregations propagate uncertainty to the inventory level.
  - Disclosures can surface the tier mix for transparency.

  `US-GHG-10 — As a Sustainability/ESG Lead, I want base-year recalculation triggered automatically when structural changes exceed our significance threshold, so that targets remain comparable over time.`
  - Structural changes (M&A, methodology, boundary) are detected and measured against the policy threshold.
  - Exceeding the threshold opens a base-year restatement workflow with disclosed rationale.
  - Target progress (§7/SBTi) recomputes against the restated base year.

- **AI opportunities**
  - **Factor recommendation (suggest-only):** propose the best-matching governed factor given source, geography, and period — but never invent a factor; approval stays human.
  - **Activity-data extraction:** OCR/parse utility bills, fuel invoices, refrigerant logs into structured activity data with evidence linkage and a confidence score.
  - **Anomaly & completeness detection:** learn seasonal/site baselines to flag outliers and missing periods.
  - **Scope 3 category classification:** map spend/PO lines to categories with explainable rationale.
  - **Methodology narrative drafting:** draft the human-readable methodology note for assurance — with citations to the exact factor/version used.
  - *Guardrails:* every AI output is traceable to a governed source; no fabricated factors; all AI-suggested values require human approval before entering the inventory; methodology transparency is mandatory for assurance.

- **Key integrations:** Utility meters & building IoT; ERP procurement (SAP/Oracle/Coupa) for spend; fuel-card & fleet telematics; refrigerant tracking systems; CEMS for direct stack data; factor databases (EPA eGRID/GHGRP, IEA, DEFRA/UK Gov, IPCC, ecoinvent, EEIO); CDP/registry submission endpoints.

- **KPIs / metrics:** Total tCO2e by scope; emissions intensity (tCO2e per unit output, per revenue, per FTE); % measured vs. estimated; Scope 3 coverage (% of categories, % supplier-specific); inventory completeness (% sites reporting); recalculation events; assurance-ready coverage (% of line items with complete lineage).

- **Regulatory / framework drivers:** GHG Protocol (Corporate, Scope 2 Guidance, Scope 3, Corporate Value Chain); EPA GHGRP (40 CFR Part 98); CSRD/ESRS E1; ISSB IFRS S2; SEC climate disclosure & California SB 253/SB 261; CDP Climate; SBTi.

- **Provocations & open questions**
  1. If 80% of our footprint is Scope 3 estimated from spend factors, are we accounting or *guessing with a straight face*? What data-quality threshold makes a Scope 3 number disclosable vs. merely indicative?
  2. Market-based Scope 2 can zero out grid emissions via unbundled RECs. Should Onterris visually *flag* the gap between location- and market-based totals so it can never be hidden?
  3. When AR6 GWP changes historical totals, who owns the narrative — and how do we stop a GWP switch from becoming an accidental greenwash?
  4. Should uncertainty bands be *mandatory* on the face of every disclosure, forcing honesty about precision?
  5. Where is the line between "restatement for accuracy" and "restatement for convenience," and how does the controls layer make that line auditable?

---

## Module 2 — Energy Management & Decarbonization

### Module: Energy Management & Decarbonization
- **One-liner:** A facility-to-enterprise energy ledger — consumption, intensity, renewables, and efficiency projects — that both feeds Scope 2 and drives the decarbonization roadmap.

- **Why it matters**
  - *Regulatory:* ESRS E1 requires energy consumption and mix disclosure; ISO 50001 frames energy management systems; ENERGY STAR and building performance standards (e.g., local BPS laws) create compliance obligations; energy underpins market-based Scope 2.
  - *Investor/stakeholder:* Energy productivity and renewable share are headline ESG metrics and direct cost levers; efficiency-project ROI is a board-level capital-allocation story.
  - *Planetary:* Energy is where mitigation actually happens. Tracking efficiency and renewables converts carbon ambition into physical change.

- **Primary personas:** Environmental Manager, Sustainability/ESG Lead, Site/Plant Manager, EHS Data Analyst, Executive Leadership/Board, Procurement (energy/PPA).

- **Key entities & data**
  - `EnergyMeter` / `SubMeter` — fuel/electricity/steam/chilled water; granularity, unit, calibration date.
  - `EnergyConsumption` — reading, unit, period, source (metered/invoiced), evidence; convertible to common energy units (MWh/GJ).
  - `EnergyType` — electricity, natural gas, diesel, steam, district heating/cooling, on-site solar, etc.
  - `RenewableInstrument` — RECs/GOs/PPAs, on-site generation; MWh, vintage, geography, retirement status. *Shared with GHG market-based Scope 2.*
  - `EfficiencyProject` — scope, baseline, expected/verified savings (energy + tCO2e + $), capex, payback, status; measurement-&-verification (M&V) method.
  - `EnergyIntensity` — normalized by production, floor area, revenue, degree-days.
  - Relationships: `EnergyMeter → EnergyConsumption → (unit conversion) → EnergyType roll-up → intensity & Scope 2 linkage`; `EfficiencyProject → verified savings → baseline adjustment`.

- **Core workflows**
  1. **Collection:** Meter/IoT feeds and invoices ingested; sub-meter reconciliation against master meters.
  2. **Normalization:** Convert to common units; weather-normalize where relevant.
  3. **Renewables reconciliation:** Match instruments to consumption for market-based Scope 2; flag double-counting risk.
  4. **Project M&V:** Baseline vs. actual savings verified; feed avoided emissions.
  5. **Disclosure & KPI:** Energy mix, intensity, renewable %, project pipeline to ESG module.

- **User stories**

  `US-ENGY-01 — As a Site/Plant Manager, I want automated ingestion of interval meter data, so that energy consumption is captured without manual entry.`
  - Meter/IoT feeds map to the correct source and unit with calibration metadata.
  - Gaps and stuck-meter readings raise data-quality exceptions.
  - Sub-meter totals reconcile against the master meter within tolerance.

  `US-ENGY-02 — As an Environmental Manager, I want on-site solar and purchased RECs reconciled against electricity use, so that market-based Scope 2 reflects actual renewable coverage without double counting.`
  - Instruments match consumption by geography, period, and vintage.
  - Over-allocation or reuse of a retired instrument is blocked and flagged.
  - Residual mix applies to any unmatched consumption.

  `US-ENGY-03 — As a Sustainability/ESG Lead, I want energy intensity normalized by production and floor area, so that efficiency trends are comparable across sites of different sizes.`
  - Intensity computes against configurable denominators.
  - Weather/degree-day normalization is optional and disclosed.
  - Site benchmarking respects boundary and RLS.

  `US-ENGY-04 — As a Site/Plant Manager, I want to track efficiency projects with baseline, expected, and verified savings, so that we can prove ROI and avoided emissions.`
  - Each project stores baseline, M&V method, capex, and payback.
  - Verified savings convert to tCO2e using governed factors and adjust the relevant baseline.
  - Project status feeds a decarbonization pipeline view.

  `US-ENGY-05 — As Executive Leadership, I want a decarbonization roadmap view linking projects to target trajectory, so that the board sees whether the project pipeline closes the emissions gap.`
  - Roadmap overlays cumulative verified + planned savings against the SBTi/target trajectory.
  - Gap-to-target is quantified with confidence bands.
  - Drill-down reaches individual project M&V evidence.

  `US-ENGY-06 — As an EHS Data Analyst, I want anomaly detection on energy consumption, so that spikes indicating equipment faults or billing errors are surfaced.`
  - Anomalies flag against weather-normalized baselines.
  - Alerts can route to facility maintenance as well as the exception queue.
  - Confirmed faults can link to a work order (cross-domain).

- **AI opportunities**
  - **Load disaggregation / NILM-style insights** to attribute consumption to end uses (suggest-only, flagged as modeled).
  - **Efficiency-opportunity identification** from consumption patterns with estimated savings and payback ranges.
  - **M&V assistance:** propose baselines and detect savings persistence drift.
  - **Invoice parsing** for tariff and consumption extraction.
  - *Guardrails:* modeled figures are labeled as estimates; avoided-emissions claims use governed factors and never enter the actual inventory as reductions of gross emissions.

- **Key integrations:** BMS/BAS & building IoT; utility APIs & Green Button; PPA/REC registries (e.g., M-RETS, APX); ENERGY STAR Portfolio Manager; CMMS/work-order systems; ERP for energy spend.

- **KPIs / metrics:** Total energy (MWh/GJ); energy intensity; renewable electricity %; on-site generation MWh; verified project savings (MWh, tCO2e, $); pipeline gap-to-target; meter data completeness.

- **Regulatory / framework drivers:** ISO 50001; ESRS E1 (energy); GHG Protocol Scope 2 Guidance; ENERGY STAR; local Building Performance Standards; RE100.

- **Provocations & open questions**
  1. Avoided emissions from efficiency projects are seductive but *not* a reduction in gross footprint — how do we present them so no one confuses the two?
  2. Should unbundled RECs count toward "renewable %" if additionality is weak? Do we surface an additionality/quality flag?
  3. When weather-normalization "improves" our numbers, is that insight or narrative management — and should the raw and normalized both always show?
  4. How granular must sub-metering be before end-use attribution is defensible rather than modeled fiction?

---

## Module 3 — Water Management & Stewardship

### Module: Water Management & Stewardship
- **One-liner:** Withdrawal, consumption, discharge, and quality accounting — weighted by local water stress so a liter in a scarce basin counts differently than a liter where it is abundant.

- **Why it matters**
  - *Regulatory:* Clean Water Act/NPDES discharge permits; ESRS E3 (water & marine resources); local abstraction licenses; effluent limits and DMRs (coordinate with EPRM §6).
  - *Investor/stakeholder:* CDP Water Security; water is a top physical risk in agriculture, semiconductors, apparel, food & beverage; basin-level exposure moves valuations.
  - *Planetary:* Freshwater is a bounded planetary system. Volume alone is misleading; *context* (stress, quality, ecosystem) is the honest unit of account.

- **Primary personas:** Environmental Manager, Site EHS Manager, Sustainability/ESG Lead, Industrial Hygienist (quality/discharge), EHS Data Analyst, Site/Plant Manager.

- **Key entities & data**
  - `WaterSource` — municipal, groundwater, surface, rainwater, recycled, produced water; withdrawal point; permit link.
  - `WaterWithdrawal` / `WaterDischarge` / `WaterConsumption` — volume, unit, period, quality parameters, destination (surface, sewer, reuse), evidence.
  - `WaterQualityParameter` — pH, TSS, BOD/COD, nutrients, metals, temperature; sampling event, lab result, method.
  - `WaterStressContext` — basin, stress index (e.g., WRI Aqueduct/WWF), scarcity weighting; effective-dated as datasets update.
  - `DischargePermitLimit` — parameter limits, monitoring frequency (shared with EPRM §6).
  - Relationships: `WaterSource → Withdrawal/Discharge → (stress weighting) → water balance → intensity`; `Discharge → QualityParameter → limit check`.

- **Core workflows**
  1. **Collection:** Meter/invoice withdrawal, discharge flow, lab quality results ingested with evidence.
  2. **Balance:** Compute withdrawal − discharge = consumption; reconcile reuse/recycling loops.
  3. **Stress weighting:** Apply basin stress index to produce stress-weighted metrics.
  4. **Quality compliance:** Compare discharge parameters to permit limits; flag exceedances to EPRM.
  5. **Disclosure:** Feed CDP Water / ESRS E3 datapoints with stress context.

- **User stories**

  `US-WATER-01 — As an Environmental Manager, I want withdrawal, discharge, and consumption tracked per source with a reconciled water balance, so that our water accounting is internally consistent.`
  - Balance flags where withdrawal − discharge − consumption does not reconcile within tolerance.
  - Recycled/reused volumes are tracked separately and not double-counted as withdrawal.
  - Each volume carries source type and evidence.

  `US-WATER-02 — As a Sustainability/ESG Lead, I want water metrics weighted by basin stress, so that we prioritize reduction where it matters most and disclose context honestly.`
  - Each site maps to a basin with a stress index that is versioned and dated.
  - Stress-weighted withdrawal is computed alongside absolute volume.
  - Sites in high/extremely-high stress basins are flagged for target-setting.

  `US-WATER-03 — As a Site EHS Manager, I want discharge quality results compared against NPDES permit limits, so that exceedances are caught and routed to compliance.`
  - Lab results map to permitted parameters and limits (shared with EPRM §6).
  - Exceedances open a compliance event with notification routing.
  - Sampling frequency compliance is tracked against the permit calendar.

  `US-WATER-04 — As an EHS Data Analyst, I want water intensity normalized by production, so that efficiency is comparable across sites and periods.`
  - Intensity computes against configurable production denominators.
  - Trends and site benchmarking respect RLS boundaries.
  - Reuse rate is reported as a circularity indicator.

  `US-WATER-05 — As an Environmental Manager, I want recycled/reused water loops tracked, so that we can report a defensible water-reuse rate.`
  - Reuse volumes are attributed to loops with source and endpoint.
  - Reuse rate = reused / total demand, with the formula disclosed.
  - Evidence supports each reuse claim.

- **AI opportunities**
  - **Basin risk contextualization:** overlay physical water risk (stress, flood, drought projections) onto sites; flag emerging exposure.
  - **Quality anomaly detection** on discharge parameters against baseline and permit limits.
  - **Leak/loss detection** from withdrawal patterns.
  - *Guardrails:* stress datasets are cited and versioned; modeled projections labeled; no silent substitution of one basin dataset for another.

- **Key integrations:** Flow meters & SCADA; LIMS (lab results); WRI Aqueduct / WWF Water Risk Filter datasets; NPDES/discharge permit systems; CDP Water submission; ERP for water spend.

- **KPIs / metrics:** Total withdrawal/discharge/consumption (m³); stress-weighted withdrawal; water intensity; reuse/recycling rate; discharge-quality exceedance count; % withdrawal from high-stress basins.

- **Regulatory / framework drivers:** Clean Water Act/NPDES; ESRS E3; CDP Water Security; local abstraction/discharge licenses; GRI 303.

- **Provocations & open questions**
  1. A cubic meter in the Atacama is not a cubic meter in the Amazon. Should Onterris *refuse* to show unweighted water totals without the stress context beside them?
  2. Which water-stress dataset is authoritative when they disagree — and how do we prevent "dataset shopping" for a flattering number?
  3. Is "water positive" a meaningful claim or a marketing artifact, and how would the controls layer make such a claim auditable?
  4. Consumption (evaporation/incorporation) is harder to meter than withdrawal — how much estimation is acceptable before the number stops being disclosable?

---

## Module 4 — Waste & Circularity

### Module: Waste & Circularity
- **One-liner:** Cradle-to-grave tracking of hazardous and non-hazardous waste — manifests, diversion, and circularity — so disposal is documented, liability is bounded, and materials are kept in use.

- **Why it matters**
  - *Regulatory:* RCRA cradle-to-grave manifest tracking (e-Manifest); hazardous waste generator status; ESRS E5 (resource use & circular economy); Basel Convention for transboundary movement; extended producer responsibility (EPR) regimes.
  - *Investor/stakeholder:* Diversion rate and circularity are core ESG metrics; waste liabilities (Superfund/CERCLA generator liability) are financial risks; zero-waste-to-landfill claims are scrutinized.
  - *Planetary:* Waste is linear-economy leakage. Circularity — reuse, recycling, remanufacture — is how material throughput decouples from impact.

- **Primary personas:** Environmental Manager, Site EHS Manager, Contractor Coordinator (haulers/TSDFs), Procurement/Chemical Approver, EHS Data Analyst, Legal/Compliance Counsel (liability).

- **Key entities & data**
  - `WasteStream` — profile, EPA/EWC waste codes, hazard class, physical state, generation point.
  - `WasteManifest` — generator, transporter, TSDF (designated facility), quantities, dates; RCRA e-Manifest linkage; signatures/chain of custody.
  - `WasteShipment` — container counts, weights, DOT profile, destination, disposition method.
  - `DispositionMethod` — landfill, incineration (energy recovery vs. not), recycling, reuse, compost, treatment; diversion classification.
  - `TSDF` / `Hauler` — permits, EPA ID, audit status (link to supplier/contractor governance).
  - `CircularityMetric` — diverted mass, recycled content, reuse, waste intensity.
  - Relationships: `WasteStream → Manifest → Shipment → DispositionMethod → diversion & (optional) waste-related Scope 3 emissions`.

- **Core workflows**
  1. **Profiling:** Characterize stream, assign codes, determine generator status.
  2. **Manifesting:** Create/track manifest through transporter to TSDF; reconcile return copy (RCRA discrepancy handling).
  3. **Disposition & diversion:** Classify method; compute diversion; capture recycling certificates.
  4. **Liability & audit:** Maintain chain of custody; TSDF audit status; retention.
  5. **Disclosure:** Feed ESRS E5 / GRI 306 and waste-related Scope 3 (Category 5).

- **User stories**

  `US-WASTE-01 — As a Site EHS Manager, I want to create and track RCRA hazardous waste manifests through to the receiving TSDF, so that cradle-to-grave chain of custody is complete.`
  - Manifest captures generator, transporter, and designated facility with EPA IDs.
  - The system tracks status until the signed return copy is reconciled.
  - Missing return copies past the regulatory window raise an alert (RCRA exception report).

  `US-WASTE-02 — As an Environmental Manager, I want diversion rate computed from disposition methods, so that we can report and improve waste diverted from landfill.`
  - Each shipment's method classifies as diverted or disposed per a documented rule set.
  - Diversion rate = diverted mass / total mass, with energy-recovery treatment configurable and disclosed.
  - Recycling claims require a certificate/evidence to count as diverted.

  `US-WASTE-03 — As a Site EHS Manager, I want hazardous waste accumulation tracked against generator-status thresholds and time limits, so that we do not breach accumulation rules.`
  - Accumulation start dates and quantities track against LQG/SQG/VSQG thresholds.
  - Approaching time or quantity limits trigger alerts.
  - Generator status recalculates as monthly quantities change.

  `US-WASTE-04 — As a Contractor Coordinator, I want TSDF and hauler permit/audit status verified before shipment, so that we never ship to a non-compliant facility.`
  - Shipment creation checks the receiving facility's permit validity and audit status.
  - Expired permits or failed audits block the shipment.
  - Facility governance links to supplier/contractor records.

  `US-WASTE-05 — As a Legal/Compliance Counsel, I want a defensible waste chain-of-custody record per stream, so that generator liability exposure is documented and retrievable.`
  - Full custody chain (generator → transporter → TSDF) is reconstructable with signatures and dates.
  - Records meet retention requirements and are export-ready for regulators.
  - Discrepancies and their resolution are logged.

  `US-WASTE-06 — As an EHS Data Analyst, I want waste-related Scope 3 (Category 5) emissions estimated from disposition method and mass, so that end-of-life impact enters the carbon inventory.`
  - Emissions compute from mass × method-specific governed factor.
  - Estimates tag data quality and link to the GHG module.
  - Method changes (e.g., landfill → recycling) recompute the estimate.

  `US-WASTE-07 — As a Sustainability/ESG Lead, I want circularity indicators (recycled content, reuse, waste intensity), so that we can report progress beyond simple diversion.`
  - Recycled-content and reuse metrics compute from tracked flows.
  - Waste intensity normalizes by production.
  - Indicators map to ESRS E5 datapoints.

- **AI opportunities**
  - **Waste-code classification** from stream descriptions/SDS (suggest-only; hazardous determination stays human-approved).
  - **Manifest OCR & reconciliation** against expected shipments.
  - **Diversion-opportunity insights** from stream composition.
  - *Guardrails:* hazardous-waste determinations and generator-status calls require human sign-off; recycling/diversion claims require evidence to count.

- **Key integrations:** RCRA e-Manifest (EPA); hauler/TSDF systems; scale/weighbridge; ERP procurement (for material/recycled-content data); DOT shipping systems; SDS/chemical inventory (cross-domain).

- **KPIs / metrics:** Total waste generated (haz/non-haz); diversion rate; recycling rate; recycled content %; waste intensity; landfilled mass; manifest reconciliation rate; number of open manifest discrepancies.

- **Regulatory / framework drivers:** RCRA (40 CFR 260–279) & e-Manifest; Basel Convention; ESRS E5; GRI 306; CERCLA generator liability; EPR regulations; DOT hazmat.

- **Provocations & open questions**
  1. Waste-to-energy incineration: diversion win or emissions problem? How does the classification rule keep this honest rather than flattering?
  2. "Zero waste to landfill" often relies on energy recovery — should Onterris force disclosure of the disposition mix behind any zero-waste claim?
  3. Generator liability is effectively perpetual (CERCLA). Should retention default to indefinite, and who bears the storage cost?
  4. Recycled-content claims depend on supplier attestations — how far down the chain must evidence go before the claim is assurable?

---

## Module 5 — Spills & Environmental Releases

### Module: Spills & Environmental Releases
- **One-liner:** Capture, classify, and report environmental releases to air/land/water — with reportable-quantity determination, SPCC integration, and coordination with the incident domain, owning the environmental angle.

- **Why it matters**
  - *Regulatory:* CERCLA/EPCRA reportable quantities (RQ) and 24-hour reporting; Clean Water Act oil spill (SPCC/40 CFR 112) and NPDES; state agency notifications; TRI (Toxics Release Inventory, Form R) annual reporting.
  - *Investor/stakeholder:* Spills are visible, reputationally damaging events; frequency/severity trends signal operational discipline; NOVs and penalties are material.
  - *Planetary:* Releases are direct contamination of soil, water, and air. Fast, accurate reporting and remediation limit ecological harm.

- **Primary personas:** Frontline Worker (first report), Supervisor/Team Lead, Site EHS Manager, Environmental Manager, Legal/Compliance Counsel, Industrial Hygienist, Corporate EHS Director.

- **Key entities & data**
  - `ReleaseEvent` — substance, medium (air/soil/surface water/groundwater), estimated quantity, timestamp, location, cause; links to the incident record (cross-domain) but owns environmental fields.
  - `Substance` — CAS number, RQ, hazard data; linked to chemical inventory and TRI applicability.
  - `ReportableQuantityDetermination` — quantity vs. RQ, threshold logic, agency(ies) triggered, deadline clock.
  - `AgencyNotification` — agency, method, timestamp, reference number, personnel; SLA/deadline tracking.
  - `SPCCPlan` / `SecondaryContainment` — plan status, inspection records, capacity.
  - `RemediationAction` — containment, cleanup, disposal (links to Waste §4), closure.
  - `TRIRelease` — annual on-site/off-site release quantities by chemical.
  - Relationships: `ReleaseEvent → RQ determination → AgencyNotification (deadline)`, `ReleaseEvent → RemediationAction → WasteManifest`, `ReleaseEvent → TRIRelease (annual roll-up)`.

- **Core workflows**
  1. **First report:** Frontline/Supervisor logs release (mobile, offline-capable); minimum fields to start the clock.
  2. **RQ determination:** System compares quantity to RQ per substance/medium; identifies agencies and deadlines.
  3. **Notification:** Guided agency notifications with deadline countdown and confirmation capture.
  4. **Remediation:** Track containment/cleanup; generate waste manifests for recovered material.
  5. **Annual reporting:** Aggregate to TRI Form R; feed ESG disclosures.
  6. **Audit trail:** Full timeline, who-knew-what-when, notification proof.

- **User stories**

  `US-SPILL-01 — As a Frontline Worker, I want to report a spill from my phone in under a minute, including offline, so that the response clock starts immediately even with no signal.`
  - Minimal required fields (substance, approximate quantity, location, time) start the record.
  - Offline reports queue and sync with original timestamps preserved.
  - Submission notifies the Supervisor and Site EHS Manager.

  `US-SPILL-02 — As a Site EHS Manager, I want automatic reportable-quantity determination, so that I know within minutes which agencies must be notified and by when.`
  - The system compares released quantity to the substance RQ for the affected medium.
  - Triggered agencies and statutory deadlines display with a countdown.
  - The determination logic and inputs are logged for audit.

  `US-SPILL-03 — As an Environmental Manager, I want guided agency notifications with proof of timely reporting, so that we can demonstrate compliance with 24-hour rules.`
  - Notification workflow captures agency, method, timestamp, and reference number.
  - Late or approaching deadlines escalate.
  - Notification proof attaches to the event record.

  `US-SPILL-04 — As a Site EHS Manager, I want SPCC plan and secondary-containment inspections tracked, so that oil-spill prevention obligations are demonstrably met.`
  - Inspection schedules and results are recorded against each containment asset.
  - Overdue inspections and containment deficiencies raise alerts.
  - The current SPCC plan version is linked and retrievable.

  `US-SPILL-05 — As an Environmental Manager, I want recovered spill material to generate a waste manifest, so that cleanup disposal is tracked cradle-to-grave.`
  - Remediation actions can spawn a waste stream/manifest (Waste §4).
  - Disposal is linked back to the release event.
  - Chain of custody is continuous from release to disposal.

  `US-SPILL-06 — As a Legal/Compliance Counsel, I want a complete release timeline (detection → determination → notification → remediation), so that we can defend our response if challenged.`
  - The timeline is immutable and reconstructable with actors and timestamps.
  - All notifications and their proofs are included.
  - Export is regulator/litigation-ready.

  `US-SPILL-07 — As an Environmental Manager, I want on-site and off-site releases aggregated for annual TRI reporting, so that Form R is defensible and on time.`
  - Reportable substances aggregate to annual on-/off-site release totals.
  - Thresholds for TRI applicability are evaluated per chemical.
  - The submission package traces to underlying release events.

- **AI opportunities**
  - **RQ & regulatory-trigger assistant:** given substance and quantity, surface likely agencies and deadlines (decision stays human-confirmed).
  - **Photo-based severity/volume estimation** as a starting estimate (labeled as estimate).
  - **Notification drafting** for agency forms with the event facts pre-filled.
  - *Guardrails:* RQ thresholds come from governed regulatory data with citations; AI never files a notification autonomously; quantity estimates are flagged and human-adjustable.

- **Key integrations:** Incident management (cross-domain, shared event); chemical inventory/SDS; agency reporting portals (NRC, state agencies, EPA TRI-MEweb); Waste module; geospatial/site mapping.

- **KPIs / metrics:** Number of releases (by medium/severity); reportable vs. non-reportable count; on-time notification rate; volume released; number of NOVs/penalties; TRI total releases; mean time to notification.

- **Regulatory / framework drivers:** CERCLA/EPCRA (RQ, EPCRA 304); Clean Water Act SPCC (40 CFR 112) & oil spill reporting; EPCRA 313/TRI (Form R); state release-notification rules; ESRS E2 (pollution).

- **Provocations & open questions**
  1. The RQ clock starts at *discovery* — but discovery is a judgment call. How does Onterris timestamp "reasonable knowledge" defensibly without incentivizing willful blindness?
  2. Estimated release volumes drive legal exposure. Should the platform force a documented estimation basis on every release, and lock the first estimate as a matter of record?
  3. Where does "environmental release" end and "safety incident" begin, and how do the shared record and domain-specific fields avoid double-counting or gaps?
  4. Should minor, sub-RQ releases still be trended, since frequency is the early-warning signal that precedes a major event?

---

## Module 6 — Environmental Permits, Limits & Monitoring

### Module: Environmental Permits, Limits & Monitoring
- **One-liner:** A live registry of environmental permits, their conditions and limits, monitoring/sampling calendars, and agency-report generation — turning static permit PDFs into enforceable, tracked obligations.

- **Why it matters**
  - *Regulatory:* Clean Air Act Title V and NSR/PSD permits; NPDES water discharge permits; RCRA permits; myriad conditions with monitoring, recordkeeping, and reporting (MRR) obligations; DMRs, semi-annual/annual compliance certifications.
  - *Investor/stakeholder:* Permit exceedances and NOVs are material compliance risks; a clean compliance record is a license-to-operate signal.
  - *Planetary:* Permits are the legal embodiment of environmental limits. Meeting them is the floor of environmental responsibility; tracking them prevents quiet, cumulative harm.

- **Primary personas:** Environmental Manager (owner), Site EHS Manager, Industrial Hygienist, EHS Data Analyst, Legal/Compliance Counsel, Corporate EHS Director, Internal/External Auditor.

- **Key entities & data**
  - `Permit` — type (Title V, NPDES, RCRA, stormwater, etc.), issuing agency, permit number, effective/expiry, renewal lead time, status.
  - `PermitCondition` — parsed condition text, obligation type (limit, monitoring, recordkeeping, reporting), responsible party.
  - `EmissionLimit` / `DischargeLimit` — parameter, limit value, averaging period, unit, applicability.
  - `MonitoringRequirement` — parameter, method, frequency, location; drives the calendar.
  - `SamplingEvent` / `MonitoringResult` — scheduled vs. actual, result value, method, lab, evidence.
  - `LimitExceedance` — parameter, measured value, limit, magnitude, deviation report, corrective action.
  - `AgencyReport` — DMR, Title V semi-annual/annual cert, deviation report; generation and submission tracking.
  - Relationships: `Permit → Condition → (Limit / MonitoringRequirement) → SamplingEvent → Result → (Exceedance?) → AgencyReport`. Limits shared with GHG/criteria pollutants, Water quality, and Waste.

- **Core workflows**
  1. **Permit onboarding:** Ingest permit; parse conditions into structured obligations; assign owners.
  2. **Calendar generation:** Build the sampling/monitoring/reporting calendar from requirements.
  3. **Monitoring execution:** Record sampling events and results; compare to limits.
  4. **Exceedance handling:** Detect exceedances; open deviation reports and corrective actions; route notifications.
  5. **Agency reporting:** Generate DMRs/compliance certifications from tracked data; track submission.
  6. **Renewal management:** Alert on renewal lead times; track applications.

- **User stories**

  `US-EPRM-01 — As an Environmental Manager, I want permit conditions parsed into trackable obligations with owners and due dates, so that no MRR requirement falls through the cracks.`
  - Each condition becomes a discrete obligation with type, owner, and frequency.
  - Obligations without an assigned owner are flagged.
  - The original permit text is linked to each parsed obligation for verification.

  `US-EPRM-02 — As a Site EHS Manager, I want an auto-generated sampling and monitoring calendar, so that required samples are collected on schedule.`
  - The calendar derives from monitoring requirements (parameter, frequency, method).
  - Upcoming and overdue samples alert responsible personnel.
  - Completed sampling events link results and evidence back to the requirement.

  `US-EPRM-03 — As an Industrial Hygienist, I want monitoring results automatically compared to permit limits, so that exceedances are detected the moment data is entered.`
  - Results compare against the applicable limit and averaging period.
  - Exceedances open a deviation record with magnitude and timestamp.
  - Rolling-average limits are computed correctly across sampling events.

  `US-EPRM-04 — As an Environmental Manager, I want deviation/exceedance reports and corrective actions managed to closure, so that we can demonstrate response to regulators.`
  - Each exceedance links a root cause and corrective action with owner and due date.
  - Notification obligations (if any) trigger with deadlines.
  - Closure requires evidence and sign-off.

  `US-EPRM-05 — As an Environmental Manager, I want DMRs and Title V compliance certifications generated from tracked monitoring data, so that agency reports are accurate and on time.`
  - Reports assemble from the underlying monitoring results with no manual re-keying.
  - Any data gaps block generation and are flagged.
  - Submission (date, method, confirmation) is tracked and retained.

  `US-EPRM-06 — As a Legal/Compliance Counsel, I want permit renewal deadlines tracked with lead-time alerts, so that we never operate on a lapsed permit.`
  - Renewal lead times generate alerts well before expiry.
  - Application progress is tracked to submission.
  - Expired/expiring permits appear on a compliance dashboard.

  `US-EPRM-07 — As a Corporate EHS Director, I want an enterprise permit-compliance dashboard, so that I can see exceedances, overdue obligations, and upcoming renewals across all sites.`
  - The dashboard aggregates by site, permit type, and status, respecting RLS.
  - Exceedance counts and on-time reporting rates are visible.
  - Drill-down reaches individual obligations and evidence.

  `US-EPRM-08 — As an Internal/External Auditor, I want to verify that every monitoring obligation has evidence of completion, so that I can assess permit-compliance controls.`
  - Each obligation shows scheduled vs. actual completion with evidence.
  - Gaps and late completions are visible and explained.
  - The view is read-only and scoped by RLS.

- **AI opportunities**
  - **Permit-condition extraction:** parse permit PDFs into structured obligations (human verifies against source text before activation).
  - **Exceedance prediction:** flag parameters trending toward limits before they breach.
  - **Report drafting:** assemble DMR/deviation narratives from tracked data with citations.
  - *Guardrails:* parsed conditions are human-verified against source; predictions are advisory; generated reports trace every value to its monitoring result.

- **Key integrations:** LIMS (lab results); CEMS (continuous monitoring); agency portals (EPA NetDMR, state e-permitting, CDX); GHG/Water/Waste modules (shared limits); document management for permit files.

- **KPIs / metrics:** Number of active permits; permit-exceedance count; on-time monitoring completion rate; on-time agency-report rate; open deviations; obligations with evidence (%); permits within renewal window.

- **Regulatory / framework drivers:** Clean Air Act Title V / NSR / PSD; NPDES (Clean Water Act); RCRA permits; stormwater (MSGP); state MRR requirements; ESRS E2 (pollution) linkage.

- **Provocations & open questions**
  1. Permit PDFs are dense, inconsistent legal prose. How much AI parsing is acceptable before a mis-parsed condition becomes a compliance failure — and who signs off?
  2. Rolling-average limits mean a single high reading may or may not be a violation depending on the window. Should the system show "at-risk" states, and does surfacing them create discoverable admissions?
  3. When monitoring data is missing, is it a data gap or a de facto exceedance? How should the default lean?
  4. Should predictive exceedance alerts be logged — creating a record that the company "knew" — and how does that interact with legal exposure?

---

## Module 7 — ESG Disclosure, Frameworks & Assurance

### Module: ESG Disclosure, Frameworks & Assurance
- **One-liner:** A multi-framework disclosure engine that maps governed environmental and social data to GRI/SASB/TCFD/CDP/CSRD-ESRS/ISSB/SBTi datapoints — with materiality assessment, internal controls, and one-click assurance packages.

- **Why it matters**
  - *Regulatory:* CSRD/ESRS mandatory assured sustainability reporting for in-scope EU and non-EU companies; ISSB (IFRS S1/S2) adoption globally; SEC climate rule and California SB 253/261; mandatory limited→reasonable assurance trajectory.
  - *Investor/stakeholder:* ESG ratings, index inclusion, and capital access hinge on disclosure quality; assurance is becoming table stakes; greenwashing enforcement (e.g., EU Green Claims, SEC) raises the cost of loose claims.
  - *Planetary:* Honest, comparable, assured disclosure is the accountability mechanism that turns pledges into tracked obligations. This module is where "For Planet & Progress" is proven or exposed.

- **Primary personas:** Sustainability/ESG Lead (owner), Corporate EHS Director, Executive Leadership/Board, Internal/External Auditor, Legal/Compliance Counsel, EHS Data Analyst, System Administrator.

- **Key entities & data**
  - `Framework` — GRI, SASB, TCFD, CDP, CSRD/ESRS, ISSB S1/S2, SBTi; versioned.
  - `Datapoint` — framework-specific disclosure requirement (e.g., ESRS E1-6 gross Scope 1); ID, definition, unit, mandatory/conditional, tags.
  - `DatapointMapping` — maps a governed metric/source (GHG, Energy, Water, Waste, etc.) to one or more framework datapoints; the crosswalk that lets data be entered once and disclosed many ways.
  - `MaterialityAssessment` — topics, impact & financial materiality scores (double materiality), stakeholder inputs, evidence; determines which datapoints are in scope.
  - `DisclosureLineItem` — value, period, source metric, assurance status, sign-offs, restatement history.
  - `Control` — completeness/accuracy/boundary/cutoff test, owner, evidence, test result (see §0.4).
  - `AssurancePackage` — bundled lineage, evidence, controls, sign-offs for a datapoint or report.
  - `Target` — SBTi/net-zero/interim targets, base year, trajectory, progress.
  - `Report` — a period's assembled disclosure for a framework, with status and approval workflow.
  - Relationships: `Metric → DatapointMapping → DisclosureLineItem → (Controls + AssurancePackage) → Report`; `MaterialityAssessment → in-scope Datapoints`.

- **Core workflows**
  1. **Materiality:** Conduct double-materiality assessment; determine in-scope topics/datapoints.
  2. **Mapping:** Crosswalk governed metrics to framework datapoints (enter once, disclose many).
  3. **Collection & controls:** Pull metric values; run control tests; resolve exceptions with segregation of duties.
  4. **Assembly & approval:** Assemble the report; route sign-offs; lock the version.
  5. **Assurance:** Produce assurance packages; support limited/reasonable assurance engagements; track findings.
  6. **Submission & restatement:** Submit to CDP/registries/regulators; manage restatements per §0.4.

- **User stories**

  `US-ESG-01 — As a Sustainability/ESG Lead, I want to enter each metric once and map it to multiple framework datapoints, so that GRI, CDP, and ESRS disclosures stay consistent without duplicate entry.`
  - A single governed metric maps to datapoints across frameworks via the crosswalk.
  - Changing the underlying metric propagates (with versioning) to all linked disclosures.
  - Mapping definitions are versioned and auditable.

  `US-ESG-02 — As a Sustainability/ESG Lead, I want to run a double-materiality assessment, so that our ESRS disclosure scope is defensible and evidence-backed.`
  - Topics are scored on impact and financial materiality with documented inputs.
  - Stakeholder engagement evidence attaches to the assessment.
  - The assessment output drives which datapoints become mandatory in the report.

  `US-ESG-03 — As an Internal Auditor, I want control tests (completeness, accuracy, boundary, cutoff) on each disclosure line item, so that we can attest to internal controls over sustainability reporting.`
  - Each material line item has assigned controls with owners and evidence.
  - Test results (pass/fail) and exceptions are tracked to resolution.
  - Segregation of duties is enforced between preparer and approver.

  `US-ESG-04 — As an External Auditor, I want a one-click assurance package per datapoint, so that I can perform limited or reasonable assurance efficiently and independently.`
  - The package bundles lineage, evidence, factor versions, methods, controls, and sign-offs.
  - Access is read-only and RLS-scoped to the engagement.
  - Findings can be logged and linked back to line items.

  `US-ESG-05 — As Executive Leadership/Board, I want a disclosure-readiness and completeness view, so that I can sign the report knowing what is assured, estimated, or outstanding.`
  - The view shows per-datapoint status: complete/assured/estimated/gap.
  - Estimated and unassured figures are clearly distinguished.
  - Sign-off is captured with the reviewed version locked.

  `US-ESG-06 — As a Sustainability/ESG Lead, I want SBTi/net-zero targets tracked against actuals with base-year discipline, so that we report credible, comparable progress.`
  - Targets store base year, trajectory, and scope coverage.
  - Progress recomputes when the base year is restated (§0.4).
  - Off-track targets are flagged with the gap quantified.

  `US-ESG-07 — As a Legal/Compliance Counsel, I want every public sustainability claim linked to its supporting evidence and controls, so that we can defend against greenwashing challenges.`
  - Claims register links to the underlying line items, methods, and evidence.
  - Unsupported or weakly-supported claims are flagged before publication.
  - A claim's full support package is export-ready.

  `US-ESG-08 — As a Sustainability/ESG Lead, I want restatements managed with materiality thresholds and disclosed rationale, so that changes to prior disclosures are transparent and controlled.`
  - Restatements above threshold require elevated approval and a disclosed reason.
  - Before/after values and the delta are recorded.
  - Prior published versions remain retrievable.

  `US-ESG-09 — As an EHS Data Analyst, I want ESRS/ISSB gap analysis against our current data, so that we know which datapoints we cannot yet report and why.`
  - The system lists in-scope datapoints lacking data or evidence.
  - Each gap shows the missing source and owner.
  - Gap closure is trackable toward a reporting deadline.

  `US-ESG-10 — As a System Administrator, I want framework versions and mappings updatable without breaking historical disclosures, so that we can adopt new standard versions safely.`
  - Framework/datapoint definitions are versioned and effective-dated.
  - Historical reports remain rendered under the version they used.
  - Mapping changes are logged with actor and rationale.

  `US-ESG-11 — As a Sustainability/ESG Lead, I want to submit to CDP and regulatory registries from the platform, so that submissions carry the same governed data and are tracked.`
  - Submission packages assemble from locked, approved line items.
  - Submission status, confirmations, and scores are recorded.
  - Any post-submission change triggers restatement handling.

- **AI opportunities**
  - **Framework crosswalk assistance:** propose datapoint mappings and flag likely gaps (human confirms the mapping).
  - **Materiality synthesis:** cluster stakeholder inputs and peer/industry signals into candidate material topics.
  - **Disclosure narrative drafting:** draft management-commentary text grounded strictly in governed figures with citations.
  - **Greenwashing/claim-risk screening:** scan draft claims for unsupported or overstated language relative to the evidence.
  - **Gap analysis** across evolving framework versions.
  - *Guardrails:* narratives cite the exact governed figures; AI never asserts a number the data does not support; claim-risk screening is advisory to Legal; mappings and materiality outcomes require human sign-off; full methodology transparency preserved for assurance.

- **Key integrations:** All environmental modules (GHG/Energy/Water/Waste/Spill/EPRM/Supplier/Nature); CDP; ESG rating agencies (MSCI, Sustainalytics, EcoVadis); GRI/EFRAG/ISSB taxonomy sources; ERP/GL for financial linkage; XBRL/ESEF tagging for ESRS digital reporting; assurance-provider workpaper tools.

- **KPIs / metrics:** Disclosure completeness (% datapoints reported); assurance-ready coverage (% with complete lineage/controls); estimated-vs-measured share of disclosed figures; number of restatements; materiality coverage; on-time submission rate; control-test pass rate; claims-with-evidence (%).

- **Regulatory / framework drivers:** CSRD/ESRS (double materiality, digital tagging, mandatory assurance); ISSB IFRS S1/S2; TCFD; GRI Standards; SASB; CDP; SBTi; SEC climate rule; California SB 253/261; EU Green Claims Directive.

- **Provocations & open questions**
  1. If every disclosure carried a visible "% estimated vs. measured" and "assured vs. unassured" badge, would half of today's ESG reports survive scrutiny — and should Onterris make that badge non-removable?
  2. Double materiality asks companies to judge their own impact on the world. How do we keep that assessment from becoming self-serving scope-narrowing?
  3. Assurance is moving limited → reasonable. What is the minimum control maturity Onterris should *require* before letting a figure be labeled "assurance-ready"?
  4. When a governed metric changes after a report is published, the restatement is honest but costly. Where is the materiality line, and who decides?
  5. Can a system of record structurally prevent greenwashing, or only make it *auditable after the fact*? What would "prevention by design" actually look like?
  6. Should the platform ever *block* publication of a claim it cannot evidence — overriding the customer — and is that a product we can sell?

---

## Module 8 — Supplier & Value-Chain Sustainability

### Module: Supplier & Value-Chain Sustainability
- **One-liner:** Collect, score, and improve supplier ESG and emissions data to move Scope 3 from spend-based estimates toward primary, supplier-specific figures — the hardest and largest part of most footprints.

- **Why it matters**
  - *Regulatory:* CSRD value-chain reporting; CSDDD (due diligence) and similar supply-chain laws; SB 253 Scope 3; import/forced-labor and deforestation regs (EUDR) touching value-chain data.
  - *Investor/stakeholder:* Scope 3 is typically the majority of a company's footprint; supplier engagement is scrutinized; EcoVadis/CDP Supply Chain scores drive procurement decisions.
  - *Planetary:* Value-chain decarbonization is where the largest real-world reductions live. Primary supplier data is the antidote to spend-based hand-waving.

- **Primary personas:** Procurement/Chemical Approver (owner-adjacent), Sustainability/ESG Lead, Contractor Coordinator/external Contractor, EHS Data Analyst, Environmental Manager, Legal/Compliance Counsel.

- **Key entities & data**
  - `Supplier` — entity, tier, category, spend, geography, criticality; links to ERP vendor master.
  - `SupplierDataRequest` / `Campaign` — questionnaire, period, deadline, reminders, response status.
  - `SupplierMetric` — reported emissions (product/organizational), energy, water, targets, certifications, methodology; data-quality tier.
  - `PrimaryFactor` — supplier-specific emission factor derived from supplier data (governed into the Registry §0.2 on approval).
  - `ESGScorecard` — weighted score across environmental/social/governance criteria; benchmarking.
  - `ProductCarbonFootprint` (PCF) — supplier-provided product-level footprint; PACT/PCF exchange linkage.
  - `Attestation` / `Evidence` — supplier documents, certifications, third-party verification status.
  - Relationships: `Supplier → Campaign → SupplierMetric → (approval) → PrimaryFactor → GHG Scope 3 uplift`; `Supplier → ESGScorecard → procurement decision`.

- **Core workflows**
  1. **Prioritization:** Rank suppliers by spend/emissions/criticality for engagement.
  2. **Campaign:** Issue data requests via supplier portal; track responses; remind/escalate.
  3. **Validation:** Check supplier data quality, methodology, and evidence; verify vs. benchmarks.
  4. **Uplift:** Approve supplier-specific factors/PCFs to replace spend-based estimates in Scope 3 (§1).
  5. **Scoring:** Compute ESG scorecards; feed procurement and disclosure.
  6. **Improvement:** Track supplier targets and engagement over time.

- **User stories**

  `US-SUP-01 — As a Procurement/Chemical Approver, I want suppliers prioritized by emissions and spend, so that we engage the vendors that actually move our Scope 3.`
  - Suppliers rank by estimated emissions contribution and spend.
  - The list flags high-impact suppliers lacking primary data.
  - Prioritization respects category and criticality.

  `US-SUP-02 — As a Sustainability/ESG Lead, I want to run supplier data-collection campaigns through a portal, so that we gather primary emissions and ESG data at scale.`
  - Campaigns issue questionnaires with deadlines and automated reminders.
  - Response status (invited/started/submitted/verified) is tracked.
  - Non-responders escalate to procurement owners.

  `US-SUP-03 — As an external Contractor/Supplier, I want a simple portal to submit my emissions and ESG data with evidence, so that I can respond once and reuse it across customers.`
  - The portal accepts structured metrics plus evidence uploads.
  - Previously submitted data can be reused/updated across periods.
  - The supplier sees exactly what is requested and why.

  `US-SUP-04 — As an EHS Data Analyst, I want supplier-specific factors to replace spend-based Scope 3 estimates once validated, so that our inventory data quality improves measurably.`
  - Validated supplier data can be approved into a governed primary factor.
  - The Scope 3 estimate switches from spend-based to supplier-specific with the change logged.
  - Data-quality metrics show the uplift (% primary data).

  `US-SUP-05 — As a Procurement/Chemical Approver, I want ESG scorecards per supplier, so that sustainability is a factor in sourcing decisions.`
  - Scorecards weight environmental/social/governance criteria transparently.
  - Scores benchmark within category.
  - Scorecards are exportable to sourcing/RFx processes.

  `US-SUP-06 — As a Sustainability/ESG Lead, I want product carbon footprints exchanged in a standard format, so that we can build product-level Scope 3 with interoperable data.`
  - PCFs import/export via a recognized exchange standard (e.g., PACT).
  - Each PCF records methodology and boundary.
  - PCFs link to the relevant product/BOM where available.

  `US-SUP-07 — As a Legal/Compliance Counsel, I want supplier attestations and verification status tracked, so that value-chain due-diligence obligations are demonstrable.`
  - Attestations, certifications, and third-party verification are recorded with validity dates.
  - Expiring/expired attestations alert.
  - Records are export-ready for due-diligence reporting.

  `US-SUP-08 — As an Environmental Manager, I want supplier data quality flagged and trended, so that we do not treat an unverified supplier estimate as if it were assured.`
  - Each supplier metric carries a data-quality tier and verification flag.
  - Unverified data is visually distinct from verified/primary data.
  - Data-quality trends inform engagement priorities.

- **AI opportunities**
  - **Supplier response validation:** detect implausible values against sector benchmarks and prior submissions.
  - **Data-request tailoring:** generate category-appropriate questionnaires.
  - **Document extraction:** pull metrics from supplier sustainability reports/certificates (evidence-linked, human-verified).
  - **Response drafting help for suppliers** (on the portal) to reduce friction.
  - *Guardrails:* supplier-derived factors require validation before entering the governed Registry; benchmark flags are advisory; extracted values retain source evidence and human verification; unverified data never silently becomes "primary."

- **Key integrations:** ERP vendor master & spend (SAP/Oracle/Coupa/Ariba); EcoVadis, CDP Supply Chain; PACT/PCF exchange networks; supplier portals & SSO; third-party ESG data providers; GHG module (Scope 3 uplift).

- **KPIs / metrics:** Scope 3 primary-data coverage (%); supplier response rate; number of suppliers with validated data; average supplier ESG score; emissions covered by engaged suppliers (%); PCF coverage; verified-vs-unverified data share.

- **Regulatory / framework drivers:** GHG Protocol Scope 3; CSRD value-chain; CSDDD; California SB 253; EUDR (deforestation); CDP Supply Chain; PACT Pathfinder Framework.

- **Provocations & open questions**
  1. Spend-based Scope 3 rewards *spending less*, not *emitting less*. Does the uplift-to-primary pathway create perverse interim incentives, and how do we message the transition?
  2. Suppliers self-report with little verification. What verification floor should Onterris require before letting supplier data replace a (bad but consistent) estimate?
  3. Double counting across value chains is rampant — one company's Scope 3 is another's Scope 1. Should the platform surface likely overlaps, even uncomfortably?
  4. Small suppliers lack capacity to report. Does demanding data entrench large incumbents, and can the portal lower the barrier without lowering the bar?
  5. When a supplier's primary data is *worse* than our estimate but *more real*, which do we disclose — and what does assurance prefer?

---

## Module 9 — Biodiversity, Nature & Land Stewardship

### Module: Biodiversity, Nature & Land Stewardship
- **One-liner:** Map operational sites against nature — protected areas, water stress, ecosystem sensitivity — and track land footprint, dependencies, and impacts toward TNFD-aligned nature disclosure.

- **Why it matters**
  - *Regulatory:* TNFD (voluntary but rapidly adopting); ESRS E4 (biodiversity & ecosystems) mandatory under CSRD for material undertakings; Kunming-Montreal Global Biodiversity Framework Target 15 (business disclosure); EUDR (deforestation-free supply chains); local land-use and habitat permits.
  - *Investor/stakeholder:* Nature is "the next climate" for investors; nature-related financial risk and dependency (pollination, water, soil) are increasingly priced; deforestation exposure is a reputational flashpoint.
  - *Planetary:* Biodiversity loss is a planetary boundary alongside climate. Land-use change is its leading driver. Measuring site-level nature interface is the precondition for reducing harm and enabling restoration.

- **Primary personas:** Environmental Manager (owner), Sustainability/ESG Lead, Site EHS Manager, EHS Data Analyst, Executive Leadership/Board, Legal/Compliance Counsel.

- **Key entities & data**
  - `Site`/`LandParcel` — location, area, land-use type, tenure, ecosystem type; effective-dated.
  - `NatureContext` — proximity to protected/Key Biodiversity Areas, water stress, deforestation risk, species sensitivity; sourced from spatial datasets (WDPA, IBAT, KBA, Global Forest Watch), versioned.
  - `Dependency` — ecosystem services the operation relies on (water, pollination, climate regulation) with materiality.
  - `Impact` — land conversion, habitat disturbance, pollution, invasive species; magnitude and driver.
  - `LandUseChange` — conversion events, before/after ecosystem, date, offset/restoration linkage.
  - `RestorationProject` / `Offset` — area, type, status, additionality, verification.
  - `LEAPAssessment` — Locate/Evaluate/Assess/Prepare workflow record for TNFD.
  - Relationships: `Site → NatureContext (spatial) → Dependencies & Impacts → LEAP assessment → ESRS E4/TNFD disclosure`; `LandUseChange → RestorationProject`.

- **Core workflows**
  1. **Locate:** Map sites against spatial nature datasets; identify sensitive-area interface.
  2. **Evaluate:** Assess dependencies and impacts per site (LEAP).
  3. **Assess:** Prioritize material nature-related risks and opportunities.
  4. **Land accounting:** Track land footprint, use change, and restoration.
  5. **Disclose:** Feed TNFD/ESRS E4 datapoints to the ESG module.

- **User stories**

  `US-NAT-01 — As an Environmental Manager, I want sites automatically screened against protected and Key Biodiversity Areas, so that we know where operations interface with sensitive nature.`
  - Sites screen against versioned spatial datasets (WDPA/KBA/IBAT).
  - Proximity/overlap flags surface with the dataset and version cited.
  - High-sensitivity interfaces route to assessment.

  `US-NAT-02 — As a Sustainability/ESG Lead, I want a LEAP-based nature assessment per material site, so that our TNFD disclosure is structured and defensible.`
  - The workflow steps through Locate/Evaluate/Assess/Prepare with evidence.
  - Dependencies and impacts are recorded with materiality.
  - Assessment output maps to TNFD/ESRS E4 datapoints.

  `US-NAT-03 — As an EHS Data Analyst, I want land footprint and land-use-change tracked, so that we can report habitat impact and conversion.`
  - Land parcels record area, use type, and ecosystem.
  - Conversion events capture before/after ecosystem and date.
  - No-deforestation/conversion status is evaluable against a cutoff date.

  `US-NAT-04 — As an Environmental Manager, I want deforestation risk screened for relevant sites and commodities, so that we can meet EUDR-style obligations.`
  - Sites/commodities screen against forest-loss datasets (e.g., Global Forest Watch).
  - Risk flags link to the geolocation evidence required by EUDR.
  - High-risk cases route to due diligence.

  `US-NAT-05 — As a Sustainability/ESG Lead, I want restoration and offset projects tracked with additionality and verification, so that nature claims are credible.`
  - Projects record area, type, additionality basis, and verification status.
  - Unverified or low-additionality projects are flagged.
  - Claims link to project evidence for the ESG claims register (§7).

  `US-NAT-06 — As Executive Leadership/Board, I want a nature-risk exposure summary across the portfolio, so that we understand nature-related financial risk alongside climate.`
  - The summary aggregates sites by nature sensitivity and dependency materiality.
  - Physical and transition nature risks are distinguished.
  - Drill-down reaches site-level LEAP assessments.

- **AI opportunities**
  - **Spatial risk screening at scale:** overlay site coordinates on nature datasets and surface priority interfaces.
  - **Dependency/impact suggestion** by sector/ecosystem to seed LEAP assessments (human validates).
  - **Satellite/remote-sensing change detection** for land-use change and deforestation (flagged as modeled, evidence-linked).
  - *Guardrails:* spatial datasets are cited and versioned; remote-sensing inferences are labeled and human-reviewed; additionality of offsets is never asserted by AI without verification evidence.

- **Key integrations:** Spatial datasets (WDPA, IBAT, KBA, Global Forest Watch, ENCORE for dependencies); GIS systems; satellite/remote-sensing providers; supply-chain geolocation (from Supplier §8, EUDR); ESG module (TNFD/ESRS E4 disclosure).

- **KPIs / metrics:** Number/area of sites in or near protected areas; land footprint (ha); land-use-change/conversion area; deforestation-risk site count; restored/protected area (ha); material nature dependencies identified; sites with completed LEAP assessments (%).

- **Regulatory / framework drivers:** TNFD (LEAP); ESRS E4; Kunming-Montreal GBF Target 15; EUDR; SBTN (Science Based Targets for Nature); local habitat/land-use permits.

- **Provocations & open questions**
  1. Nature has no single "tCO2e." Without a common unit, how does Onterris make biodiversity impact comparable enough to manage without collapsing it into false precision?
  2. Offsets and restoration are riddled with additionality and permanence problems. Should the platform default to *skepticism*, flagging every unverified nature claim?
  3. Dependencies (a factory that needs a river) are as material as impacts, yet rarely disclosed. Should Onterris force dependency disclosure even when it reveals vulnerability?
  4. Remote sensing can detect land-use change the company would rather not see. Does creating that record increase legal exposure, and do we build it anyway because "For Planet & Progress" demands it?
  5. Is nature disclosure repeating climate's early mistakes — lots of measurement, little reduction — and how does the product bias toward action over accounting?

---

## Cross-Module Dependencies (at a glance)

| Producer → Consumer | What flows |
|---|---|
| Energy (§2) → GHG (§1) | Consumption & renewable instruments → market/location Scope 2 |
| Waste (§4) → GHG (§1) | Disposition + mass → Scope 3 Category 5 |
| Supplier (§8) → GHG (§1) | Validated primary factors/PCFs → Scope 3 uplift |
| Spills (§5) ↔ Incident domain | Shared event record; environmental fields owned here |
| Spills (§5) → Waste (§4) | Recovered material → manifest |
| Water/GHG/Waste → EPRM (§6) | Limits, monitoring results, exceedances |
| All modules → ESG (§7) | Governed metrics → framework datapoints, controls, assurance |
| Nature (§9) + Water (§3) | Shared spatial/stress context |
| Registry (§0.2) → all | Governed factors, GWP sets, unit conversions |
| Lineage spine (§0.1) → all | Source-to-disclosure traceability |

---

## Summary

**Modules (9):**
1. Air Emissions & GHG Accounting (`GHG`)
2. Energy Management & Decarbonization (`ENGY`)
3. Water Management & Stewardship (`WATER`)
4. Waste & Circularity (`WASTE`)
5. Spills & Environmental Releases (`SPILL`)
6. Environmental Permits, Limits & Monitoring (`EPRM`)
7. ESG Disclosure, Frameworks & Assurance (`ESG`)
8. Supplier & Value-Chain Sustainability (`SUP`)
9. Biodiversity, Nature & Land Stewardship (`NAT`)

**User-story count by module:** GHG 10 · ENGY 6 · WATER 5 · WASTE 7 · SPILL 7 · EPRM 8 · ESG 11 · SUP 8 · NAT 6 — **total: 68 user stories** across Environmental Manager, Sustainability/ESG Lead, Executive/Board, Internal/External Auditor, Procurement/Chemical Approver, Site EHS Manager, Corporate EHS Director, EHS Data Analyst, Legal/Compliance Counsel, Frontline Worker, Supervisor, Industrial Hygienist, Contractor/Supplier, and System Administrator.

**Cross-cutting architecture (the differentiator):** Data Lineage & Assurance Spine (§0.1), Emission-Factor & Methodology Registry (§0.2), Organizational Boundary & Consolidation Model (§0.3), and a Restatement/Materiality/Controls framework (§0.4) — treating ESG data as audit-grade, financial-adjacent data.
