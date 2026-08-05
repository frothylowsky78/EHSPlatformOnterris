import type {
  ActionStatus,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
} from "./types";

/** Tailwind classes for a severity chip (the Red/Yellow/Green risk signal). */
export function severityChip(sev: IncidentSeverity): string {
  switch (sev) {
    case "critical":
      return "bg-red-100 text-red-800 ring-1 ring-red-300";
    case "high":
      return "bg-orange-100 text-orange-800 ring-1 ring-orange-300";
    case "medium":
      return "bg-yellow-100 text-yellow-800 ring-1 ring-yellow-300";
    case "low":
    default:
      return "bg-green-100 text-green-800 ring-1 ring-green-300";
  }
}

export function statusChip(status: IncidentStatus | ActionStatus): string {
  switch (status) {
    case "closed":
    case "verified":
    case "completed":
      return "bg-green-100 text-green-800 ring-1 ring-green-300";
    case "investigating":
    case "in_progress":
    case "action_pending":
      return "bg-blue-100 text-blue-800 ring-1 ring-blue-300";
    case "cancelled":
      return "bg-gray-100 text-gray-600 ring-1 ring-gray-300";
    case "reported":
    case "open":
    default:
      return "bg-amber-100 text-amber-800 ring-1 ring-amber-300";
  }
}

const TITLE_CASE = (s: string) =>
  s
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export const label = TITLE_CASE;

export function incidentTypeLabel(t: IncidentType): string {
  return t === "near_miss" ? "Near Miss" : TITLE_CASE(t);
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
