"use client";

import { useTransition } from "react";
import { setActionStatus, setIncidentStatus } from "./actions";
import type { ActionStatus, IncidentStatus } from "@/lib/types";
import { label } from "@/lib/format";

const INCIDENT_STATUSES: IncidentStatus[] = [
  "reported",
  "investigating",
  "action_pending",
  "closed",
];

export function IncidentStatusSelect({
  incidentId,
  current,
}: {
  incidentId: string;
  current: IncidentStatus;
}) {
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={current}
      disabled={pending}
      onChange={(e) =>
        start(() => setIncidentStatus(incidentId, e.target.value))
      }
      className="rounded-md border border-slate-300 px-2 py-1 text-sm"
    >
      {INCIDENT_STATUSES.map((s) => (
        <option key={s} value={s}>
          {label(s)}
        </option>
      ))}
    </select>
  );
}

export function ActionStatusControl({
  actionId,
  incidentId,
  current,
}: {
  actionId: string;
  incidentId: string;
  current: ActionStatus;
}) {
  const [pending, start] = useTransition();
  const next: Record<string, ActionStatus> = {
    open: "in_progress",
    in_progress: "completed",
    completed: "verified",
  };
  const target = next[current];
  const labelMap: Record<string, string> = {
    open: "Start",
    in_progress: "Mark complete",
    completed: "Verify",
  };

  if (!target) {
    return <span className="text-xs text-slate-400">{label(current)}</span>;
  }
  return (
    <button
      disabled={pending}
      onClick={() => start(() => setActionStatus(actionId, target, incidentId))}
      className="text-xs font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
    >
      {pending ? "…" : labelMap[current]}
    </button>
  );
}
