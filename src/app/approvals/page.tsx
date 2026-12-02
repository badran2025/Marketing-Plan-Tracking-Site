import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { TasksClient } from "@/components/TasksClient";

export default async function ApprovalsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.canApprove && user.role !== "system_admin") {
    redirect("/");
  }

  return (
    <AppShell user={user}>
      <TasksClient user={user} onlyApprovals />
    </AppShell>
  );
}
