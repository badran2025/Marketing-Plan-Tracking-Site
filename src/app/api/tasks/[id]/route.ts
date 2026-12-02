import { NextResponse } from "next/server";
import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { taskHistory, taskInstances, users } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { canReassign, canWorkOn } from "@/lib/workflow";
import { getTaskDetail } from "@/lib/tasks";
import { audit, notify } from "@/lib/audit";
import { isSeeAll } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const id = Number((await params).id);
  const d = await getTaskDetail(id);
  if (!d) return fail("المهمة غير موجودة", 404);
  const u = a.user;
  const visible = isSeeAll(u) || d.tpl.role === u.role || d.tpl.followerRole === u.role || d.inst.ownerUserId === u.id || d.inst.approverUserId === u.id;
  if (!visible) return fail("لا تملك صلاحية عرض هذه المهمة", 403);
  const db = await getDb();
  const history = await db
    .select({ id: taskHistory.id, from: taskHistory.fromStatus, to: taskHistory.toStatus, comment: taskHistory.comment, at: taskHistory.createdAt, by: users.nameAr })
    .from(taskHistory)
    .leftJoin(users, eq(users.id, taskHistory.actorUserId))
    .where(eq(taskHistory.instanceId, id))
    .orderBy(asc(taskHistory.createdAt));
  const ctx = { status: d.inst.status, templateRole: d.tpl.role, ownerUserId: d.inst.ownerUserId, approverUserId: d.inst.approverUserId };
  return NextResponse.json({
    task: { ...d.inst, submittedAt: d.inst.submittedAt?.toISOString() ?? null, approvedAt: d.inst.approvedAt?.toISOString() ?? null },
    template: d.tpl,
    branchName: d.branchName,
    ownerName: d.ownerName,
    approverName: d.approverName,
    history,
    can: { work: canWorkOn(u, ctx), reassign: canReassign(u), approve: u.role === "system_admin" || u.id === d.inst.approverUserId },
  });
}

const patch = z.object({
  linkValues: z.record(z.string(), z.string().max(1000)).optional(),
  formData: z.record(z.string(), z.unknown()).optional(),
  branchData: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  note: z.string().max(3000).optional(),
  ownerUserId: z.number().int().nullable().optional(),
  approverUserId: z.number().int().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const id = Number((await params).id);
  const parsed = patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("بيانات غير صحيحة");
  const d = await getTaskDetail(id);
  if (!d) return fail("المهمة غير موجودة", 404);
  const u = a.user;
  const body = parsed.data;
  const set: Partial<typeof taskInstances.$inferInsert> = { updatedAt: new Date() };

  const touchesAssignment = body.ownerUserId !== undefined || body.approverUserId !== undefined || body.dueDate !== undefined;
  if (touchesAssignment) {
    if (!canReassign(u)) return fail("تغيير المسؤول أو المعتمد أو الموعد متاح للمدير الإداري ومدير النظام فقط", 403);
    if (body.ownerUserId !== undefined) set.ownerUserId = body.ownerUserId;
    if (body.approverUserId !== undefined) set.approverUserId = body.approverUserId;
    if (body.dueDate !== undefined) set.dueDate = body.dueDate;
  }
  const touchesContent = body.linkValues !== undefined || body.formData !== undefined || body.note !== undefined || body.branchData !== undefined;
  if (touchesContent) {
    const ctx = { status: d.inst.status, templateRole: d.tpl.role, ownerUserId: d.inst.ownerUserId, approverUserId: d.inst.approverUserId };
    if (!canWorkOn(u, ctx)) return fail("لا تملك صلاحية التعديل على هذه المهمة", 403);
    if (d.inst.status === "submitted" || d.inst.status === "approved") return fail("المهمة مُسلَّمة، لا يمكن تعديل بياناتها");
    if (body.linkValues) set.linkValues = body.linkValues;
    if (body.formData) set.formData = body.formData;
    if (body.branchData) {
      // a branch manager / staff member may only write their own branch's entry
      const own = (u.role === "branch_manager" || u.role === "branch_staff") && u.branchId ? String(u.branchId) : null;
      const incoming = own ? Object.fromEntries(Object.entries(body.branchData).filter(([k]) => k === own)) : body.branchData;
      set.branchData = { ...(d.inst.branchData ?? {}), ...incoming };
    }
    if (body.note !== undefined) set.note = body.note;
  }
  const db = await getDb();
  await db.update(taskInstances).set(set).where(and(eq(taskInstances.id, id)));
  await audit({ actorUserId: u.id, entityType: "task", entityId: id, action: touchesAssignment ? "reassign" : "save", oldValue: { owner: d.inst.ownerUserId, approver: d.inst.approverUserId, due: d.inst.dueDate }, newValue: body });
  if (body.ownerUserId) await notify(body.ownerUserId, "مهمة جديدة مسندة إليك", `${d.tpl.code} · ${d.tpl.titleAr}`, `/tasks?code=${d.tpl.code}&from=${d.inst.dueDate}&to=${d.inst.dueDate}`);
  if (body.approverUserId) await notify(body.approverUserId, "تم تعيينك معتمدًا لمهمة", `${d.tpl.code} · ${d.tpl.titleAr}`, `/tasks?code=${d.tpl.code}&from=${d.inst.dueDate}&to=${d.inst.dueDate}`);
  return NextResponse.json({ ok: true });
}
