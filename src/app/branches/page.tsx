import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { BranchesClient } from "@/components/BranchesClient";

export default async function BranchesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={user}>
      <BranchesClient user={user} />
    </AppShell>
  );
}
