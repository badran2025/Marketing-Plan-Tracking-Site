"use client";
import { useCallback, useEffect, useState } from "react";
import type { TaskRow } from "@/lib/tasks";
import { formatArShort, todayRiyadh } from "@/lib/dates";
import { ROLE_LABELS } from "@/lib/constants";
import { api, StatusBadge } from "./ui";
import { TaskDrawer } from "./TaskDrawer";

type Scope = "today" | "week" | "late" | "waiting" | "all";

export function TaskTable({ baseQuery = "", defaultScope = "today", showRole = true, openId }: { baseQuery?: string; defaultScope?: Scope; showRole?: boolean; openId?: number }) {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [scope, setScope] = useState<Scope>(defaultScope);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(openId ?? null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await api<{ tasks: TaskRow[] }>(`/api/tasks?${baseQuery}`);
    setRows(r.tasks ?? []);
    setLoading(false);
  }, [baseQuery]);
  useEffect(() => { load(); }, [load]);

  const today = todayRiyadh();
  const weekEnd = new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0, 10);
  const shown = rows.filter((t) => {
    if (q && !`${t.code} ${t.titleAr} ${t.branchName ?? ""} ${t.ownerName ?? ""}`.includes(q)) return false;
    if (scope === "today") return t.dueDate === today || t.overdue || t.status === "submitted";
    if (scope === "week") return t.dueDate <= weekEnd && t.status !== "approved";
    if (scope === "late") return t.overdue;
    if (scope === "waiting") return t.status === "submitted";
    return true;
  });
  const tabs: [Scope, string, number][] = [
    ["today", "اليوم + المتأخر", rows.filter((t) => t.dueDate === today || t.overdue || t.status === "submitted").length],
    ["week", "خلال 7 أيام", rows.filter((t) => t.dueDate <= weekEnd && t.status !== "approved").length],
    ["late", "متأخرة", rows.filter((t) => t.overdue).length],
    ["waiting", "بانتظار الاعتماد", rows.filter((t) => t.status === "submitted").length],
    ["all", "الكل", rows.length],
  ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {tabs.map(([k, l, n]) => (
          <button key={k} onClick={() => setScope(k)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${scope === k ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}>{l} <span className="opacity-70">({n})</span></button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالعنوان / الفرع / الاسم…" className="mr-auto w-56 rounded-lg border border-slate-300 px-2.5 py-1 text-xs" />
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[820px] text-right text-sm">
          <thead className="bg-slate-50 text-[11px] text-slate-500">
            <tr>
              <th className="p-2">الكود</th><th className="p-2">المهمة</th>{showRole && <th className="p-2">الدور</th>}<th className="p-2">الفرع</th>
              <th className="p-2">الموعد</th><th className="p-2">المسؤول</th><th className="p-2">المعتمد</th><th className="p-2">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} className="p-6 text-center text-slate-500">جاري التحميل…</td></tr>}
            {!loading && shown.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-slate-500">لا توجد مهام في هذا العرض</td></tr>}
            {shown.map((t) => (
              <tr key={t.id} onClick={() => setOpen(t.id)} className="cursor-pointer border-t border-slate-100 hover:bg-teal-50/40">
                <td className="p-2 font-mono text-xs text-slate-500">{t.code}</td>
                <td className="p-2 font-semibold">{t.titleAr}</td>
                {showRole && <td className="p-2 text-xs">{ROLE_LABELS[t.role]}</td>}
                <td className="p-2 text-xs">{t.branchName ?? "—"}</td>
                <td className="p-2 whitespace-nowrap text-xs">{formatArShort(t.dueDate)}</td>
                <td className="p-2 text-xs">{t.ownerName ?? <span className="text-red-600">غير معيّن</span>}</td>
                <td className="p-2 text-xs">{t.approverName ?? <span className="text-red-600">غير معيّن</span>}</td>
                <td className="p-2"><StatusBadge status={t.status} overdue={t.overdue} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <TaskDrawer id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}
