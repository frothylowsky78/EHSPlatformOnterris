-- =============================================================================
-- Global reference data — safe to load on any environment (no tenant data).
-- Supabase runs this automatically on `supabase db reset`.
-- =============================================================================
-- Regulatory citations the AI advisor is allowed to cite. Only rows with
-- source_verified = true may be surfaced with a citation (see docs/AI_SAFETY.md).
-- Codes and URLs below are real US federal regulations; verify against eCFR
-- before relying on them operationally.

insert into regulatory_citations (code, agency, title, summary, source_url, source_verified) values
  ('29 CFR 1904', 'OSHA', 'Recording and Reporting Occupational Injuries and Illnesses',
   'Defines which work-related injuries and illnesses are recordable and reportable, and the timelines for reporting fatalities and severe injuries.',
   'https://www.osha.gov/laws-regs/regulations/standardnumber/1904', true),
  ('29 CFR 1910.147', 'OSHA', 'The Control of Hazardous Energy (Lockout/Tagout)',
   'Requires energy-control procedures to protect workers from unexpected machine start-up or release of stored energy during service and maintenance.',
   'https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147', true),
  ('29 CFR 1910.212', 'OSHA', 'General Requirements for All Machines',
   'Requires machine guarding to protect operators and other employees from hazards such as points of operation, nip points, and rotating parts.',
   'https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.212', true),
  ('29 CFR 1910.178', 'OSHA', 'Powered Industrial Trucks',
   'Covers the design, maintenance, and safe operation of forklifts and other powered industrial trucks, including operator training and certification.',
   'https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178', true),
  ('29 CFR 1910.1200', 'OSHA', 'Hazard Communication',
   'Requires classification and communication of chemical hazards via labels and safety data sheets, and a written hazard communication program.',
   'https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.1200', true),
  ('29 CFR 1910.146', 'OSHA', 'Permit-Required Confined Spaces',
   'Establishes a permit program for confined spaces that pose atmospheric or engulfment hazards, including entry procedures and rescue provisions.',
   'https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146', true),
  ('40 CFR 112', 'EPA', 'Oil Pollution Prevention (SPCC)',
   'Requires facilities with oil storage above thresholds to prepare and implement Spill Prevention, Control, and Countermeasure (SPCC) plans.',
   'https://www.ecfr.gov/current/title-40/chapter-I/subchapter-D/part-112', true)
on conflict do nothing;
