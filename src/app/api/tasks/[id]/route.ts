import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { taskAttachments, taskHistory, tasks, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const taskId = Number(id);
  if (!taskId) return NextResponse.json({ error: "معرف غير صالح" }, { status: 400 });

  const db = await getDb();
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) return NextResponse.json({ error: "المهمة غير موجودة" }, { status: 404 });

  const [historyRows, attachmentRows, allUsers] = await Promise.all([
    db
      .select({
        id: taskHistory.id,
        fromStatus: taskHistory.fromStatus,
        toStatus: taskHistory.toStatus,
        comment: taskHistory.comment,
        createdAt: taskHistory.createdAt,
        actorName: users.nameAr,
        actorRole: users.role,
      })
      .from(taskHistory)
      .leftJoin(users, eq(taskHistory.actorUserId, users.id))
      .where(eq(taskHistory.taskId, taskId))
      .orderBy(desc(taskHistory.createdAt)),
    db
      .select({
        id: taskAttachments.id,
        fileName: taskAttachments.fileName,
        mimeType: taskAttachments.mimeType,
        sizeBytes: taskAttachments.sizeBytes,
        createdAt: taskAttachments.createdAt,
        uploaderName: users.nameAr,
      })
      .from(taskAttachments)
      .leftJoin(users, eq(taskAttachments.uploadedBy, users.id))
      .where(eq(taskAttachments.taskId, taskId))
      .orderBy(desc(taskAttachments.createdAt)),
    db
      .select({
        id: users.id,
        nameAr: users.nameAr,
        role: users.role,
      })
      .from(users),
  ]);

  return NextResponse.json({
    task,
    history: historyRows,
    attachments: attachmentRows,
    users: allUsers,
  });
}

const patchTaskSchema = z.object({
  ownerUserId: z.number().int().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().max(2000).optional(),
  evidenceNotes: z.string().max(2000).optional(),
  evidenceUrl: z.string().max(500).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const taskId = Number(id);
  if (!taskId) return NextResponse.json({ error: "معرف غير صالح" }, { status: 400 });

  const body = await req.json();
  const parsed = patchTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const db = await getDb();
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!existing) return NextResponse.json({ error: "المهمة غير موجودة" }, { status: 404 });

  const isManagerOrAdmin = ["system_admin", "admin_manager", "marketing_manager"].includes(user.role);
  const isRoleOwner = user.role === existing.role;
  if (!isManagerOrAdmin && !isRoleOwner) {
    return NextResponse.json({ error: "لا تملك صلاحية تعديل هذه المهمة" }, { status: 403 });
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.ownerUserId !== undefined && isManagerOrAdmin) {
    updateData.ownerUserId = parsed.data.ownerUserId;
  }
  if (parsed.data.dueDate !== undefined && isManagerOrAdmin) {
    updateData.dueDate = parsed.data.dueDate;
  }
  if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;
  if (parsed.data.evidenceNotes !== undefined) updateData.evidenceNotes = parsed.data.evidenceNotes;
  if (parsed.data.evidenceUrl !== undefined) updateData.evidenceUrl = parsed.data.evidenceUrl;

  const [updated] = await db
    .update(tasks)
    .set(updateData)
    .where(eq(tasks.id, taskId))
    .returning();

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "task",
    entityId: taskId,
    action: "update_details",
    oldValue: {
      ownerUserId: existing.ownerUserId,
      dueDate: existing.dueDate,
    },
    newValue: updateData,
  });

  return NextResponse.json({ task: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const canDelete = [
    "system_admin",
    "admin_manager",
    "marketing_manager",
    "operations_manager",
  ].includes(user.role);
  if (!canDelete) {
    return NextResponse.json({ error: "لا تملك صلاحية حذف المهام" }, { status: 403 });
  }

  const { id } = await context.params;
  const taskId = Number(id);
  if (!taskId) return NextResponse.json({ error: "معرف غير صالح" }, { status: 400 });

  const db = await getDb();
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!existing) return NextResponse.json({ error: "المهمة غير موجودة" }, { status: 404 });

  await db
    .update(tasks)
    .set({ isArchived: true, updatedAt: new Date() })
    .where(eq(tasks.id, taskId));

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "task",
    entityId: taskId,
    action: "archive_delete",
    oldValue: { code: existing.code, titleAr: existing.titleAr },
  });

  return NextResponse.json({ ok: true });
}
