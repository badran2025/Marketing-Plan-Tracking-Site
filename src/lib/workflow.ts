import type { ApprovalLevel, TaskStatus, UserRole } from "@/db/schema";

export interface WorkflowActor {
  id: number;
  role: UserRole;
  canApprove: boolean;
  approvalLevel: ApprovalLevel;
}

export interface TransitionResult {
  allowed: boolean;
  reason?: string;
}

const OWNER_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  not_started: ["in_progress", "blocked"],
  in_progress: ["submitted", "blocked"],
  returned_for_correction: ["in_progress", "submitted", "blocked"],
  blocked: ["in_progress"],
  submitted: [],
  under_review: [],
  initial_approved: [],
  approved_closed: [],
};

export function canTransitionTaskStatus(params: {
  from: TaskStatus;
  to: TaskStatus;
  actor: WorkflowActor;
  taskRole: UserRole;
  comment?: string;
  evidenceNotes?: string;
  evidenceUrl?: string;
}): TransitionResult {
  const { from, to, actor, taskRole, comment, evidenceNotes, evidenceUrl } = params;

  if (from === to) {
    return { allowed: false, reason: "الحالة الجديدة مطابقة للحالة الحالية" };
  }

  // Approval / review transitions: strictly restricted to users with canApprove
  if (to === "under_review" || to === "initial_approved" || to === "approved_closed" || to === "returned_for_correction") {
    if (!actor.canApprove && actor.role !== "system_admin") {
      return { allowed: false, reason: "فقط المعتمد المخول يمكنه مراجعة أو اعتماد أو إرجاع المهمة" };
    }

    if (to === "returned_for_correction") {
      if (!comment || !comment.trim()) {
        return { allowed: false, reason: "يجب كتابة سبب الإرجاع للتعديل" };
      }
      if (!["submitted", "under_review", "initial_approved"].includes(from)) {
        return { allowed: false, reason: "لا يمكن إرجاع مهمة لم تُسلّم بعد" };
      }
      return { allowed: true };
    }

    if (to === "under_review") {
      if (from !== "submitted") {
        return { allowed: false, reason: "يجب أن تكون المهمة في حالة تم التسليم أولاً" };
      }
      return { allowed: true };
    }

    if (to === "initial_approved") {
      if (!["submitted", "under_review"].includes(from)) {
        return { allowed: false, reason: "الاعتماد الأولي يتم للمهام المسلمة أو تحت المراجعة فقط" };
      }
      if (actor.approvalLevel !== "initial" && actor.approvalLevel !== "both" && actor.role !== "system_admin") {
        return { allowed: false, reason: "الاعتماد الأولي مخصص لمدير التسويق أو من يملك صلاحية الاعتماد الأولي" };
      }
      return { allowed: true };
    }

    if (to === "approved_closed") {
      if (!["submitted", "under_review", "initial_approved"].includes(from)) {
        return { allowed: false, reason: "لا يمكن اعتماد وإغلاق مهمة قبل تسليمها" };
      }
      if (actor.approvalLevel !== "final" && actor.approvalLevel !== "both" && actor.role !== "system_admin") {
        return { allowed: false, reason: "الاعتماد النهائي وإغلاق المهمة مخصص للمدير الإداري أو المعتمد النهائي" };
      }
      return { allowed: true };
    }
  }

  // Owner / Admin transitions
  const isOwnerRole = actor.role === taskRole || actor.role === "system_admin" || actor.role === "admin_manager";
  if (!isOwnerRole) {
    return { allowed: false, reason: "لا تملك صلاحية تعديل مهام هذا الدور" };
  }

  const allowedTargets = OWNER_TRANSITIONS[from] || [];
  if (!allowedTargets.includes(to)) {
    return { allowed: false, reason: `لا يمكن الانتقال من ${from} إلى ${to}` };
  }

  if (to === "submitted" && !evidenceNotes?.trim() && !evidenceUrl?.trim()) {
    return { allowed: false, reason: "يجب إرفاق دليل أو ملاحظات الإنجاز عند التسليم" };
  }

  if (to === "blocked" && !comment?.trim()) {
    return { allowed: false, reason: "يجب توضيح سبب التوقف (العائق)" };
  }

  return { allowed: true };
}

export function isTaskOverdue(dueDate: string, status: TaskStatus, todayRiyadh: string): boolean {
  if (status === "approved_closed") return false;
  if (!dueDate) return false;
  return dueDate < todayRiyadh;
}
