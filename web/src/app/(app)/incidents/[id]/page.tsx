import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Chip } from "@/components/ui";
import {
  formatDate,
  formatDateTime,
  incidentTypeLabel,
  severityChip,
  statusChip,
  label,
} from "@/lib/format";
import type { CorrectiveAction, Incident, Investigation } from "@/lib/types";
import { addAction, saveInvestigation } from "./actions";
import { ActionStatusControl, IncidentStatusSelect } from "./parts";

function Field({ label: l, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{l}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

export default async function IncidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: incident } = await supabase
    .from("incidents")
    .select("*")
    .eq("id", id)
    .maybeSingle<Incident>();

  if (!incident) notFound();

  const [{ data: investigation }, { data: actions }] = await Promise.all([
    supabase
      .from("incident_investigations")
      .select("*")
      .eq("incident_id", id)
      .maybeSingle<Investigation>(),
    supabase
      .from("v_corrective_actions")
      .select("*")
      .eq("incident_id", id)
      .order("due_date", { ascending: true })
      .returns<CorrectiveAction[]>(),
  ]);

  const acts = actions ?? [];

  // Wrap the returning actions as void form actions (feedback here comes from
  // revalidation rather than inline messages).
  async function saveInv(formData: FormData) {
    "use server";
    await saveInvestigation(id, formData);
  }
  async function addAct(formData: FormData) {
    "use server";
    await addAction(id, formData);
  }

  return (
    <div className="max-w-3xl">
      <Link href="/incidents" className="text-sm text-slate-500 hover:text-slate-800">
        ← Incidents
      </Link>

      {/* Header */}
      <div className="mt-2 mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="font-mono text-xs text-slate-400">
            {incident.reference}
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            {incident.title}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <Chip className={severityChip(incident.severity)}>
              {label(incident.severity)}
            </Chip>
            {incident.osha_recordable && (
              <Chip className="bg-red-50 text-red-700 ring-1 ring-red-200">
                OSHA recordable
              </Chip>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="mb-1 text-xs text-slate-400">Status</div>
          <IncidentStatusSelect incidentId={incident.id} current={incident.status} />
        </div>
      </div>

      {/* Incident detail */}
      <section className="card p-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          <Field label="Type">{incidentTypeLabel(incident.type)}</Field>
          <Field label="Occurred">{formatDateTime(incident.occurred_at)}</Field>
          <Field label="Reported">{formatDateTime(incident.reported_at)}</Field>
          <Field label="Location">{incident.location_detail ?? "—"}</Field>
          <Field label="People involved">{incident.people_involved ?? "—"}</Field>
        </dl>
        {incident.description && (
          <div className="mt-4">
            <Field label="Description">
              <p className="whitespace-pre-wrap">{incident.description}</p>
            </Field>
          </div>
        )}
        {incident.immediate_action && (
          <div className="mt-4">
            <Field label="Immediate action taken">
              <p className="whitespace-pre-wrap">{incident.immediate_action}</p>
            </Field>
          </div>
        )}
      </section>

      {/* Investigation */}
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Root-cause investigation
        </h2>
        <form action={saveInv} className="card space-y-4 p-6">
          <div>
            <label className="field-label" htmlFor="method">
              Method
            </label>
            <select
              id="method"
              name="method"
              className="field-input"
              defaultValue={investigation?.method ?? "5_whys"}
            >
              <option value="5_whys">5 Whys</option>
              <option value="fishbone">Fishbone (Ishikawa)</option>
              <option value="fault_tree">Fault Tree</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="root_cause">
              Root cause
            </label>
            <textarea
              id="root_cause"
              name="root_cause"
              rows={3}
              className="field-input"
              defaultValue={investigation?.root_cause ?? ""}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="contributing_factors">
              Contributing factors
            </label>
            <textarea
              id="contributing_factors"
              name="contributing_factors"
              rows={2}
              className="field-input"
              defaultValue={investigation?.contributing_factors ?? ""}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="findings">
              Findings
            </label>
            <textarea
              id="findings"
              name="findings"
              rows={2}
              className="field-input"
              defaultValue={investigation?.findings ?? ""}
            />
          </div>
          <button type="submit" className="btn-primary">
            Save investigation
          </button>
        </form>
      </section>

      {/* Corrective actions */}
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Corrective actions
        </h2>

        {acts.length > 0 && (
          <div className="card mb-4 divide-y divide-slate-100">
            {acts.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-800">
                    {a.title}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                    <Chip className={statusChip(a.status)}>{label(a.status)}</Chip>
                    <span>Priority: {label(a.priority)}</span>
                    <span>Due: {formatDate(a.due_date)}</span>
                    {a.is_overdue && (
                      <span className="font-medium text-red-600">Overdue</span>
                    )}
                  </div>
                </div>
                <ActionStatusControl
                  actionId={a.id}
                  incidentId={incident.id}
                  current={a.status}
                />
              </div>
            ))}
          </div>
        )}

        <form action={addAct} className="card flex flex-wrap items-end gap-3 p-5">
          <div className="min-w-[16rem] flex-1">
            <label className="field-label" htmlFor="title">
              New corrective action
            </label>
            <input
              id="title"
              name="title"
              required
              className="field-input"
              placeholder="e.g. Install machine guard on press #3"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="priority">
              Priority
            </label>
            <select id="priority" name="priority" className="field-input" defaultValue="medium">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="due_date">
              Due
            </label>
            <input id="due_date" name="due_date" type="date" className="field-input" />
          </div>
          <button type="submit" className="btn-primary">
            Add
          </button>
        </form>
      </section>
    </div>
  );
}
