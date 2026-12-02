import { NextResponse } from "next/server";
import { asc, eq, and } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { ROLES, taskAttachments, tasks, users, type UserRole } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getTodayRiyadh } from "@/lib/constants";
import { recordAuditLog } from "@/lib/audit";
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

const createTaskSchema = z.object({
  role: z.enum(ROLES),
  titleAr: z.string().min(2, "عنوان المهمة مطلوب").max(300),
  descriptionAr: z.string().max(1000).optional(),
  ownerUserId: z.number().int().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ غير صالح"),
  slaText: z.string().max(100).optional(),
  deliveryFormat: z.string().max(200).optional(),
});

const ROLE_PREFIX: Record<UserRole, string> = {
  admin_manager: "AM",
  operations_manager: "OM",
  branch_manager: "BM",
  branch_staff: "BS",
  delivery_staff: "DS",
  customer_service: "CS",
  marketing_manager: "MM",
  social_media: "SM",
  media_buyer: "MB",
  approver: "AP",
  system_admin: "SA",
};

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const canCreate = [
    "system_admin",
    "admin_manager",
    "marketing_manager",
    "operations_manager",
  ].includes(user.role);
  if (!canCreate) {
    return NextResponse.json({ error: "لا تملك صلاحية إضافة مهام" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "بيانات المهمة غير مكتملة أو غير صالحة" },
      { status: 400 }
    );
  }

  const db = await getDb();
  const existingForRole = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.role, parsed.data.role));

  const prefix = ROLE_PREFIX[parsed.data.role] || "TSK";
  const code = `${prefix}-${String(existingForRole.length + 1).padStart(2, "0")}-${Date.now()
    .toString()
    .slice(-3)}`;

  const followerRole: UserRole =
    parsed.data.role === "branch_staff"
      ? "branch_manager"
      : parsed.data.role === "operations_manager"
      ? "admin_manager"
      : "operations_manager";

  const [created] = await db
    .insert(tasks)
    .values({
      code,
      role: parsed.data.role,
      titleAr: parsed.data.titleAr.trim(),
      descriptionAr: parsed.data.descriptionAr?.trim() || "",
      ownerUserId: parsed.data.ownerUserId ?? null,
      followerRole,
      dueDate: parsed.data.dueDate,
      slaText: parsed.data.slaText?.trim() || "مهمة مضافة",
      deliveryFormat: parsed.data.deliveryFormat?.trim() || "تأكيد في النظام + مرفق",
      sortOrder: existingForRole.length + 1,
    })
    .returning();

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "task",
    entityId: created.id,
    action: "create",
    newValue: created,
  });

  return NextResponse.json({ task: created }, { status: 201 });
}
