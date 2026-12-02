import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { taskInstances, taskTemplates } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({
  defaultOwnerUserId: z.number().int().nullable().optional(),
  defaultApproverUserId: z.number().int().nullable().optional(),
  isActive: z.boolean().optional(),
  /** also move every task of this template that is not yet approved */
  applyToOpen: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (a.user.role !== "system_admin" && a.user.role !== "admin_manager") return fail("لا تملك الصلاحية", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("بيانات غير صحيحة");
  const id = Number((await params).id);
  const { applyToOpen, ...rest } = parsed.data;
  const db = await getDb();
  await db.update(taskTemplates).set({ ...rest, updatedAt: new Date() }).where(eq(taskTemplates.id, id));
  if (applyToOpen) {
    const set: Partial<typeof taskInstances.$inferInsert> = { updatedAt: new Date() };
    if (rest.defaultOwnerUserId !== undefined) set.ownerUserId = rest.defaultOwnerUserId;
    if (rest.defaultApproverUserId !== undefined) set.approverUserId = rest.defaultApproverUserId;
    if (Object.keys(set).length > 1) await db.update(taskInstances).set(set).where(and(eq(taskInstances.templateId, id), ne(taskInstances.status, "approved")));
  }
  await audit({ actorUserId: a.user.id, entityType: "template", entityId: id, action: "update", newValue: parsed.data });
  return NextResponse.json({ ok: true });
}
