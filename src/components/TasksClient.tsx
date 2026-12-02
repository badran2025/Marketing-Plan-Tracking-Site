"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Paperclip,
  Search,
  Send,
  ShieldAlert,
  Upload,
  User,
} from "lucide-react";
import {
  ROLE_LABELS_AR,
  STATUS_COLORS,
  STATUS_LABELS_AR,
  formatArabicGregorianDate,
} from "@/lib/constants";
import type { TaskStatus, UserRole } from "@/db/schema";
import type { NavUser } from "./AppShell";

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
  attachmentCount: number;
  isOverdue: boolean;
}

interface TaskHistoryRow {
  id: number;
  fromStatus: string;
  toStatus: string;
  comment: string;
  createdAt: string;
  actorName: string | null;
  actorRole: UserRole | null;
}

interface AttachmentRow {
  id: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploaderName: string | null;
}

interface AssignableUser {
  id: number;
  nameAr: string;
  role: UserRole;
}

const WORKFLOW_STEPS: Array<{ key: TaskStatus; label: string }> = [
  { key: "not_started", label: "لم تبدأ" },
  { key: "in_progress", label: "قيد التنفيذ" },
  { key: "submitted", label: "تم التسليم" },
  { key: "initial_approved", label: "اعتماد أولي (التسويق)" },
  { key: "approved_closed", label: "معتمدة ومغلقة" },
];

export function TasksClient({
  user,
  onlyApprovals = false,
}: {
  user: NavUser;
  onlyApprovals?: boolean;
}) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>(
    onlyApprovals ? "pending_approval" : "all"
  );

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null);
  const [history, setHistory] = useState<TaskHistoryRow[]>([]);
  const [attachments, setAttachments] = useState<AttachmentRow[]>([]);
  const [assignableUsers, setAssignableUsers] = useState<AssignableUser[]>([]);

  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [comment, setComment] = useState("");
  const [ownerUserId, setOwnerUserId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const isManagerOrAdmin = ["system_admin", "admin_manager", "marketing_manager"].includes(
    user.role
  );

  const loadTasks = useCallback(async () => {
    const res = await fetch("/api/tasks");
    const data = await res.json();
    if (res.ok) {
      const list: TaskItem[] = data.tasks || [];
      setTasks(list);
      setSelectedId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    }
  }, []);

  const loadTaskDetail = useCallback(async (taskId: number) => {
    const res = await fetch(`/api/tasks/${taskId}`);
    if (!res.ok) return;
    const data = await res.json();
    setDetailTask(data.task);
    setHistory(data.history || []);
    setAttachments(data.attachments || []);
    setAssignableUsers(data.users || []);
    setEvidenceNotes(data.task.evidenceNotes || "");
    setEvidenceUrl(data.task.evidenceUrl || "");
    setOwnerUserId(data.task.ownerUserId ? String(data.task.ownerUserId) : "");
    setDueDate(data.task.dueDate || "");
    setComment("");
    setError("");
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (selectedId) {
      loadTaskDetail(selectedId);
    }
  }, [selectedId, loadTaskDetail]);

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
        const match =
          t.titleAr.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          (t.ownerName || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [tasks, roleFilter, statusFilter, search]);

  async function saveDetails() {
    if (!detailTask) return;
    setBusy(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/tasks/${detailTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerUserId: ownerUserId ? Number(ownerUserId) : null,
          dueDate: dueDate || undefined,
          evidenceNotes,
          evidenceUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر حفظ التعديلات");
        return;
      }
      setSuccessMsg("تم حفظ البيانات بنجاح");
      await Promise.all([loadTasks(), loadTaskDetail(detailTask.id)]);
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !detailTask) return;
    setUploading(true);
    setError("");
    setSuccessMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/tasks/${detailTask.id}/attachments`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "فشل رفع الملف");
        return;
      }
      setSuccessMsg(`تم رفع الملف "${data.attachment.fileName}" بنجاح`);
      await Promise.all([loadTasks(), loadTaskDetail(detailTask.id)]);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function transition(toStatus: TaskStatus) {
    if (!detailTask) return;
    setBusy(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/tasks/${detailTask.id}/transition`, {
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
      setSuccessMsg(`تم تحديث الحالة إلى: ${STATUS_LABELS_AR[toStatus]}`);
      await Promise.all([loadTasks(), loadTaskDetail(detailTask.id)]);
    } finally {
      setBusy(false);
    }
  }

  const currentStepIndex = detailTask
    ? WORKFLOW_STEPS.findIndex((s) => s.key === detailTask.status)
    : -1;

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {onlyApprovals ? "مركز الاعتماد والمراجعة" : "متابعة المهام وسير العمل الموحد"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            اختر أي مهمة لعرض وتنفيذ دورة العمل كاملة: المسؤول، الموعد، الملف المرفق، والاعتماد في مكان واحد.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالعنوان أو الكود..."
              className="rounded-lg border border-slate-300 pr-9 pl-3 py-1.5 text-sm bg-white w-48"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="all">كل الأدوار ({tasks.length})</option>
            {Object.entries(ROLE_LABELS_AR).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Task List */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden max-h-[78vh] flex flex-col">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 flex justify-between">
            <span>قائمة المهام ({filtered.length})</span>
            <span>اضغط لفتح سير العمل</span>
          </div>
          <div className="divide-y divide-slate-100 overflow-y-auto">
            {filtered.map((t) => {
              const active = t.id === selectedId;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-right p-3.5 transition cursor-pointer block ${
                    active
                      ? "bg-[#e8f4f4] border-r-4 border-[#125b60]"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{t.code}</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                        t.isOverdue ? STATUS_COLORS.overdue : STATUS_COLORS[t.status]
                      }`}
                    >
                      {t.isOverdue ? `${STATUS_LABELS_AR[t.status]} · متأخرة` : STATUS_LABELS_AR[t.status]}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900 mt-1 line-clamp-2">
                    {t.titleAr}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-2">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {t.ownerName || ROLE_LABELS_AR[t.role]}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {t.dueDate}
                    </span>
                    {t.attachmentCount > 0 && (
                      <span className="flex items-center gap-1 text-[#125b60] font-semibold">
                        <Paperclip className="w-3 h-3" />
                        {t.attachmentCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-400">
                لا توجد مهام مطابقة للفلتر
              </div>
            )}
          </div>
        </div>

        {/* Unified Single-Place Task Workflow Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          {!detailTask ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              اختر مهمة من القائمة لعرض تفاصيلها وسير العمل الخاص بها
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">
                    {detailTask.code} · {ROLE_LABELS_AR[detailTask.role]}
                  </span>
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                      STATUS_COLORS[detailTask.status]
                    }`}
                  >
                    {STATUS_LABELS_AR[detailTask.status]}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-2">
                  {detailTask.titleAr}
                </h3>
                {detailTask.descriptionAr && (
                  <p className="text-sm text-slate-600 mt-1">{detailTask.descriptionAr}</p>
                )}
              </div>

              {/* Visual 5-Step Workflow Stepper */}
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                <div className="text-xs font-bold text-slate-600 mb-2.5">
                  مسار سير العمل والاعتماد
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {WORKFLOW_STEPS.map((step, idx) => {
                    const done = currentStepIndex > idx;
                    const current = currentStepIndex === idx;
                    return (
                      <div
                        key={step.key}
                        className={`rounded-lg p-2 text-center border text-[11px] font-medium transition ${
                          current
                            ? "bg-[#125b60] text-white border-[#125b60]"
                            : done
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-white text-slate-400 border-slate-200"
                        }`}
                      >
                        <div className="font-bold">{idx + 1}</div>
                        <div className="mt-0.5 leading-tight">{step.label}</div>
                      </div>
                    );
                  })}
                </div>

                {detailTask.status === "returned_for_correction" && (
                  <div className="mt-3 bg-orange-50 border border-orange-200 text-orange-800 rounded-lg p-2.5 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>مرتجعة للتعديل:</strong> {detailTask.returnComment || "يرجى المراجعة"}
                    </div>
                  </div>
                )}

                {detailTask.status === "blocked" && (
                  <div className="mt-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg p-2.5 text-xs flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>متوقفة بسبب عائق:</strong> {detailTask.blockedReason || "-"}
                    </div>
                  </div>
                )}
              </div>

              {/* Metadata: Responsible Person, Due Date, Follower, Delivery Format */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الشخص المسئول عن المهمة
                  </label>
                  <select
                    disabled={!isManagerOrAdmin}
                    value={ownerUserId}
                    onChange={(e) => setOwnerUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                  >
                    <option value="">
                      غير محدد (دور: {ROLE_LABELS_AR[detailTask.role]})
                    </option>
                    {assignableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nameAr} ({ROLE_LABELS_AR[u.role]})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الموعد النهائي ({detailTask.slaText})
                  </label>
                  <input
                    type="date"
                    disabled={!isManagerOrAdmin}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                  />
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {formatArabicGregorianDate(dueDate)}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-2.5 text-xs text-slate-600">
                  <span className="font-semibold">المتابع:</span>{" "}
                  {ROLE_LABELS_AR[detailTask.followerRole]}
                </div>

                <div className="bg-slate-50 rounded-lg p-2.5 text-xs text-slate-600">
                  <span className="font-semibold">صيغة التسليم:</span>{" "}
                  {detailTask.deliveryFormat}
                </div>
              </div>

              {/* File Attachments & Evidence */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-[#125b60]" />
                    <span>الملفات المرفقة وإثبات الإنجاز</span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 bg-[#125b60] hover:bg-[#0e484d] text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? "جاري الرفع..." : "رفع ملف"}</span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploading}
                      onChange={handleFileUpload}
                    />
                  </label>
                </div>

                {attachments.length > 0 && (
                  <div className="space-y-1.5">
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#125b60] shrink-0" />
                          <span className="font-medium truncate">{att.fileName}</span>
                          <span className="text-slate-400">
                            ({Math.max(1, Math.round(att.sizeBytes / 1024))} KB)
                          </span>
                        </div>
                        <a
                          href={`/api/attachments/${att.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#125b60] font-semibold flex items-center gap-1 hover:underline shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>فتح / تحميل</span>
                        </a>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ملخص الإنجاز / ملاحظات التنفيذ
                  </label>
                  <textarea
                    value={evidenceNotes}
                    onChange={(e) => setEvidenceNotes(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="اكتب ما تم إنجازه أو رابطاً إضافياً..."
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    placeholder="رابط خارجي اختياري (Google Drive / Sheet...)"
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={saveDetails}
                    className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
                  >
                    حفظ البيانات
                  </button>
                </div>
              </div>

              {/* Actions & Approval Bar */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    تعليق الإجراء / سبب الإرجاع أو العائق
                  </label>
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="اكتب تعليقاً (إلزامي عند الإرجاع للتعديل أو تسجيل عائق)..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>

                {error && (
                  <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs p-2.5">
                    {error}
                  </div>
                )}
                {successMsg && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-2.5">
                    {successMsg}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {["not_started", "returned_for_correction", "blocked"].includes(
                    detailTask.status
                  ) && (
                    <button
                      disabled={busy}
                      onClick={() => transition("in_progress")}
                      className="bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>بدء التنفيذ</span>
                    </button>
                  )}

                  {["in_progress", "returned_for_correction"].includes(detailTask.status) && (
                    <button
                      disabled={busy}
                      onClick={() => transition("submitted")}
                      className="bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>تسليم للاعتماد</span>
                    </button>
                  )}

                  {["not_started", "in_progress"].includes(detailTask.status) && (
                    <button
                      disabled={busy}
                      onClick={() => transition("blocked")}
                      className="bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      تسجيل عائق
                    </button>
                  )}

                  {user.canApprove &&
                    ["submitted", "under_review"].includes(detailTask.status) &&
                    (user.approvalLevel === "initial" ||
                      user.approvalLevel === "both" ||
                      user.role === "system_admin") && (
                      <button
                        disabled={busy}
                        onClick={() => transition("initial_approved")}
                        className="bg-teal-600 hover:bg-teal-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد أولي (مدير التسويق)</span>
                      </button>
                    )}

                  {user.canApprove &&
                    ["submitted", "under_review", "initial_approved"].includes(
                      detailTask.status
                    ) &&
                    (user.approvalLevel === "final" ||
                      user.approvalLevel === "both" ||
                      user.role === "system_admin") && (
                      <button
                        disabled={busy}
                        onClick={() => transition("approved_closed")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد نهائي وإغلاق (المدير الإداري)</span>
                      </button>
                    )}

                  {user.canApprove &&
                    ["submitted", "under_review", "initial_approved"].includes(
                      detailTask.status
                    ) && (
                      <button
                        disabled={busy}
                        onClick={() => transition("returned_for_correction")}
                        className="bg-orange-600 hover:bg-orange-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        إرجاع للتعديل
                      </button>
                    )}
                </div>
              </div>

              {/* Task History */}
              <div className="border-t border-slate-100 pt-4">
                <div className="text-xs font-bold text-slate-700 mb-2">
                  سجل الحركات والاعتمادات ({history.length})
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className="text-xs bg-slate-50 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">
                          {h.actorName || "النظام"}
                        </span>{" "}
                        حوّل الحالة من{" "}
                        <span className="text-slate-600">
                          {STATUS_LABELS_AR[h.fromStatus as TaskStatus] || h.fromStatus}
                        </span>{" "}
                        إلى{" "}
                        <span className="font-semibold text-[#125b60]">
                          {STATUS_LABELS_AR[h.toStatus as TaskStatus] || h.toStatus}
                        </span>
                        {h.comment && (
                          <div className="text-slate-600 mt-0.5">تعليق: {h.comment}</div>
                        )}
                      </div>
                      <span className="text-slate-400 text-[11px]" dir="ltr">
                        {new Date(h.createdAt).toLocaleString("en-GB")}
                      </span>
                    </div>
                  ))}
                  {history.length === 0 && (
                    <div className="text-xs text-slate-400">لا توجد حركات مسجلة بعد</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
