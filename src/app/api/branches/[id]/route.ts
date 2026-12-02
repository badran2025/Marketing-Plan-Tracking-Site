import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { GOOGLE_PROFILE_STATUSES, branches } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({
  workingStatus: z.string().max(50).optional(),
  workingHours: z.string().max(300).optional(),
  googleStatus: z.enum(GOOGLE_PROFILE_STATUSES).optional(),
  googleCaseStatus: z.string().max(300).optional(),
  googleLastContact: z.string().max(20).optional(),
  whatsappNumber: z.string().max(20).optional(),
  descriptionAr: z.string().max(2000).optional(),
  deliveryRange: z.string().max(400).optional(),
  sallaTrackingLink: z.string().max(600).optional(),
  googleReviewLink: z.string().max(600).optional(),
  weeklyTarget: z.number().int().min(0).max(1000).optional(),
  dailyBudgetSar: z.number().int().min(0).max(1000000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (!["system_admin", "admin_manager", "marketing_manager", "operations_manager"].includes(a.user.role)) return fail("لا تملك صلاحية تعديل بيانات الفروع", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("بيانات غير صحيحة");
  const id = Number((await params).id);
  const db = await getDb();
  const [old] = await db.select().from(branches).where(eq(branches.id, id)).limit(1);
  if (!old) return fail("الفرع غير موجود", 404);
  await db.update(branches).set({ ...parsed.data, updatedAt: new Date() }).where(eq(branches.id, id));
  await audit({ actorUserId: a.user.id, entityType: "branch", entityId: id, action: "update", oldValue: old, newValue: parsed.data });
  return NextResponse.json({ ok: true });
}
