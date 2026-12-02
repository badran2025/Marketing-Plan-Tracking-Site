import { NextResponse } from "next/server";
import { asc, eq, and, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { taskAttachments, tasks, users, type UserRole } from "@/db/schema";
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
    .select({
      id: tasks.id,
      code: tasks.code,
      role: tasks.role,
      titleAr: tasks.titleAr,
      descriptionAr: tasks.descriptionAr,
      ownerUserId: tasks.ownerUserId,
      ownerName: users.nameAr,
      followerRole: tasks.followerRole,
      dueDate: tasks.dueDate,
      slaText: tasks.slaText,
      deliveryFormat: tasks.deliveryFormat,
      evidenceUrl: tasks.evidenceUrl,
      evidenceNotes: tasks.evidenceNotes,
      notes: tasks.notes,
      status: tasks.status,
      blockedReason: tasks.blockedReason,
      returnComment: tasks.returnComment,
      sortOrder: tasks.sortOrder,
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.ownerUserId, users.id))
    .where(and(...conditions))
    .orderBy(asc(tasks.role), asc(tasks.sortOrder));

  const attCounts = await db
    .select({
      taskId: taskAttachments.taskId,
      count: sql<number>`count(*)::int`,
    })
    .from(taskAttachments)
    .groupBy(taskAttachments.taskId);

  const countMap = new Map(attCounts.map((a) => [a.taskId, a.count]));
  const today = getTodayRiyadh();

  const enriched = rows.map((t) => ({
    ...t,
    attachmentCount: countMap.get(t.id) ?? 0,
    isOverdue: isTaskOverdue(t.dueDate, t.status, today),
  }));

  return NextResponse.json({ tasks: enriched, today });
}
