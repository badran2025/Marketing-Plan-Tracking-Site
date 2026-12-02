import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { AppShell } from "@/components/AppShell";

export async function Page({ children }: { children: (u: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) => React.ReactNode }) {
  const { ensureSeeded } = await import("@/db/seed");
  await ensureSeeded();
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return <AppShell user={{ id: u.id, nameAr: u.nameAr, role: u.role }}>{children(u)}</AppShell>;
}
