import { and, asc, eq, gte, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { branches, taskInstances, taskTemplates, users, type TaskStatus, type UserRole } from "@/db/schema";
import { isSeeAll, type SessionUser } from "./auth";
import { todayRiyadh } from "./dates";
import { canApproveTask, canReassign, canWorkOn, isOverdue } from "./workflow";

export interface TaskRow {
  id: number;
  code: string;
  titleAr: string;
  role: UserRole;
  followerRole: UserRole;
  toRole: UserRole | null;
  recurrence: string;
  isWeeklyReport: boolean;
  slaText: string | null;
  branchId: number | null;
  branchName: string | null;
  dueDate: string;
  status: TaskStatus;
  overdue: boolean;
  ownerUserId: number | null;
  ownerName: string | null;
  approverUserId: number | null;
  approverName: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  linkValues: Record<string, string>;
  formData: Record<string, unknown>;
  branchData: Record<string, Record<string, unknown>>;
  note: string;
  returnComment: string;
  blockedReason: string;
  can: { work: boolean; approve: boolean; reassign: boolean };
}

export interface TaskFilters {
  role?: UserRole;
  status?: string;
  from?: string;
  to?: string;
  branchId?: number;
  code?: string;
  weeklyOnly?: boolean;
  ownerUserId?: number;
  approverUserId?: number;
}

const owner = alias(users, "owner");
const approver = alias(users, "approver");

export function visibilityWhere(user: SessionUser): SQL | undefined {
  if (isSeeAll(user)) return undefined;
  return or(
    and(eq(taskTemplates.role, user.role), user.branchId ? or(eq(taskInstances.branchId, user.branchId), sql`${taskInstances.branchId} is null`) : undefined),
    eq(taskInstances.ownerUserId, user.id),
    eq(taskInstances.approverUserId, user.id),
    eq(taskTemplates.followerRole, user.role)
  );
}

export async function listTasks(user: SessionUser, f: TaskFilters = {}): Promise<TaskRow[]> {
  const db = await getDb();
  const today = todayRiyadh();
  const conds: (SQL | undefined)[] = [visibilityWhere(user)];
  if (f.role) conds.push(eq(taskTemplates.role, f.role));
  if (f.from) conds.push(gte(taskInstances.dueDate, f.from));
  if (f.to) conds.push(lte(taskInstances.dueDate, f.to));
  if (f.branchId) conds.push(eq(taskInstances.branchId, f.branchId));
  if (f.code) conds.push(eq(taskTemplates.code, f.code));
  if (f.weeklyOnly) conds.push(eq(taskTemplates.isWeeklyReport, true));
  if (f.ownerUserId) conds.push(eq(taskInstances.ownerUserId, f.ownerUserId));
  if (f.approverUserId) conds.push(eq(taskInstances.approverUserId, f.approverUserId));
  if (f.status === "overdue") {
    conds.push(sql`${taskInstances.status} <> 'approved' and ${taskInstances.dueDate} < ${today}`);
  } else if (f.status === "open") {
    conds.push(sql`${taskInstances.status} <> 'approved'`);
  } else if (f.status) {
    conds.push(eq(taskInstances.status, f.status as TaskStatus));
  }

  const rows = await db
    .select({
      id: taskInstances.id,
      code: taskTemplates.code,
      titleAr: taskTemplates.titleAr,
      role: taskTemplates.role,
      followerRole: taskTemplates.followerRole,
      toRole: taskTemplates.toRole,
      recurrence: taskTemplates.recurrence,
      isWeeklyReport: taskTemplates.isWeeklyReport,
      slaText: taskTemplates.slaText,
      branchId: taskInstances.branchId,
      branchName: branches.nameAr,
      dueDate: taskInstances.dueDate,
      status: taskInstances.status,
      ownerUserId: taskInstances.ownerUserId,
      ownerName: owner.nameAr,
      approverUserId: taskInstances.approverUserId,
      approverName: approver.nameAr,
      submittedAt: taskInstances.submittedAt,
      approvedAt: taskInstances.approvedAt,
      linkValues: taskInstances.linkValues,
      formData: taskInstances.formData,
      branchData: taskInstances.branchData,
      note: taskInstances.note,
      returnComment: taskInstances.returnComment,
      blockedReason: taskInstances.blockedReason,
      sortOrder: taskTemplates.sortOrder,
    })
    .from(taskInstances)
    .innerJoin(taskTemplates, eq(taskTemplates.id, taskInstances.templateId))
    .leftJoin(branches, eq(branches.id, taskInstances.branchId))
    .leftJoin(owner, eq(owner.id, taskInstances.ownerUserId))
    .leftJoin(approver, eq(approver.id, taskInstances.approverUserId))
    .where(and(...conds))
    .orderBy(asc(taskInstances.dueDate), asc(taskTemplates.sortOrder), asc(branches.id));

  return rows.map(({ sortOrder: _s, ...r }) => ({
    ...r,
    linkValues: r.linkValues ?? {},
    formData: r.formData ?? {},
    branchData: r.branchData ?? {},
    note: r.note ?? "",
    returnComment: r.returnComment ?? "",
    blockedReason: r.blockedReason ?? "",
    can: {
      work: canWorkOn(user, { status: r.status, templateRole: r.role, ownerUserId: r.ownerUserId, approverUserId: r.approverUserId }),
      approve: canApproveTask(user, { status: r.status, templateRole: r.role, ownerUserId: r.ownerUserId, approverUserId: r.approverUserId }),
      reassign: canReassign(user),
    },
    submittedAt: r.submittedAt ? r.submittedAt.toISOString() : null,
    approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null,
    overdue: isOverdue(r.dueDate, r.status, today),
  }));
}

export async function getTaskDetail(id: number) {
  const db = await getDb();
  const [row] = await db
    .select({ inst: taskInstances, tpl: taskTemplates, branchName: branches.nameAr, ownerName: owner.nameAr, approverName: approver.nameAr })
    .from(taskInstances)
    .innerJoin(taskTemplates, eq(taskTemplates.id, taskInstances.templateId))
    .leftJoin(branches, eq(branches.id, taskInstances.branchId))
    .leftJoin(owner, eq(owner.id, taskInstances.ownerUserId))
    .leftJoin(approver, eq(approver.id, taskInstances.approverUserId))
    .where(eq(taskInstances.id, id))
    .limit(1);
  return row ?? null;
}

export async function usersMap(ids: number[]) {
  if (!ids.length) return new Map<number, string>();
  const db = await getDb();
  const rows = await db.select({ id: users.id, n: users.nameAr }).from(users).where(inArray(users.id, ids));
  return new Map(rows.map((r) => [r.id, r.n]));
}

/** Templates to show alongside tasks: every template of the filtered role (even event-only ones) plus any referenced by the rows. */
export async function templatesFor(role: UserRole | undefined, codes: string[]) {
  const db = await getDb();
  const all = await db.select().from(taskTemplates).where(eq(taskTemplates.isActive, true)).orderBy(asc(taskTemplates.sortOrder));
  return all.filter((t) => (role ? t.role === role : false) || codes.includes(t.code));
}

export async function branchesForTemplate(slugs: string[]) {
  const db = await getDb();
  const all = await db.select({ id: branches.id, name: branches.nameAr, slug: branches.slug }).from(branches).where(eq(branches.isArchived, false)).orderBy(asc(branches.id));
  return all.filter((b) => !slugs.length || slugs.includes(b.slug)).map((b) => ({ id: b.id, name: b.name }));
}
