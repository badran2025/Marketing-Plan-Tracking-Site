import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { createUserSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  if (!["system_admin", "admin_manager", "approver"].includes(user.role)) {
    return NextResponse.json({ error: "غير مصرح بعرض المستخدمين" }, { status: 403 });
  }

  const db = await getDb();
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      nameAr: users.nameAr,
      email: users.email,
      phone: users.phone,
      role: users.role,
      branchId: users.branchId,
      deliveryCode: users.deliveryCode,
      canApprove: users.canApprove,
      approvalLevel: users.approvalLevel,
      isActive: users.isActive,
    })
    .from(users)
    .orderBy(asc(users.id));

  return NextResponse.json({ users: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "system_admin") {
    return NextResponse.json({ error: "مقتصر على مدير النظام" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة", details: parsed.error.flatten() }, { status: 400 });
  }

  const db = await getDb();
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  const [created] = await db
    .insert(users)
    .values({
      username: parsed.data.username.trim(),
      nameAr: parsed.data.nameAr.trim(),
      email: parsed.data.email || "",
      phone: parsed.data.phone || "",
      passwordHash,
      role: parsed.data.role,
      branchId: parsed.data.branchId ?? null,
      deliveryCode: parsed.data.deliveryCode || "",
      canApprove: parsed.data.canApprove,
      approvalLevel: parsed.data.approvalLevel,
    })
    .returning({
      id: users.id,
      username: users.username,
      nameAr: users.nameAr,
      role: users.role,
      canApprove: users.canApprove,
      approvalLevel: users.approvalLevel,
    });

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "user",
    entityId: created.id,
    action: "create",
    newValue: created,
  });

  return NextResponse.json({ user: created }, { status: 201 });
}

const patchUserSchema = z.object({
  id: z.number().int(),
  canApprove: z.boolean().optional(),
  approvalLevel: z.enum(["none", "initial", "final", "both"]).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "system_admin") {
    return NextResponse.json({ error: "مقتصر على مدير النظام" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.select().from(users).where(eq(users.id, parsed.data.id)).limit(1);
  if (!existing[0]) {
    return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });
  }

  const [updated] = await db
    .update(users)
    .set({
      canApprove: parsed.data.canApprove ?? existing[0].canApprove,
      approvalLevel: parsed.data.approvalLevel ?? existing[0].approvalLevel,
      isActive: parsed.data.isActive ?? existing[0].isActive,
      updatedAt: new Date(),
    })
    .where(eq(users.id, parsed.data.id))
    .returning({
      id: users.id,
      username: users.username,
      nameAr: users.nameAr,
      role: users.role,
      canApprove: users.canApprove,
      approvalLevel: users.approvalLevel,
      isActive: users.isActive,
    });

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "user",
    entityId: updated.id,
    action: "update_permissions",
    oldValue: {
      canApprove: existing[0].canApprove,
      approvalLevel: existing[0].approvalLevel,
      isActive: existing[0].isActive,
    },
    newValue: updated,
  });

  return NextResponse.json({ user: updated });
}
