"use client";

import { useEffect, useState } from "react";
import { GOOGLE_STATUS_COLORS, GOOGLE_STATUS_LABELS_AR } from "@/lib/constants";
import type { GoogleProfileStatus } from "@/db/schema";
import type { NavUser } from "./AppShell";

interface BranchItem {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  workingStatus: string;
  workingHours: string;
  googleStatus: GoogleProfileStatus;
  whatsappNumber: string;
  sallaTrackingLink: string;
  weeklyTarget: number;
  dailyBudgetSar: number;
  nfcCardsDelivered: boolean;
  nfcCardsPlaced: boolean;
}

export function BranchesClient({ user }: { user: NavUser }) {
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [message, setMessage] = useState("");

  const canEditAny = [
    "system_admin",
    "admin_manager",
    "marketing_manager",
    "operations_manager",
  ].includes(user.role);

  async function load() {
    const res = await fetch("/api/branches");
    const data = await res.json();
    if (res.ok) setBranches(data.branches || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setMessage("");
    const res = await fetch(`/api/branches/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workingHours: editing.workingHours,
        googleStatus: editing.googleStatus,
        whatsappNumber: editing.whatsappNumber,
        sallaTrackingLink: editing.sallaTrackingLink,
        weeklyTarget: Number(editing.weeklyTarget),
        dailyBudgetSar: Number(editing.dailyBudgetSar),
        nfcCardsDelivered: editing.nfcCardsDelivered,
        nfcCardsPlaced: editing.nfcCardsPlaced,
      }),
    });
    if (res.ok) {
      setEditing(null);
      setMessage("تم تحديث بيانات الفرع وتسجيلها في سجل التدقيق");
      await load();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">الفروع العشرة على جوجل</h2>
        {message && (
          <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
            {message}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {branches.map((b) => (
          <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{b.nameAr}</h3>
                <div className="text-xs text-slate-400">{b.nameEn} · {b.slug}</div>
              </div>
              <span
                className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                  GOOGLE_STATUS_COLORS[b.googleStatus]
                }`}
              >
                {GOOGLE_STATUS_LABELS_AR[b.googleStatus]}
              </span>
            </div>

            <div className="text-xs text-slate-600 space-y-1 pt-1">
              <div>التارجت الأسبوعي: {b.weeklyTarget} تقييم مكتوب</div>
              <div>رابط سلة: <span className="font-mono text-[11px] break-all">{b.sallaTrackingLink}</span></div>
              <div>كروت NFC: {b.nfcCardsDelivered ? "تم التسليم" : "لم تُسلم"} · {b.nfcCardsPlaced ? "مثبتة" : "غير مثبتة"}</div>
            </div>

            {canEditAny && (
              <button
                onClick={() => setEditing(b)}
                className="text-xs font-semibold text-[#125b60] hover:underline pt-1 cursor-pointer"
              >
                تعديل بيانات الفرع
              </button>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={saveBranch}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3"
          >
            <h3 className="font-bold text-lg text-slate-900">تعديل فرع: {editing.nameAr}</h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">حالة جوجل</label>
              <select
                value={editing.googleStatus}
                onChange={(e) =>
                  setEditing({ ...editing, googleStatus: e.target.value as GoogleProfileStatus })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {Object.entries(GOOGLE_STATUS_LABELS_AR).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">التارجت الأسبوعي</label>
              <input
                type="number"
                value={editing.weeklyTarget}
                onChange={(e) => setEditing({ ...editing, weeklyTarget: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">رقم الواتساب</label>
              <input
                type="text"
                value={editing.whatsappNumber || ""}
                onChange={(e) => setEditing({ ...editing, whatsappNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">رابط سلة (UTM)</label>
              <input
                type="text"
                value={editing.sallaTrackingLink || ""}
                onChange={(e) => setEditing({ ...editing, sallaTrackingLink: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex gap-4 pt-1 text-xs">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.nfcCardsDelivered}
                  onChange={(e) => setEditing({ ...editing, nfcCardsDelivered: e.target.checked })}
                />
                <span>تم تسليم كروت NFC</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.nfcCardsPlaced}
                  onChange={(e) => setEditing({ ...editing, nfcCardsPlaced: e.target.checked })}
                />
                <span>تم تثبيت الكروت</span>
              </label>
            </div>

            <div className="flex gap-2 pt-3">
              <button
                type="submit"
                className="bg-[#125b60] text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              >
                حفظ التعديلات
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg text-sm cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
