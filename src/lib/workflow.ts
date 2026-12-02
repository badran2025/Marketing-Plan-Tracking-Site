import type { TaskStatus, UserRole, LinkDef, FieldDef } from "@/db/schema";

export interface Actor {
  id: number;
  role: UserRole;
}
export interface InstanceCtx {
  status: TaskStatus;
  templateRole: UserRole;
  ownerUserId: number | null;
  approverUserId: number | null;
}

const isAdmin = (a: Actor) => a.role === "system_admin";

export function canWorkOn(actor: Actor, t: InstanceCtx): boolean {
  return isAdmin(actor) || actor.role === "admin_manager" || actor.id === t.ownerUserId || actor.role === t.templateRole;
}

/** Only the approver named on this task (or the system admin) may approve or return. */
export function canApproveTask(actor: Actor, t: InstanceCtx): boolean {
  return isAdmin(actor) || (t.approverUserId !== null && actor.id === t.approverUserId);
}

export function canReassign(actor: Actor): boolean {
  return isAdmin(actor) || actor.role === "admin_manager";
}

const OWNER_NEXT: Record<TaskStatus, TaskStatus[]> = {
  not_started: ["in_progress", "submitted", "blocked"],
  in_progress: ["submitted", "blocked"],
  returned: ["in_progress", "submitted", "blocked"],
  blocked: ["in_progress"],
  submitted: [],
  approved: [],
};

export function checkTransition(p: {
  to: TaskStatus;
  actor: Actor;
  task: InstanceCtx;
  comment?: string;
  missing?: string[];
}): { ok: true } | { ok: false; reason: string } {
  const { to, actor, task, comment, missing } = p;
  const from = task.status;
  if (from === to) return { ok: false, reason: "الحالة الجديدة مطابقة للحالة الحالية" };

  if (to === "approved" || to === "returned") {
    if (from !== "submitted") return { ok: false, reason: "لا يمكن الاعتماد أو الإرجاع قبل أن تُسلَّم المهمة" };
    if (!canApproveTask(actor, task)) return { ok: false, reason: "فقط المعتمد المحدد لهذه المهمة يمكنه الاعتماد أو الإرجاع" };
    if (to === "returned" && !comment?.trim()) return { ok: false, reason: "يجب كتابة سبب الإرجاع" };
    return { ok: true };
  }

  // reopening a submitted/approved task: approver or system admin only
  if (to === "in_progress" && (from === "submitted" || from === "approved")) {
    if (!canApproveTask(actor, task)) return { ok: false, reason: "إعادة فتح المهمة للمعتمد أو مدير النظام فقط" };
    return { ok: true };
  }

  if (!canWorkOn(actor, task)) return { ok: false, reason: "لا تملك صلاحية التنفيذ على هذه المهمة" };
  if (!OWNER_NEXT[from].includes(to)) return { ok: false, reason: "هذا الانتقال غير مسموح من الحالة الحالية" };
  if (to === "blocked" && !comment?.trim()) return { ok: false, reason: "يجب توضيح سبب التوقف" };
  if (to === "submitted" && missing && missing.length) return { ok: false, reason: `ناقص في التسليم: ${missing.join("، ")}` };
  return { ok: true };
}

export function isUrl(v: string): boolean {
  try {
    const u = new URL(v.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

type Missing = { links: LinkDef[]; fields: FieldDef[]; values: Record<string, unknown>; prefix?: string };

function missingIn({ links, fields, values, prefix = "" }: Missing): string[] {
  const out: string[] = [];
  for (const l of links) {
    const v = String(values[l.key] ?? "").trim();
    if (l.required !== false && !v) out.push(`${prefix}رابط: ${l.label}`);
    else if (v && !isUrl(v)) out.push(`${prefix}رابط غير صحيح: ${l.label}`);
  }
  for (const f of fields) {
    const v = values[f.key];
    const empty = v === undefined || v === null || v === "" || (f.type === "checkbox" && v !== true);
    if (f.required !== false && empty) out.push(`${prefix}${f.label}`);
  }
  return out;
}

/**
 * What is missing from a submission. A task that runs across branches ("perBranch") needs every
 * required link/field filled for every branch; any other task needs them once.
 */
export function missingForSubmit(p: {
  links: LinkDef[];
  fields: FieldDef[];
  linkValues: Record<string, string>;
  formData: Record<string, unknown>;
  perBranch?: boolean;
  branches?: { id: number; name: string }[];
  branchData?: Record<string, Record<string, unknown>>;
}): string[] {
  if (p.perBranch) {
    return (p.branches ?? []).flatMap((b) => missingIn({ links: p.links, fields: p.fields, values: p.branchData?.[String(b.id)] ?? {}, prefix: `${b.name} ← ` }));
  }
  return missingIn({ links: p.links, fields: p.fields, values: { ...p.formData, ...p.linkValues } });
}

export function isOverdue(dueDate: string, status: TaskStatus, today: string): boolean {
  return status !== "approved" && dueDate < today;
}
