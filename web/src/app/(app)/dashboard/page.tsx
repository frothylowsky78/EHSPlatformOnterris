import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Chip } from "@/components/ui";
import {
  formatDate,
  incidentTypeLabel,
  severityChip,
  statusChip,
  label,
} from "@/lib/format";
import type { CorrectiveAction, Incident } from "@/lib/types";

function StatTile({
  value,
  title,
  href,
  tone = "default",
}: {
  value: number | string;
  title: string;
  href: string;
  tone?: "default" | "warn" | "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "text-red-600"
      : tone === "warn"
        ? "text-amber-600"
        : "text-slate-900";
  return (
    <Link href={href} className="card p-5 transition hover:shadow-md">
      <div className={`text-3xl font-semibold ${toneClass}`}>{value}</div>
      <div className="mt-1 text-sm text-slate-500">{title}</div>
    </Link>
  );
}

export default async function DashboardPage() {
  const supabase = await createClient();

  // The EHS manager's key numbers. RLS scopes every query to their org.
  const [{ data: incidents }, { data: actions }] = await Promise.all([
    supabase
      .from("incidents")
      .select("*")
      .order("occurred_at", { ascending: false })
      .returns<Incident[]>(),
    supabase
      .from("v_corrective_actions")
      .select("*")
      .returns<CorrectiveAction[]>(),
  ]);

  const inc = incidents ?? [];
  const acts = actions ?? [];

  const openIncidents = inc.filter((i) => i.status !== "closed").length;
  const highSeverity = inc.filter(
    (i) =>
      i.status !== "closed" &&
      (i.severity === "high" || i.severity === "critical")
  ).length;
  const overdueActions = acts.filter((a) => a.is_overdue).length;
  const oshaRecordables = inc.filter((i) => i.osha_recordable).length;
  const recent = inc.slice(0, 6);

  return (
    <div>
      <PageHeader
        title="EHS Dashboard"
        subtitle="Live view of incidents and corrective actions across your organization."
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatTile value={openIncidents} title="Open incidents" href="/incidents" />
        <StatTile
          value={highSeverity}
          title="High / critical open"
          href="/incidents"
          tone={highSeverity > 0 ? "danger" : "default"}
        />
        <StatTile
          value={overdueActions}
          title="Overdue actions"
          href="/actions"
          tone={overdueActions > 0 ? "warn" : "default"}
        />
        <StatTile
          value={oshaRecordables}
          title="OSHA recordables (YTD)"
          href="/incidents"
        />
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Recent incidents
          </h2>
          <Link href="/incidents" className="text-sm text-slate-500 hover:text-slate-800">
            View all →
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            No incidents recorded yet.
          </div>
        ) : (
          <div className="card divide-y divide-slate-100">
            {recent.map((i) => (
              <Link
                key={i.id}
                href={`/incidents/${i.id}`}
                className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">
                      {i.reference}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-800">
                      {i.title}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {incidentTypeLabel(i.type)} · {formatDate(i.occurred_at)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Chip className={severityChip(i.severity)}>
                    {label(i.severity)}
                  </Chip>
                  <Chip className={statusChip(i.status)}>{label(i.status)}</Chip>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
