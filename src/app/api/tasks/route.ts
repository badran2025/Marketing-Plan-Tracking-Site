import { NextResponse } from "next/server";
import { asc, eq, and } from "drizzle-orm";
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

  const [rows, allAttachments, allUsers] = await Promise.all([
    db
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
        initialApprovedAt: tasks.initialApprovedAt,
        approvedAt: tasks.approvedAt,
        sortOrder: tasks.sortOrder,
      })
      .from(tasks)
      .leftJoin(users, eq(tasks.ownerUserId, users.id))
      .where(and(...conditions))
      .orderBy(asc(tasks.role), asc(tasks.sortOrder)),
    db
      .select({
        id: taskAttachments.id,
        taskId: taskAttachments.taskId,
        fileName: taskAttachments.fileName,
        sizeBytes: taskAttachments.sizeBytes,
      })
      .from(taskAttachments),
    db
      .select({
        id: users.id,
        nameAr: users.nameAr,
        role: users.role,
      })
      .from(users)
      .orderBy(asc(users.id)),
  ]);

  const attMap = new Map<number, Array<{ id: number; fileName: string; sizeBytes: number }>>();
  for (const a of allAttachments) {
    const list = attMap.get(a.taskId) || [];
    list.push({ id: a.id, fileName: a.fileName, sizeBytes: a.sizeBytes });
    attMap.set(a.taskId, list);
  }

  const today = getTodayRiyadh();
  const enriched = rows.map((t) => ({
    ...t,
    attachments: attMap.get(t.id) || [],
    isOverdue: isTaskOverdue(t.dueDate, t.status, today),
  }));

  return NextResponse.json({ tasks: enriched, users: allUsers, today });
}
