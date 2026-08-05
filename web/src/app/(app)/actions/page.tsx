import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Chip, EmptyState } from "@/components/ui";
import { formatDate, statusChip, label } from "@/lib/format";
import type { CorrectiveAction, Incident } from "@/lib/types";

// Corrective action joined with its parent incident's reference.
type ActionRow = CorrectiveAction & {
  incidents: Pick<Incident, "reference"> | null;
};

function isOverdue(a: CorrectiveAction): boolean {
  if (!a.due_date) return false;
  if (["completed", "verified", "cancelled"].includes(a.status)) return false;
  return new Date(a.due_date) < new Date(new Date().toDateString());
}

export default async function ActionsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("corrective_actions")
    .select("*, incidents(reference)")
    .order("due_date", { ascending: true })
    .returns<ActionRow[]>();

  const actions = data ?? [];
  // Open/overdue first, then by due date.
  actions.sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)));

  return (
    <div>
      <PageHeader
        title="Corrective Actions"
        subtitle="Every open and closed action across the organization, with due dates and owners."
      />

      {actions.length === 0 ? (
        <EmptyState>No corrective actions yet.</EmptyState>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Action</th>
                <th className="px-4 py-2 font-medium">Incident</th>
                <th className="px-4 py-2 font-medium">Priority</th>
                <th className="px-4 py-2 font-medium">Due</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {actions.map((a) => {
                const overdue = isOverdue(a);
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-medium text-slate-800">
                      {a.title}
                    </td>
                    <td className="px-4 py-2">
                      {a.incident_id ? (
                        <Link
                          href={`/incidents/${a.incident_id}`}
                          className="font-mono text-xs text-slate-500 hover:underline"
                        >
                          {a.incidents?.reference ?? "view"}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2 text-slate-600">
                      {label(a.priority)}
                    </td>
                    <td className="px-4 py-2">
                      <span className={overdue ? "font-medium text-red-600" : "text-slate-600"}>
                        {formatDate(a.due_date)}
                        {overdue && " · overdue"}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <Chip className={statusChip(a.status)}>{label(a.status)}</Chip>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
