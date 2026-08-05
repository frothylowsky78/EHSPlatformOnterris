// Seed demo data into a Supabase project so the prototype is clickable.
//
//   1. Copy web/.env.example to web/.env.local and fill in the three keys.
//   2. Apply the migration + seed.sql to your project (Supabase SQL editor or
//      `supabase db push` / `supabase db reset`).
//   3. From web/: `npm run seed`
//
// This uses the SERVICE ROLE key (server-side only) to create auth users with
// known passwords and insert demo tenant data. It is safe to re-run: it
// resets the demo organization each time.

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// --- minimal .env.local loader (no extra dependency) -----------------------
const __dirname = dirname(fileURLToPath(import.meta.url));
try {
  const env = readFileSync(join(__dirname, "..", ".env.local"), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* .env.local optional if vars already exported */
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. See web/.env.example."
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ORG_NAME = "Onterris Manufacturing (Demo)";
const PASSWORD = "Demo1234!";
const USERS = [
  { email: "maria@onterris.demo", full_name: "Maria Chen", title: "EHS Manager", role: "ehs_manager" },
  { email: "sam@onterris.demo", full_name: "Sam Ortiz", title: "Line Operator", role: "worker" },
  { email: "dana@onterris.demo", full_name: "Dana Ruiz", title: "Shift Supervisor", role: "supervisor" },
];

async function ensureUser(u) {
  // Try to create; if already present, find the existing id.
  const { data, error } = await admin.auth.admin.createUser({
    email: u.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: u.full_name },
  });
  if (!error) return data.user.id;

  // Already registered — locate it.
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
  const found = list.users.find((x) => x.email === u.email);
  if (!found) throw error;
  return found.id;
}

async function main() {
  console.log("Creating demo users…");
  const ids = {};
  for (const u of USERS) ids[u.email] = await ensureUser(u);

  // Reset the demo org (cascades sites/incidents/actions).
  const { data: existing } = await admin
    .from("organizations")
    .select("id")
    .eq("name", ORG_NAME);
  for (const o of existing ?? []) {
    await admin.from("organizations").delete().eq("id", o.id);
  }

  console.log("Creating organization + sites…");
  const { data: org } = await admin
    .from("organizations")
    .insert({ name: ORG_NAME, industry: "Manufacturing" })
    .select("id")
    .single();

  const { data: sites } = await admin
    .from("sites")
    .insert([
      { org_id: org.id, name: "Plant 1 — Stamping", code: "ONT-P1" },
      { org_id: org.id, name: "Plant 2 — Assembly", code: "ONT-P2" },
    ])
    .select("id");

  console.log("Linking profiles…");
  for (const u of USERS) {
    await admin.from("profiles").upsert({
      id: ids[u.email],
      org_id: org.id,
      full_name: u.full_name,
      title: u.title,
      role: u.role,
    });
  }

  console.log("Creating incidents, investigation, and corrective actions…");
  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 864e5).toISOString();

  const { data: incidents } = await admin
    .from("incidents")
    .insert([
      {
        org_id: org.id,
        site_id: sites[0].id,
        type: "injury",
        severity: "high",
        status: "investigating",
        title: "Hand laceration at press #3",
        description:
          "Operator reached into the point of operation to clear a jam; guard was removed for maintenance and not reinstalled.",
        location_detail: "Plant 1, press area",
        occurred_at: daysAgo(4),
        reported_by: ids["sam@onterris.demo"],
        immediate_action: "First aid administered; press #3 locked out of service.",
        osha_recordable: true,
      },
      {
        org_id: org.id,
        site_id: sites[1].id,
        type: "near_miss",
        severity: "medium",
        status: "action_pending",
        title: "Forklift near-miss at blind corner",
        description: "Pedestrian and forklift nearly collided at the aisle 4 intersection; no barrier or mirror present.",
        location_detail: "Plant 2, aisle 4",
        occurred_at: daysAgo(2),
        reported_by: ids["dana@onterris.demo"],
      },
      {
        org_id: org.id,
        site_id: sites[0].id,
        type: "environmental_spill",
        severity: "low",
        status: "closed",
        title: "Minor hydraulic oil spill",
        description: "~1 gallon hydraulic oil released from a leaking fitting; contained with absorbent.",
        location_detail: "Plant 1, press area",
        occurred_at: daysAgo(20),
        reported_by: ids["sam@onterris.demo"],
      },
    ])
    .select("id, title");

  const press = incidents.find((i) => i.title.includes("press"));
  const forklift = incidents.find((i) => i.title.includes("Forklift"));

  await admin.from("incident_investigations").insert({
    incident_id: press.id,
    org_id: org.id,
    investigator_id: ids["maria@onterris.demo"],
    method: "5_whys",
    root_cause:
      "Machine guard was removed during maintenance and no lockout/verification step required reinstallation before restart.",
    contributing_factors: "Time pressure to resume production; no guard-reinstatement checklist.",
    findings: "Energy-control procedure did not include a guard verification step.",
  });

  await admin.from("corrective_actions").insert([
    {
      org_id: org.id,
      incident_id: press.id,
      title: "Install fixed interlocked guard on press #3",
      assigned_to: ids["dana@onterris.demo"],
      priority: "high",
      status: "in_progress",
      due_date: new Date(now - 2 * 864e5).toISOString().slice(0, 10), // overdue
    },
    {
      org_id: org.id,
      incident_id: press.id,
      title: "Add guard-reinstatement step to LOTO procedure",
      assigned_to: ids["maria@onterris.demo"],
      priority: "medium",
      status: "open",
      due_date: new Date(now + 10 * 864e5).toISOString().slice(0, 10),
    },
    {
      org_id: org.id,
      incident_id: forklift.id,
      title: "Install convex mirror and pedestrian barrier at aisle 4",
      assigned_to: ids["dana@onterris.demo"],
      priority: "high",
      status: "open",
      due_date: new Date(now + 5 * 864e5).toISOString().slice(0, 10),
    },
  ]);

  console.log("\n✅ Demo data seeded.\n");
  console.log("Sign in at /login with any of:");
  for (const u of USERS) console.log(`   ${u.email}  /  ${PASSWORD}   (${u.role})`);
  console.log("");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
