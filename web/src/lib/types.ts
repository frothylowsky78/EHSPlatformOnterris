// Domain types mirroring the database enums and core tables.
// In a full build these would be generated from the DB via
// `supabase gen types typescript` — kept hand-written here so the prototype
// reads clearly without a generation step.

export type EhsRole =
  | "admin"
  | "ehs_manager"
  | "supervisor"
  | "worker"
  | "auditor"
  | "viewer";

export type IncidentType =
  | "injury"
  | "illness"
  | "near_miss"
  | "property_damage"
  | "environmental_spill"
  | "fire"
  | "vehicle"
  | "security"
  | "other";

export type IncidentSeverity = "low" | "medium" | "high" | "critical";

export type IncidentStatus =
  | "reported"
  | "investigating"
  | "action_pending"
  | "closed";

export type ActionStatus =
  | "open"
  | "in_progress"
  | "completed"
  | "verified"
  | "cancelled";

export type ActionPriority = "low" | "medium" | "high";

export interface Profile {
  id: string;
  org_id: string | null;
  full_name: string | null;
  title: string | null;
  role: EhsRole;
}

export interface Incident {
  id: string;
  org_id: string;
  site_id: string | null;
  reference: string | null;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  description: string | null;
  location_detail: string | null;
  occurred_at: string;
  reported_at: string;
  reported_by: string | null;
  people_involved: string | null;
  immediate_action: string | null;
  osha_recordable: boolean;
  created_at: string;
  updated_at: string;
}

export interface Investigation {
  id: string;
  incident_id: string;
  org_id: string;
  investigator_id: string | null;
  method: "5_whys" | "fishbone" | "fault_tree" | "other";
  root_cause: string | null;
  contributing_factors: string | null;
  findings: string | null;
  completed_at: string | null;
}

export interface CorrectiveAction {
  id: string;
  org_id: string;
  incident_id: string | null;
  title: string;
  description: string | null;
  assigned_to: string | null;
  priority: ActionPriority;
  status: ActionStatus;
  due_date: string | null;
  completed_at: string | null;
  verification_note: string | null;
  is_overdue?: boolean; // present when read from v_corrective_actions
}

export interface RegulatoryCitation {
  id: string;
  code: string;
  agency: string;
  title: string;
  summary: string | null;
  source_url: string | null;
  source_verified: boolean;
}
