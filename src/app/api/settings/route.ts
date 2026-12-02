import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateSettingSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const db = await getDb();
  const rows = await db.select().from(settings);
  return NextResponse.json({ settings: rows });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  if (user.role !== "system_admin") {
    return NextResponse.json({ error: "تعديل الإعدادات مقتصر على مدير النظام فقط" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateSettingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db
    .select()
    .from(settings)
    .where(eq(settings.key, parsed.data.key))
    .limit(1);

  const [updated] = await db
    .update(settings)
    .set({
      value: parsed.data.value,
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .where(eq(settings.key, parsed.data.key))
    .returning();

  await recordAuditLog({
    actorUserId: user.id,
    entityType: "setting",
    entityId: parsed.data.key,
    action: "update",
    oldValue: existing[0]?.value ?? null,
    newValue: parsed.data.value,
  });

  return NextResponse.json({ setting: updated });
}
