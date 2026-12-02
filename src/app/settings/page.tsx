import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "system_admin" && user.role !== "admin_manager") {
    redirect("/");
  }

  return (
    <AppShell user={user}>
      <SettingsClient user={user} />
    </AppShell>
  );
}
