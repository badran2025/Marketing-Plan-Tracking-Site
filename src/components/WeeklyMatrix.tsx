"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RANKING_SUNDAYS, ROLE_LABELS } from "@/lib/constants";
import { formatArShort } from "@/lib/dates";
import type { TaskRow } from "@/lib/tasks";
import { api, Card } from "./ui";
import { TaskDrawer } from "./TaskDrawer";

function agg(list: TaskRow[]) {
  if (!list.length) return { cls: "bg-slate-50 text-slate-300", text: "—" };
  const n = list.length;
  const ap = list.filter((t) => t.status === "approved").length;
  const text = n === 1 ? "" : `${ap}/${n}`;
  if (ap === n) return { cls: "bg-emerald-100 text-emerald-800", text: text || "معتمد" };
  if (list.some((t) => t.overdue)) return { cls: "bg-red-100 text-red-800", text: text || "متأخر" };
  if (list.some((t) => t.status === "submitted")) return { cls: "bg-amber-100 text-amber-800", text: text || "بانتظار الاعتماد" };
  if (list.some((t) => t.status === "in_progress")) return { cls: "bg-sky-100 text-sky-800", text: text || "قيد التنفيذ" };
  return { cls: "bg-slate-100 text-slate-600", text: text || "لم تبدأ" };
}

export function WeeklyMatrix() {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const router = useRouter();
  const load = () => api<{ tasks: TaskRow[] }>("/api/tasks?weekly=1").then((r) => setRows(r.tasks ?? []));
  useEffect(() => { load(); }, []);
  const codes = [...new Map(rows.map((r) => [r.code, r])).values()];
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">مصفوفة تسليمات الأحد</h1>
      <p className="text-xs text-slate-500">كل صف تسليم أسبوعي، وكل عمود أحد من أحاد الترتيب. التسليم لا يُغلق إلا باعتماد المعتمد.</p>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead className="text-[11px] text-slate-500">
              <tr><th className="p-2">التسليم</th><th className="p-2">المسؤول</th><th className="p-2">يُسلَّم لـ</th>{RANKING_SUNDAYS.map((d) => <th key={d} className="p-2 text-center">{formatArShort(d)}</th>)}</tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.code} className="border-t border-slate-100">
                  <td className="p-2 font-semibold"><span className="ml-1 font-mono text-[11px] text-slate-400">{c.code}</span>{c.titleAr}</td>
                  <td className="p-2 text-xs">{ROLE_LABELS[c.role]}</td>
                  <td className="p-2 text-xs">{c.toRole ? ROLE_LABELS[c.toRole] : "—"}</td>
                  {RANKING_SUNDAYS.map((d) => {
                    const list = rows.filter((r) => r.code === c.code && r.dueDate === d);
                    const a = agg(list);
                    return (
                      <td key={d} className="p-1 text-center">
                        <button onClick={() => (list.length === 1 ? setOpen(list[0].id) : router.push(`/tasks?code=${c.code}`))} className={`w-full rounded-lg px-2 py-1.5 text-xs font-semibold ${a.cls}`}>{a.text}</button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {open && <TaskDrawer id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}
