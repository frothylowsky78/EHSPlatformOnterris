"use client";

import { useActionState } from "react";
import { askAdvisor } from "./actions";
import { PageHeader } from "@/components/ui";

const EXAMPLES = [
  "lockout tagout during maintenance",
  "forklift operator training",
  "chemical labeling and safety data sheets",
  "oil spill prevention",
];

export default function AdvisorPage() {
  const [result, formAction, pending] = useActionState(askAdvisor, null);

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Compliance Advisor"
        subtitle="Find the regulatory standards relevant to a hazard or activity."
      />

      {/* Safety banner — the product's honesty about what this is. */}
      <div className="mb-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        <strong>How this works:</strong> the advisor returns standards from a
        vetted reference library with links to the official source. It does not
        generate regulatory citations on its own and is not a substitute for
        professional or legal judgment.
      </div>

      <form action={formAction} className="card p-5">
        <label className="field-label" htmlFor="query">
          Describe the hazard or activity
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="query"
            name="query"
            required
            className="field-input"
            placeholder="e.g. servicing a machine with stored energy"
          />
          <button type="submit" className="btn-primary shrink-0" disabled={pending}>
            {pending ? "Searching…" : "Search"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <span key={ex} className="text-xs text-slate-400">
              e.g. {ex}
            </span>
          ))}
        </div>
      </form>

      {result && (
        <div className="mt-6">
          <p className="mb-3 text-sm text-slate-600">{result.note}</p>
          <div className="space-y-3">
            {result.citations.map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs text-white">
                    {c.code}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {c.agency}
                  </span>
                </div>
                <div className="mt-2 font-medium text-slate-800">{c.title}</div>
                {c.summary && (
                  <p className="mt-1 text-sm text-slate-600">{c.summary}</p>
                )}
                {c.source_url && (
                  <a
                    href={c.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-sm text-blue-600 hover:underline"
                  >
                    View official source →
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
