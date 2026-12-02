"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Download,
  History,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  Upload,
  X,
} from "lucide-react";
import {
  ROLE_LABELS_AR,
  STATUS_COLORS,
  STATUS_LABELS_AR,
} from "@/lib/constants";
import type { TaskStatus, UserRole } from "@/db/schema";
import type { NavUser } from "./AppShell";

export interface TaskAttachmentMeta {
  id: number;
  fileName: string;
  sizeBytes: number;
}

export interface TaskItem {
  id: number;
  code: string;
  role: UserRole;
  titleAr: string;
  descriptionAr: string;
  ownerUserId: number | null;
  ownerName: string | null;
  followerRole: UserRole;
  dueDate: string;
  slaText: string;
  deliveryFormat: string;
  evidenceUrl: string;
  evidenceNotes: string;
  notes: string;
  status: TaskStatus;
  blockedReason: string;
  returnComment: string;
  initialApprovedAt: string | null;
  approvedAt: string | null;
  attachments: TaskAttachmentMeta[];
  isOverdue: boolean;
}

interface AssignableUser {
  id: number;
  nameAr: string;
  role: UserRole;
}

interface TaskHistoryRow {
  id: number;
  fromStatus: string;
  toStatus: string;
  comment: string;
  createdAt: string;
  actorName: string | null;
}

export function TasksClient({
  user,
  onlyApprovals = false,
}: {
  user: NavUser;
  onlyApprovals?: boolean;
}) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [usersList, setUsersList] = useState<AssignableUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>(
    onlyApprovals ? "pending_approval" : "all"
  );

  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);

  // Inline note drafts per task
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  // Slide-over for Return Comment or History only
  const [historyTask, setHistoryTask] = useState<TaskItem | null>(null);
  const [historyRows, setHistoryRows] = useState<TaskHistoryRow[]>([]);
  const [returnTarget, setReturnTarget] = useState<TaskItem | null>(null);
  const [returnComment, setReturnComment] = useState("");

  const isManagerOrAdmin = ["system_admin", "admin_manager", "marketing_manager"].includes(
    user.role
  );

  const loadTasks = useCallback(async () => {
    const res = await fetch("/api/tasks");
    const data = await res.json();
    if (res.ok) {
      setTasks(data.tasks || []);
      setUsersList(data.users || []);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (roleFilter !== "all" && t.role !== roleFilter) return false;
      if (statusFilter === "pending_approval") {
        if (!["submitted", "under_review", "initial_approved"].includes(t.status)) return false;
      } else if (statusFilter === "overdue") {
        if (!t.isOverdue) return false;
      } else if (statusFilter !== "all" && t.status !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !t.titleAr.toLowerCase().includes(q) &&
          !t.code.toLowerCase().includes(q) &&
          !(t.ownerName || "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, roleFilter, statusFilter, search]);

  async function patchTask(taskId: number, payload: Record<string, unknown>) {
    setBusyTaskId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "تعذر التحديث");
        return;
      }
      showToast("ok", "تم الحفظ");
      await loadTasks();
    } finally {
      setBusyTaskId(null);
    }
  }

  async function transitionTask(
    task: TaskItem,
    toStatus: TaskStatus,
    comment?: string
  ) {
    setBusyTaskId(task.id);
    try {
      const draftNote = noteDrafts[task.id] ?? task.evidenceNotes ?? "";
      const res = await fetch(`/api/tasks/${task.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus,
          comment,
          evidenceNotes: draftNote || undefined,
          evidenceUrl: task.evidenceUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "تعذر تغيير الحالة");
        return;
      }
      showToast("ok", `${task.code}: ${STATUS_LABELS_AR[toStatus]}`);
      await loadTasks();
    } finally {
      setBusyTaskId(null);
    }
  }

  async function uploadFile(taskId: number, file: File) {
    setBusyTaskId(taskId);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/tasks/${taskId}/attachments`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "فشل رفع الملف");
        return;
      }
      showToast("ok", `تم رفع ${data.attachment.fileName}`);
      await loadTasks();
    } finally {
      setBusyTaskId(null);
    }
  }

  async function openHistory(task: TaskItem) {
    setHistoryTask(task);
    const res = await fetch(`/api/tasks/${task.id}`);
    if (res.ok) {
      const data = await res.json();
      setHistoryRows(data.history || []);
    }
  }

  const canInitialApprove =
    user.canApprove &&
    (user.approvalLevel === "initial" ||
      user.approvalLevel === "both" ||
      user.role === "system_admin");

  const canFinalApprove =
    user.canApprove &&
    (user.approvalLevel === "final" ||
      user.approvalLevel === "both" ||
      user.role === "system_admin");

  return (
    <div className="space-y-3 w-full">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-base md:text-lg font-bold text-slate-900">
            {onlyApprovals ? "جدول الاعتمادات والمراجعة" : "جدول متابعة المهام وسير العمل"}
          </h2>
          <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full font-semibold">
            {filtered.length} مهمة
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث سريع..."
              className="rounded-lg border border-slate-300 pr-8 pl-3 py-1.5 text-xs bg-slate-50 focus:bg-white w-44"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          >
            <option value="all">كل الأدوار</option>
            {Object.entries(ROLE_LABELS_AR).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          >
            <option value="all">كل الحالات</option>
            <option value="pending_approval">بانتظار الاعتماد</option>
            <option value="overdue">متأخرة</option>
            {Object.entries(STATUS_LABELS_AR)
              .filter(([k]) => k !== "overdue")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </div>
      </div>

      {toast && (
        <div
          className={`fixed bottom-4 left-4 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold border ${
            toast.type === "ok"
              ? "bg-emerald-600 text-white border-emerald-700"
              : "bg-red-600 text-white border-red-700"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Full-Width Notion/Wrike Style Horizontal Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1320px] text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <th className="py-2.5 px-3 border-l border-slate-200 w-20">الكود</th>
                <th className="py-2.5 px-3 border-l border-slate-200 min-w-[240px]">عنوان المهمة</th>
                <th className="py-2.5 px-3 border-l border-slate-200 w-36">الدور</th>
                <th className="py-2.5 px-3 border-l border-slate-200 w-44">الشخص المسئول</th>
                <th className="py-2.5 px-3 border-l border-slate-200 w-40">الموعد النهائي / SLA</th>
                <th className="py-2.5 px-3 border-l border-slate-200 w-36">الحالة</th>
                <th className="py-2.5 px-3 border-l border-slate-200 min-w-[230px]">الملف المرفق وإثبات الإنجاز</th>
                <th className="py-2.5 px-3 border-l border-slate-200 w-40">الاعتماد الأولي (التسويق)</th>
                <th className="py-2.5 px-3 border-l border-slate-200 w-40">الاعتماد النهائي (الإداري)</th>
                <th className="py-2.5 px-3 w-44">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filtered.map((t) => {
                const isBusy = busyTaskId === t.id;
                const initialDone =
                  t.status === "initial_approved" || t.status === "approved_closed";
                const finalDone = t.status === "approved_closed";

                return (
                  <tr
                    key={t.id}
                    className={`hover:bg-slate-50/90 transition align-top ${
                      isBusy ? "opacity-60 pointer-events-none" : ""
                    }`}
                  >
                    {/* Code */}
                    <td className="py-2.5 px-3 border-l border-slate-100 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {t.code}
                    </td>

                    {/* Title & Return/Blocked note */}
                    <td className="py-2.5 px-3 border-l border-slate-100">
                      <div className="font-semibold text-slate-900 leading-snug">
                        {t.titleAr}
                      </div>
                      {t.descriptionAr && (
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {t.descriptionAr}
                        </div>
                      )}
                      {t.status === "returned_for_correction" && t.returnComment && (
                        <div className="mt-1 text-[11px] text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                          سبب الإرجاع: {t.returnComment}
                        </div>
                      )}
                      {t.status === "blocked" && t.blockedReason && (
                        <div className="mt-1 text-[11px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          عائق: {t.blockedReason}
                        </div>
                      )}
                    </td>

                    {/* Role */}
                    <td className="py-2.5 px-3 border-l border-slate-100 whitespace-nowrap">
                      <span className="inline-block bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
                        {ROLE_LABELS_AR[t.role]}
                      </span>
                    </td>

                    {/* Responsible Person (Inline Select) */}
                    <td className="py-2.5 px-3 border-l border-slate-100">
                      <select
                        disabled={!isManagerOrAdmin}
                        value={t.ownerUserId ? String(t.ownerUserId) : ""}
                        onChange={(e) =>
                          patchTask(t.id, {
                            ownerUserId: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] bg-white hover:border-slate-300 disabled:bg-slate-50"
                      >
                        <option value="">{ROLE_LABELS_AR[t.role]}</option>
                        {usersList.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nameAr}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Due Date & SLA (Inline Date) */}
                    <td className="py-2.5 px-3 border-l border-slate-100">
                      <input
                        type="date"
                        disabled={!isManagerOrAdmin}
                        value={t.dueDate}
                        onChange={(e) => patchTask(t.id, { dueDate: e.target.value })}
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-[11px] bg-white disabled:bg-slate-50"
                      />
                      <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                        {t.slaText}
                      </div>
                    </td>

                    {/* Status Pill */}
                    <td className="py-2.5 px-3 border-l border-slate-100 whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                          t.isOverdue ? STATUS_COLORS.overdue : STATUS_COLORS[t.status]
                        }`}
                      >
                        {t.isOverdue
                          ? `${STATUS_LABELS_AR[t.status]} (متأخرة)`
                          : STATUS_LABELS_AR[t.status]}
                      </span>
                    </td>

                    {/* Attachments + Inline Evidence Notes */}
                    <td className="py-2.5 px-3 border-l border-slate-100 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>رفع ملف</span>
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) uploadFile(t.id, f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {t.attachments.map((att) => (
                          <a
                            key={att.id}
                            href={`/api/attachments/${att.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 bg-teal-50 text-[#125b60] border border-teal-200 px-2 py-0.5 rounded text-[11px] hover:underline max-w-[140px] truncate"
                            title={att.fileName}
                          >
                            <Paperclip className="w-3 h-3 shrink-0" />
                            <span className="truncate">{att.fileName}</span>
                            <Download className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={noteDrafts[t.id] ?? t.evidenceNotes ?? ""}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        onBlur={() => {
                          const val = noteDrafts[t.id];
                          if (val !== undefined && val !== (t.evidenceNotes ?? "")) {
                            patchTask(t.id, { evidenceNotes: val });
                          }
                        }}
                        placeholder="أضف ملاحظة إنجاز..."
                        className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] bg-slate-50 focus:bg-white"
                      />
                    </td>

                    {/* Initial Approval (Marketing Manager) */}
                    <td className="py-2.5 px-3 border-l border-slate-100 whitespace-nowrap">
                      {initialDone ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-1 rounded-md">
                          <Check className="w-3 h-3" />
                          تم الأولي
                        </span>
                      ) : canInitialApprove &&
                        ["submitted", "under_review"].includes(t.status) ? (
                        <button
                          onClick={() => transitionTask(t, "initial_approved")}
                          className="bg-teal-600 hover:bg-teal-700 text-white px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          اعتماد أولي
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">بانتظار التسليم/التسويق</span>
                      )}
                    </td>

                    {/* Final Approval (Administrative Manager) */}
                    <td className="py-2.5 px-3 border-l border-slate-100 whitespace-nowrap">
                      {finalDone ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md">
                          <Check className="w-3 h-3" />
                          معتمد ومغلق
                        </span>
                      ) : canFinalApprove &&
                        ["submitted", "under_review", "initial_approved"].includes(t.status) ? (
                        <button
                          onClick={() => transitionTask(t, "approved_closed")}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          اعتماد نهائي
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">بانتظار الإداري</span>
                      )}
                    </td>

                    {/* Quick Actions */}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1">
                        {["not_started", "returned_for_correction", "blocked"].includes(
                          t.status
                        ) && (
                          <button
                            onClick={() => transitionTask(t, "in_progress")}
                            className="bg-sky-600 hover:bg-sky-700 text-white px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Clock className="w-3 h-3" />
                            بدء
                          </button>
                        )}

                        {["in_progress", "returned_for_correction"].includes(t.status) && (
                          <button
                            onClick={() => transitionTask(t, "submitted")}
                            className="bg-amber-600 hover:bg-amber-700 text-white px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            تسليم
                          </button>
                        )}

                        {user.canApprove &&
                          ["submitted", "under_review", "initial_approved"].includes(
                            t.status
                          ) && (
                            <button
                              onClick={() => {
                                setReturnTarget(t);
                                setReturnComment("");
                              }}
                              className="bg-orange-100 hover:bg-orange-200 text-orange-800 px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              إرجاع
                            </button>
                          )}

                        <button
                          onClick={() => openHistory(t)}
                          title="سجل الحركات"
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 p-1.5 rounded cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-10 text-center text-slate-400">
                    لا توجد مهام مطابقة للبحث
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Return for Correction Modal */}
      {returnTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                إرجاع المهمة للتعديل ({returnTarget.code})
              </h3>
              <button onClick={() => setReturnTarget(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              value={returnComment}
              onChange={(e) => setReturnComment(e.target.value)}
              rows={3}
              placeholder="اكتب سبب الإرجاع المطلوب تعديله (إلزامي)..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReturnTarget(null)}
                className="px-3 py-1.5 text-xs bg-slate-100 rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                onClick={async () => {
                  const target = returnTarget;
                  setReturnTarget(null);
                  await transitionTask(target, "returned_for_correction", returnComment);
                }}
                className="px-3 py-1.5 text-xs bg-orange-600 text-white font-semibold rounded-lg cursor-pointer"
              >
                تأكيد الإرجاع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Drawer */}
      {historyTask && (
        <div className="fixed inset-0 bg-black/40 z-50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-5 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-mono text-slate-400">{historyTask.code}</div>
                <h3 className="font-bold text-sm text-slate-900">{historyTask.titleAr}</h3>
              </div>
              <button onClick={() => setHistoryTask(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {historyRows.map((h) => (
                <div key={h.id} className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                  <div className="font-semibold text-slate-800">{h.actorName || "النظام"}</div>
                  <div className="text-slate-600 mt-0.5">
                    {STATUS_LABELS_AR[h.fromStatus as TaskStatus] || h.fromStatus} ←{" "}
                    <span className="font-semibold text-[#125b60]">
                      {STATUS_LABELS_AR[h.toStatus as TaskStatus] || h.toStatus}
                    </span>
                  </div>
                  {h.comment && <div className="text-slate-700 mt-1">تعليق: {h.comment}</div>}
                  <div className="text-[10px] text-slate-400 mt-1" dir="ltr">
                    {new Date(h.createdAt).toLocaleString("en-GB")}
                  </div>
                </div>
              ))}
              {historyRows.length === 0 && (
                <div className="text-xs text-slate-400 text-center py-6">
                  لا توجد حركات مسجلة لهذه المهمة بعد
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
