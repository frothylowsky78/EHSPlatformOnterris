import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/Nav";
import { Logo } from "@/components/Logo";
import { signOut } from "./actions";
import { label } from "@/lib/format";
import type { Profile } from "@/lib/types";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, title, role, org_id")
    .eq("id", user.id)
    .single<Pick<Profile, "full_name" | "title" | "role" | "org_id">>();

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        {/* Sidebar */}
        <aside className="w-56 shrink-0">
          <div className="mb-8 px-3">
            {/* Approved positive logo on the light sidebar, with clear space. */}
            <Logo variant="positive" width={140} />
            {/* Product name is a separate label, not part of the logo lockup. */}
            <div className="mt-2 border-t border-slate-100 pt-2 text-xs font-medium uppercase tracking-wide text-slate-400">
              EHS Platform
            </div>
          </div>
          <Nav />
          <div className="mt-8 border-t border-slate-200 px-3 pt-4">
            <div className="text-sm font-medium text-slate-700">
              {profile?.full_name ?? user.email}
            </div>
            <div className="text-xs text-slate-400">
              {profile ? label(profile.role) : "No profile"}
            </div>
            <form action={signOut} className="mt-3">
              <button
                type="submit"
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Sign out
              </button>
            </form>
          </div>
        </aside>

        {/* Main content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
