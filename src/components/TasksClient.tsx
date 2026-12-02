"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ROLE_LABELS_AR,
  STATUS_COLORS,
  STATUS_LABELS_AR,
} from "@/lib/constants";
import type { TaskStatus, UserRole } from "@/db/schema";
import type { NavUser } from "./AppShell";

export interface TaskItem {
  id: number;
  code: string;
  role: UserRole;
  titleAr: string;
  descriptionAr: string;
  followerRole: UserRole;
  dueDate: string;
  slaText: string;
  deliveryFormat: string;
  evidenceUrl: string;
  evidenceNotes: string;
  status: TaskStatus;
  blockedReason: string;
  returnComment: string;
  isOverdue: boolean;
}

export function TasksClient({
  user,
  onlyApprovals = false,
}: {
  user: NavUser;
  onlyApprovals?: boolean;
}) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [selected, setSelected] = useState<TaskItem | null>(null);
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTasks = useCallback(async () => {
    const res = await fetch("/api/tasks");
    const data = await res.json();
    if (res.ok) {
      setTasks(data.tasks || []);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const filtered = tasks.filter((t) => {
    if (onlyApprovals) {
      if (!["submitted", "under_review", "initial_approved"].includes(t.status)) {
        return false;
      }
    }
    if (roleFilter !== "all" && t.role !== roleFilter) return false;
    return true;
  });

  async function transition(taskId: number, toStatus: TaskStatus) {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus,
          comment: comment.trim() || undefined,
          evidenceNotes: evidenceNotes.trim() || undefined,
          evidenceUrl: evidenceUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر تحديث الحالة");
        return;
      }
      setSelected(null);
      setComment("");
      setEvidenceNotes("");
      setEvidenceUrl("");
      await loadTasks();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900">
          {onlyApprovals ? "مركز الاعتماد والمراجعة" : "سجل المهام والتنفيذ"}
        </h2>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="all">كل الأدوار ({tasks.length})</option>
          {Object.entries(ROLE_LABELS_AR).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-3 font-semibold">الكود</th>
                <th className="p-3 font-semibold">الدور</th>
                <th className="p-3 font-semibold">المهمة</th>
                <th className="p-3 font-semibold">الموعد / SLA</th>
                <th className="p-3 font-semibold">الحالة</th>
                <th className="p-3 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="p-3 font-mono text-xs text-slate-500">{t.code}</td>
                  <td className="p-3 text-xs font-medium text-slate-700">
                    {ROLE_LABELS_AR[t.role]}
                  </td>
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{t.titleAr}</div>
                    {t.returnComment && t.status === "returned_for_correction" && (
                      <div className="text-xs text-orange-700 mt-0.5">
                        سبب الإرجاع: {t.returnComment}
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-xs text-slate-600">
                    <div>{t.slaText}</div>
                    <div className="text-slate-400">{t.dueDate}</div>
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full border ${
                        t.isOverdue ? STATUS_COLORS.overdue : STATUS_COLORS[t.status]
                      }`}
                    >
                      {t.isOverdue ? `${STATUS_LABELS_AR[t.status]} (متأخرة)` : STATUS_LABELS_AR[t.status]}
                    </span>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => {
                        setSelected(t);
                        setEvidenceNotes(t.evidenceNotes || "");
                        setEvidenceUrl(t.evidenceUrl || "");
                        setComment("");
                        setError("");
                      }}
                      className="text-xs font-semibold text-[#125b60] hover:underline cursor-pointer"
                    >
                      فتح / تحديث
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    لا توجد مهام مطابقة حالياً
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-slate-400 font-mono">{selected.code}</div>
                <h3 className="text-lg font-bold text-slate-900">{selected.titleAr}</h3>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            <p className="text-sm text-slate-600">{selected.descriptionAr}</p>
            <div className="text-xs bg-slate-50 rounded-lg p-3 space-y-1 text-slate-600">
              <div>صيغة التسليم المطلوبة: {selected.deliveryFormat}</div>
              <div>المتابع: {ROLE_LABELS_AR[selected.followerRole]}</div>
              <div>الموعد: {selected.dueDate} ({selected.slaText})</div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  إثبات الإنجاز / الملاحظات
                </label>
                <textarea
                  value={evidenceNotes}
                  onChange={(e) => setEvidenceNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="اكتب ملخص الإنجاز أو النتيجة..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  رابط المرفق / الدليل (اختياري)
                </label>
                <input
                  type="text"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  تعليق (إلزامي عند الإرجاع للتعديل أو التوقف)
                </label>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="سبب الإرجاع أو العائق..."
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs p-2.5">
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              {["not_started", "returned_for_correction", "blocked"].includes(selected.status) && (
                <button
                  disabled={busy}
                  onClick={() => transition(selected.id, "in_progress")}
                  className="bg-sky-600 text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-sky-700 cursor-pointer"
                >
                  بدء التنفيذ
                </button>
              )}

              {["in_progress", "returned_for_correction"].includes(selected.status) && (
                <button
                  disabled={busy}
                  onClick={() => transition(selected.id, "submitted")}
                  className="bg-amber-600 text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                >
                  تسليم للاعتماد
                </button>
              )}

              {["not_started", "in_progress"].includes(selected.status) && (
                <button
                  disabled={busy}
                  onClick={() => transition(selected.id, "blocked")}
                  className="bg-rose-600 text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  تسجيل عائق
                </button>
              )}

              {user.canApprove &&
                ["submitted", "under_review"].includes(selected.status) &&
                (user.approvalLevel === "initial" ||
                  user.approvalLevel === "both" ||
                  user.role === "system_admin") && (
                  <button
                    disabled={busy}
                    onClick={() => transition(selected.id, "initial_approved")}
                    className="bg-teal-600 text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-teal-700 cursor-pointer"
                  >
                    اعتماد أولي (التسويق)
                  </button>
                )}

              {user.canApprove &&
                ["submitted", "under_review", "initial_approved"].includes(selected.status) &&
                (user.approvalLevel === "final" ||
                  user.approvalLevel === "both" ||
                  user.role === "system_admin") && (
                  <button
                    disabled={busy}
                    onClick={() => transition(selected.id, "approved_closed")}
                    className="bg-emerald-600 text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                  >
                    اعتماد نهائي وإغلاق
                  </button>
                )}

              {user.canApprove &&
                ["submitted", "under_review", "initial_approved"].includes(selected.status) && (
                  <button
                    disabled={busy}
                    onClick={() => transition(selected.id, "returned_for_correction")}
                    className="bg-orange-600 text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-orange-700 cursor-pointer"
                  >
                    إرجاع للتعديل
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
