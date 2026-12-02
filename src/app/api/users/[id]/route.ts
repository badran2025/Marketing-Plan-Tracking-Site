import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { ROLES, users } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({
  nameAr: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(6).max(100).optional(),
  role: z.enum(ROLES).optional(),
  branchId: z.number().int().nullable().optional(),
  deliveryCode: z.string().trim().max(30).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (a.user.role !== "system_admin") return fail("تعديل المستخدمين لمدير النظام فقط", 403);
  const id = Number((await params).id);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("بيانات غير صحيحة");
  const { password, ...rest } = parsed.data;
  if (id === a.user.id && rest.isActive === false) return fail("لا يمكنك إيقاف حسابك");
  const db = await getDb();
  await db.update(users).set({ ...rest, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}), updatedAt: new Date() }).where(eq(users.id, id));
  await audit({ actorUserId: a.user.id, entityType: "user", entityId: id, action: password ? "update+password" : "update", newValue: rest });
  return NextResponse.json({ ok: true });
}
