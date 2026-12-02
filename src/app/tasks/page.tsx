import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { TasksClient } from "@/components/TasksClient";

export default async function TasksPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={user}>
      <TasksClient user={user} />
    </AppShell>
  );
}
