import { NextResponse } from "next/server";
import { ROLES, type UserRole } from "@/db/schema";
import { requireUser } from "@/lib/api";
import { listTasks, templatesFor } from "@/lib/tasks";

export async function GET(req: Request) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const sp = new URL(req.url).searchParams;
  const role = sp.get("role");
  const num = (k: string) => (sp.get(k) ? Number(sp.get(k)) : undefined);
  const roleFilter = role && (ROLES as readonly string[]).includes(role) ? (role as UserRole) : undefined;
  const tasks = await listTasks(a.user, {
    role: roleFilter,
    status: sp.get("status") || undefined,
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
    branchId: num("branchId"),
    code: sp.get("code") || undefined,
    weeklyOnly: sp.get("weekly") === "1",
    ownerUserId: num("owner"),
    approverUserId: num("approver"),
  });
  const templates = await templatesFor(roleFilter, [...new Set(tasks.map((t) => t.code))]);
  return NextResponse.json({ tasks, templates, me: { role: a.user.role, branchId: a.user.branchId } });
}
