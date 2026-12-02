"use client";
import { useEffect, useState } from "react";
import type { UserRole } from "@/db/schema";
import { ROLE_GOALS, ROLE_LABELS, RECURRENCE_LABELS } from "@/lib/constants";
import type { TaskRow } from "@/lib/tasks";
import { api, Card, Kpi, Progress } from "./ui";
import { TaskTable } from "./TaskTable";

interface Tpl { code: string; titleAr: string; recurrence: string; toRole: UserRole | null; slaText: string | null; total: number; approved: number; overdue: number; submitted: number }

export function RoleTab({ role }: { role: UserRole }) {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [code, setCode] = useState("");
  useEffect(() => { api<{ tasks: TaskRow[] }>(`/api/tasks?role=${role}`).then((r) => setRows(r.tasks ?? [])); }, [role]);
  const g = ROLE_GOALS[role];

  const map = new Map<string, Tpl>();
  for (const t of rows) {
    const x = map.get(t.code) ?? { code: t.code, titleAr: t.titleAr, recurrence: t.recurrence, toRole: t.toRole, slaText: t.slaText, total: 0, approved: 0, overdue: 0, submitted: 0 };
    x.total++;
    if (t.status === "approved") x.approved++;
    if (t.overdue) x.overdue++;
    if (t.status === "submitted") x.submitted++;
    map.set(t.code, x);
  }
  const tpls = [...map.values()];
  const total = rows.length;
  const approved = rows.filter((r) => r.status === "approved").length;

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[#0e2e36] p-4 text-white">
        <h1 className="text-lg font-bold">{ROLE_LABELS[role]}</h1>
        <p className="mt-1 text-sm text-teal-100">{g?.goal}</p>
        <p className="mt-2 text-xs text-teal-200">المتابعة: {g?.supervisor} · المدة: من 2 إلى 31 ديسمبر 2026</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="إجمالي المهام (كل الأيام)" value={total} />
        <Kpi label="معتمدة" value={approved} tone="green" />
        <Kpi label="متأخرة" value={rows.filter((r) => r.overdue).length} tone="red" />
        <Kpi label="بانتظار الاعتماد" value={rows.filter((r) => r.status === "submitted").length} tone="amber" />
      </div>
      <Card title="مهام الدور (اضغط على مهمة لعرض نسخها)">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-right text-sm">
            <thead className="text-[11px] text-slate-500"><tr><th className="p-1.5">الكود</th><th className="p-1.5">المهمة</th><th className="p-1.5">التكرار</th><th className="p-1.5">يتسلم لـ</th><th className="p-1.5">التقدم</th><th className="p-1.5">متأخر</th></tr></thead>
            <tbody>
              {tpls.map((t) => (
                <tr key={t.code} onClick={() => setCode(code === t.code ? "" : t.code)} className={`cursor-pointer border-t border-slate-100 hover:bg-teal-50/40 ${code === t.code ? "bg-teal-50" : ""}`}>
                  <td className="p-1.5 font-mono text-xs text-slate-500">{t.code}</td>
                  <td className="p-1.5 font-semibold">{t.titleAr}</td>
                  <td className="p-1.5 text-xs">{RECURRENCE_LABELS[t.recurrence]}</td>
                  <td className="p-1.5 text-xs">{t.toRole ? ROLE_LABELS[t.toRole] : "—"}</td>
                  <td className="p-1.5"><Progress value={t.approved} total={t.total} /></td>
                  <td className={`p-1.5 tabular-nums ${t.overdue ? "font-bold text-red-700" : "text-slate-400"}`}>{t.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">المهام اللي تتنفذ «عند الحدوث» (زي شكوى أو تقييم سلبي) بتتتبع في نماذج البيانات الخاصة بكل دور (تُضاف مع بناء التاب).</p>
      </Card>
      <Card title={code ? `نسخ المهمة ${code}` : "المهام"}>
        <TaskTable key={code} baseQuery={`role=${role}${code ? `&code=${code}` : ""}`} defaultScope={code ? "all" : "today"} showRole={false} />
      </Card>
    </div>
  );
}
