"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createIncident(_prev: unknown, formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  // Resolve the reporter's org so the insert satisfies the RLS check
  // (org_id must equal the caller's org).
  const { data: profile } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .single<{ org_id: string | null }>();

  if (!profile?.org_id) {
    return { error: "Your profile is not linked to an organization." };
  }

  const occurredAt = String(formData.get("occurred_at") ?? "");
  const { data, error } = await supabase
    .from("incidents")
    .insert({
      org_id: profile.org_id,
      title: String(formData.get("title") ?? "").trim(),
      type: String(formData.get("type") ?? "other"),
      severity: String(formData.get("severity") ?? "low"),
      description: String(formData.get("description") ?? "") || null,
      location_detail: String(formData.get("location_detail") ?? "") || null,
      occurred_at: occurredAt ? new Date(occurredAt).toISOString() : new Date().toISOString(),
      people_involved: String(formData.get("people_involved") ?? "") || null,
      immediate_action: String(formData.get("immediate_action") ?? "") || null,
      osha_recordable: formData.get("osha_recordable") === "on",
      reported_by: user.id,
    })
    .select("id")
    .single<{ id: string }>();

  if (error) return { error: error.message };

  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  redirect(`/incidents/${data.id}`);
}
