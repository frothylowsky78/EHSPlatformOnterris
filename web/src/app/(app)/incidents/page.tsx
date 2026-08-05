import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Chip, EmptyState } from "@/components/ui";
import {
  formatDate,
  incidentTypeLabel,
  severityChip,
  statusChip,
  label,
} from "@/lib/format";
import type { Incident } from "@/lib/types";

export default async function IncidentsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("incidents")
    .select("*")
    .order("occurred_at", { ascending: false })
    .returns<Incident[]>();
  const incidents = data ?? [];

  return (
    <div>
      <PageHeader
        title="Incidents"
        subtitle="Every reported injury, illness, near-miss, and environmental event."
        action={
          <Link href="/incidents/new" className="btn-primary">
            Report incident
          </Link>
        }
      />

      {incidents.length === 0 ? (
        <EmptyState>
          No incidents yet.{" "}
          <Link href="/incidents/new" className="text-slate-800 underline">
            Report the first one
          </Link>
          .
        </EmptyState>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Reference</th>
                <th className="px-4 py-2 font-medium">Title</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Occurred</th>
                <th className="px-4 py-2 font-medium">Severity</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {incidents.map((i) => (
                <tr key={i.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">
                    <Link href={`/incidents/${i.id}`} className="hover:underline">
                      {i.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/incidents/${i.id}`}
                      className="font-medium text-slate-800 hover:underline"
                    >
                      {i.title}
                    </Link>
                    {i.osha_recordable && (
                      <span className="ml-2 text-xs text-red-600">
                        OSHA recordable
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    {incidentTypeLabel(i.type)}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    {formatDate(i.occurred_at)}
                  </td>
                  <td className="px-4 py-2">
                    <Chip className={severityChip(i.severity)}>
                      {label(i.severity)}
                    </Chip>
                  </td>
                  <td className="px-4 py-2">
                    <Chip className={statusChip(i.status)}>
                      {label(i.status)}
                    </Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
