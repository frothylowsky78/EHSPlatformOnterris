import { redirect } from "next/navigation";

// Middleware routes unauthenticated users to /login; authenticated users
// land on the dashboard.
export default function Home() {
  redirect("/dashboard");
}
