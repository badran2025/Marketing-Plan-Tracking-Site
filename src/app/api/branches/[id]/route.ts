import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { branches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { branchUpdateSchema } from "@/lib/validation";

const ALLOWED_BRANCH_EDITORS = new Set([
  "system_admin",
  "admin_manager",
  "marketing_manager",
  "operations_manager",
]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await context.params;
  const branchId = Number(id);
  if (!branchId) {
    return NextResponse.json({ error: "معرف الفرع غير صالح" }, { status: 400 });
  }

  const canEdit =
    ALLOWED_BRANCH_EDITORS.has(user.role) ||
    (user.role === "branch_manager" && user.branchId === branchId);

  if (!canEdit) {
    return NextResponse.json({ error: "لا تملك صلاحية تعديل بيانات هذا الفرع" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = branchUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة", details: parsed.error.flatten() }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.select().from(branches).where(eq(branches.id, branchId)).limit(1);
  if (!existing[0]) {
    return NextResponse.json({ error: "الفرع غير موجود" }, { status: 404 });
  }

  const [updated] = await db
    .update(branches)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(branches.id, branchId))
    .returning();

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "branch",
    entityId: branchId,
    action: "update",
    oldValue: existing[0],
    newValue: updated,
  });

  return NextResponse.json({ branch: updated });
}
