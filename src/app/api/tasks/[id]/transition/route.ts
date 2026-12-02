import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications, taskHistory, tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { taskTransitionSchema } from "@/lib/validation";
import { canTransitionTaskStatus } from "@/lib/workflow";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await context.params;
  const taskId = Number(id);
  if (!taskId) {
    return NextResponse.json({ error: "معرف المهمة غير صالح" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = taskTransitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "بيانات غير صالحة", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDb();
  const existingRows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);

  const task = existingRows[0];
  if (!task || task.isArchived) {
    return NextResponse.json({ error: "المهمة غير موجودة" }, { status: 404 });
  }

  const check = canTransitionTaskStatus({
    from: task.status,
    to: parsed.data.toStatus,
    actor: {
      id: user.id,
      role: user.role,
      canApprove: user.canApprove,
      approvalLevel: user.approvalLevel,
    },
    taskRole: task.role,
    comment: parsed.data.comment,
    evidenceNotes: parsed.data.evidenceNotes ?? task.evidenceNotes ?? "",
    evidenceUrl: parsed.data.evidenceUrl ?? task.evidenceUrl ?? "",
  });

  if (!check.allowed) {
    return NextResponse.json({ error: check.reason }, { status: 403 });
  }

  const now = new Date();
  const updatePayload: Record<string, unknown> = {
    status: parsed.data.toStatus,
    updatedAt: now,
  };

  if (parsed.data.evidenceUrl !== undefined) updatePayload.evidenceUrl = parsed.data.evidenceUrl;
  if (parsed.data.evidenceNotes !== undefined) updatePayload.evidenceNotes = parsed.data.evidenceNotes;
  if (parsed.data.notes !== undefined) updatePayload.notes = parsed.data.notes;

  if (parsed.data.toStatus === "submitted") {
    updatePayload.submittedBy = user.id;
    updatePayload.submittedAt = now;
  } else if (parsed.data.toStatus === "initial_approved") {
    updatePayload.initialApprovedBy = user.id;
    updatePayload.initialApprovedAt = now;
  } else if (parsed.data.toStatus === "approved_closed") {
    updatePayload.approvedBy = user.id;
    updatePayload.approvedAt = now;
  } else if (parsed.data.toStatus === "returned_for_correction") {
    updatePayload.returnComment = parsed.data.comment || "";
  } else if (parsed.data.toStatus === "blocked") {
    updatePayload.blockedReason = parsed.data.comment || "";
  }

  const [updated] = await db
    .update(tasks)
    .set(updatePayload)
    .where(eq(tasks.id, taskId))
    .returning();

  await db.insert(taskHistory).values({
    taskId,
    actorUserId: user.id,
    fromStatus: task.status,
    toStatus: parsed.data.toStatus,
    comment: parsed.data.comment || "",
  });

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "task",
    entityId: taskId,
    action: "status_transition",
    oldValue: { status: task.status },
    newValue: { status: parsed.data.toStatus, comment: parsed.data.comment || "" },
  });

  if (parsed.data.toStatus === "submitted") {
    await db.insert(notifications).values({
      targetRole: "marketing_manager",
      titleAr: `مهمة بانتظار الاعتماد الأولي: ${task.code}`,
      bodyAr: `قام ${user.nameAr} بتسليم المهمة "${task.titleAr}"`,
      link: "/approvals",
    });
  } else if (parsed.data.toStatus === "initial_approved") {
    await db.insert(notifications).values({
      targetRole: "admin_manager",
      titleAr: `مهمة بانتظار الاعتماد النهائي: ${task.code}`,
      bodyAr: `تم الاعتماد الأولي للمهمة "${task.titleAr}" وبانتظار الاعتماد النهائي`,
      link: "/approvals",
    });
  } else if (parsed.data.toStatus === "returned_for_correction") {
    await db.insert(notifications).values({
      targetRole: task.role,
      titleAr: `مهمة مرتجعة للتعديل: ${task.code}`,
      bodyAr: `السبب: ${parsed.data.comment}`,
      link: `/roles/${task.role}`,
    });
  }

  return NextResponse.json({ task: updated });
}
