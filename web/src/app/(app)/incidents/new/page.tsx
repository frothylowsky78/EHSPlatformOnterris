"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createIncident } from "./actions";
import { PageHeader } from "@/components/ui";

const TYPES = [
  ["injury", "Injury"],
  ["illness", "Illness"],
  ["near_miss", "Near Miss"],
  ["property_damage", "Property Damage"],
  ["environmental_spill", "Environmental Spill"],
  ["fire", "Fire"],
  ["vehicle", "Vehicle"],
  ["security", "Security"],
  ["other", "Other"],
];

const SEVERITIES = [
  ["low", "Low (Green)"],
  ["medium", "Medium (Yellow)"],
  ["high", "High (Orange)"],
  ["critical", "Critical (Red)"],
];

export default function NewIncidentPage() {
  const [state, formAction, pending] = useActionState(createIncident, null);

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Report incident"
        subtitle="Capture what happened. You can add investigation and corrective actions afterward."
      />

      <form action={formAction} className="card space-y-5 p-6">
        <div>
          <label className="field-label" htmlFor="title">
            Title *
          </label>
          <input id="title" name="title" required className="field-input" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="field-label" htmlFor="type">
              Type *
            </label>
            <select id="type" name="type" className="field-input" defaultValue="near_miss">
              {TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="severity">
              Severity *
            </label>
            <select id="severity" name="severity" className="field-input" defaultValue="low">
              {SEVERITIES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="occurred_at">
            When did it occur? *
          </label>
          <input
            id="occurred_at"
            name="occurred_at"
            type="datetime-local"
            required
            className="field-input"
          />
        </div>

        <div>
          <label className="field-label" htmlFor="location_detail">
            Location
          </label>
          <input
            id="location_detail"
            name="location_detail"
            className="field-input"
            placeholder="e.g. Plant 1, press area"
          />
        </div>

        <div>
          <label className="field-label" htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            className="field-input"
            placeholder="What happened, in the reporter's words."
          />
        </div>

        <div>
          <label className="field-label" htmlFor="people_involved">
            People involved
          </label>
          <input id="people_involved" name="people_involved" className="field-input" />
        </div>

        <div>
          <label className="field-label" htmlFor="immediate_action">
            Immediate action taken
          </label>
          <textarea
            id="immediate_action"
            name="immediate_action"
            rows={2}
            className="field-input"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="osha_recordable" className="rounded border-slate-300" />
          Potentially OSHA recordable (29 CFR 1904)
        </label>

        {state?.error && (
          <p className="text-sm text-red-600" role="alert">
            {state.error}
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save incident"}
          </button>
          <Link href="/incidents" className="btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
