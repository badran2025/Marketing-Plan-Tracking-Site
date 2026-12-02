import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { taskAttachments, tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(
  req: Request,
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

  const canUpload =
    user.role === task.role ||
    ["system_admin", "admin_manager", "marketing_manager"].includes(user.role);
  if (!canUpload) {
    return NextResponse.json({ error: "لا تملك صلاحية رفع مرفقات لهذه المهمة" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "لم يتم اختيار ملف" }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "حجم الملف يتجاوز الحد الأقصى (5 ميجابايت)" }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");

  const [created] = await db
    .insert(taskAttachments)
    .values({
      taskId,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      dataBase64: base64,
      uploadedBy: user.id,
    })
    .returning({
      id: taskAttachments.id,
      fileName: taskAttachments.fileName,
      mimeType: taskAttachments.mimeType,
      sizeBytes: taskAttachments.sizeBytes,
      createdAt: taskAttachments.createdAt,
    });

  // Also set evidenceUrl if empty so submission check passes seamlessly
  if (!task.evidenceUrl) {
    await db
      .update(tasks)
      .set({ evidenceUrl: `/api/attachments/${created.id}`, updatedAt: new Date() })
      .where(eq(tasks.id, taskId));
  }

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "task_attachment",
    entityId: created.id,
    action: "upload",
    newValue: { taskId, fileName: created.fileName, sizeBytes: created.sizeBytes },
  });

  return NextResponse.json({ attachment: created }, { status: 201 });
}
