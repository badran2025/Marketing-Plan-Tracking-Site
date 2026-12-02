import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { TASK_STATUSES, taskHistory, taskInstances } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { checkTransition, missingForSubmit } from "@/lib/workflow";
import { getTaskDetail, branchesForTemplate } from "@/lib/tasks";
import { audit, notify } from "@/lib/audit";

const schema = z.object({ to: z.enum(TASK_STATUSES), comment: z.string().max(1500).optional() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const id = Number((await params).id);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("بيانات غير صحيحة");
  const d = await getTaskDetail(id);
  if (!d) return fail("المهمة غير موجودة", 404);
  const { to, comment } = parsed.data;
  const u = a.user;

  const missing = to === "submitted"
    ? missingForSubmit({ links: d.tpl.links ?? [], fields: d.tpl.fields ?? [], linkValues: d.inst.linkValues ?? {}, formData: d.inst.formData ?? {}, perBranch: d.tpl.perBranch, branches: d.tpl.perBranch ? await branchesForTemplate(d.tpl.branchSlugs ?? []) : [], branchData: d.inst.branchData ?? {} })
    : undefined;
  const chk = checkTransition({
    to, actor: u, comment, missing,
    task: { status: d.inst.status, templateRole: d.tpl.role, ownerUserId: d.inst.ownerUserId, approverUserId: d.inst.approverUserId },
  });
  if (!chk.ok) return fail(chk.reason, 403);

  const db = await getDb();
  const now = new Date();
  const set: Partial<typeof taskInstances.$inferInsert> = { status: to, updatedAt: now };
  if (to === "submitted") Object.assign(set, { submittedBy: u.id, submittedAt: now, returnComment: "", blockedReason: "" });
  if (to === "approved") Object.assign(set, { approvedBy: u.id, approvedAt: now });
  if (to === "returned") set.returnComment = comment!.trim();
  if (to === "blocked") set.blockedReason = comment!.trim();
  if (to === "in_progress") set.blockedReason = "";
  await db.update(taskInstances).set(set).where(eq(taskInstances.id, id));
  await db.insert(taskHistory).values({ instanceId: id, actorUserId: u.id, fromStatus: d.inst.status, toStatus: to, comment: comment?.trim() ?? "" });
  await audit({ actorUserId: u.id, entityType: "task", entityId: id, action: `status:${to}`, oldValue: { status: d.inst.status }, newValue: { status: to, comment } });

  const label = `${d.tpl.code} · ${d.tpl.titleAr}`;
  if (to === "submitted") await notify(d.inst.approverUserId, "مهمة بانتظار اعتمادك", label, `/approvals`);
  if (to === "approved") await notify(d.inst.ownerUserId, "تم اعتماد مهمتك", label, `/tasks?code=${d.tpl.code}&from=${d.inst.dueDate}&to=${d.inst.dueDate}`);
  if (to === "returned") await notify(d.inst.ownerUserId, "مهمتك مرتجعة للتعديل", `${label}\n${comment}`, `/tasks?code=${d.tpl.code}&from=${d.inst.dueDate}&to=${d.inst.dueDate}`);
  return NextResponse.json({ ok: true });
}
