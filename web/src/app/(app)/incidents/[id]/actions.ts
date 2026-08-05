"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Look up an incident's org (RLS guarantees the caller can only see their own),
// so child inserts satisfy the org_id write check.
async function incidentOrgId(supabase: Awaited<ReturnType<typeof createClient>>, incidentId: string) {
  const { data } = await supabase
    .from("incidents")
    .select("org_id")
    .eq("id", incidentId)
    .single<{ org_id: string }>();
  return data?.org_id ?? null;
}

export async function setIncidentStatus(incidentId: string, status: string) {
  const supabase = await createClient();
  await supabase.from("incidents").update({ status }).eq("id", incidentId);
  revalidatePath(`/incidents/${incidentId}`);
  revalidatePath("/dashboard");
}

export async function saveInvestigation(incidentId: string, formData: FormData) {
  const supabase = await createClient();
  const orgId = await incidentOrgId(supabase, incidentId);
  if (!orgId) return { error: "Incident not found." };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const payload = {
    incident_id: incidentId,
    org_id: orgId,
    investigator_id: user?.id ?? null,
    method: String(formData.get("method") ?? "5_whys"),
    root_cause: String(formData.get("root_cause") ?? "") || null,
    contributing_factors: String(formData.get("contributing_factors") ?? "") || null,
    findings: String(formData.get("findings") ?? "") || null,
  };

  const { error } = await supabase
    .from("incident_investigations")
    .upsert(payload, { onConflict: "incident_id" });
  if (error) return { error: error.message };

  // Advance the incident out of "reported" once investigation begins.
  await supabase
    .from("incidents")
    .update({ status: "investigating" })
    .eq("id", incidentId)
    .eq("status", "reported");

  revalidatePath(`/incidents/${incidentId}`);
  return { ok: true };
}

export async function addAction(incidentId: string, formData: FormData) {
  const supabase = await createClient();
  const orgId = await incidentOrgId(supabase, incidentId);
  if (!orgId) return { error: "Incident not found." };

  const due = String(formData.get("due_date") ?? "");
  const { error } = await supabase.from("corrective_actions").insert({
    org_id: orgId,
    incident_id: incidentId,
    title: String(formData.get("title") ?? "").trim(),
    priority: String(formData.get("priority") ?? "medium"),
    due_date: due || null,
  });
  if (error) return { error: error.message };

  revalidatePath(`/incidents/${incidentId}`);
  revalidatePath("/actions");
  return { ok: true };
}

export async function setActionStatus(
  actionId: string,
  status: string,
  incidentId: string
) {
  const supabase = await createClient();
  const patch: Record<string, unknown> = { status };
  if (status === "completed") patch.completed_at = new Date().toISOString();
  await supabase.from("corrective_actions").update(patch).eq("id", actionId);
  revalidatePath(`/incidents/${incidentId}`);
  revalidatePath("/actions");
  revalidatePath("/dashboard");
}
