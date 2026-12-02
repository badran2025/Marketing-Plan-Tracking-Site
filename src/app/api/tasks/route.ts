import { NextResponse } from "next/server";
import { asc, eq, and } from "drizzle-orm";
import { getDb } from "@/db";
import { tasks, type UserRole } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getTodayRiyadh } from "@/lib/constants";
import { isTaskOverdue } from "@/lib/workflow";

const GLOBAL_VIEW_ROLES: UserRole[] = [
  "admin_manager",
  "approver",
  "system_admin",
  "marketing_manager",
];

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const roleFilter = searchParams.get("role") as UserRole | null;

  const db = await getDb();
  const canSeeAll = GLOBAL_VIEW_ROLES.includes(user.role) || user.canApprove;

  const conditions = [eq(tasks.isArchived, false)];
  if (!canSeeAll) {
    conditions.push(eq(tasks.role, user.role));
  } else if (roleFilter) {
    conditions.push(eq(tasks.role, roleFilter));
  }

  const rows = await db
    .select()
    .from(tasks)
    .where(and(...conditions))
    .orderBy(asc(tasks.role), asc(tasks.sortOrder));

  const today = getTodayRiyadh();
  const enriched = rows.map((t) => ({
    ...t,
    isOverdue: isTaskOverdue(t.dueDate, t.status, today),
  }));

  return NextResponse.json({ tasks: enriched, today });
}
