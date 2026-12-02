"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ROLE_GROUPS, ROLE_LABELS } from "@/lib/constants";
import { formatArDate } from "@/lib/dates";
import type { TaskRow } from "@/lib/tasks";
import { api, Card, Kpi, Progress, StatusBadge } from "./ui";

interface D {
  today: string; daysLeft: number; total: number; approved: number; progress: number; dueSoFar: number; dueSoFarApproved: number;
  overdue: number; waitingApproval: number; blocked: number;
  byRole: Record<string, { total: number; approved: number; overdue: number }>;
  mine: TaskRow[]; toApprove: TaskRow[]; lateList: TaskRow[];
}

export function Dashboard({ name }: { name: string }) {
  const [d, setD] = useState<D | null>(null);
  useEffect(() => { api<D>("/api/dashboard").then(setD); }, []);
  if (!d) return <div className="p-6 text-sm text-slate-500">جاري التحميل…</div>;
  const slug = (role: string) => ROLE_GROUPS.find((g) => g.roles.includes(role as never))?.slug;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold">أهلًا {name}</h1>
        <p className="text-xs text-slate-500">{formatArDate(d.today)} · المتبقي على الخطة {d.daysLeft} يوم</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="تقدم الخطة (معتمد من الكل)" value={`${d.progress}%`} tone="green" />
        <Kpi label="مستحق حتى اليوم / معتمد" value={`${d.dueSoFarApproved}/${d.dueSoFar}`} tone="blue" />
        <Kpi label="متأخر" value={d.overdue} tone="red" />
        <Kpi label="بانتظار الاعتماد" value={d.waitingApproval} tone="amber" />
        <Kpi label="متوقف" value={d.blocked} tone="red" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`مطلوب منك اعتماده (${d.toApprove.length})`}>
          <List rows={d.toApprove} empty="لا يوجد شيء بانتظار اعتمادك" />
        </Card>
        <Card title={`مهامك المستحقة والمتأخرة (${d.mine.length})`}>
          <List rows={d.mine} empty="لا توجد مهام مستحقة عليك" />
        </Card>
      </div>
      <Card title="التزام كل فريق">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-right text-sm">
            <thead className="text-[11px] text-slate-500"><tr><th className="p-1.5">الدور</th><th className="p-1.5">المعتمد من الإجمالي</th><th className="p-1.5">المتأخر</th></tr></thead>
            <tbody>
              {Object.entries(d.byRole).map(([role, v]) => (
                <tr key={role} className="border-t border-slate-100">
                  <td className="p-1.5 font-semibold">{slug(role) ? <Link className="text-teal-800 hover:underline" href={`/roles/${slug(role)}`}>{ROLE_LABELS[role as keyof typeof ROLE_LABELS]}</Link> : ROLE_LABELS[role as keyof typeof ROLE_LABELS]}</td>
                  <td className="p-1.5"><Progress value={v.approved} total={v.total} /></td>
                  <td className={`p-1.5 tabular-nums ${v.overdue ? "font-bold text-red-700" : "text-slate-400"}`}>{v.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function List({ rows, empty }: { rows: TaskRow[]; empty: string }) {
  if (!rows.length) return <div className="text-sm text-slate-500">{empty}</div>;
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((t) => (
        <li key={t.id}>
          <Link href={`/tasks?code=${t.code}&from=${t.dueDate}&to=${t.dueDate}`} className="flex items-center justify-between gap-2 py-1.5 text-sm hover:bg-slate-50">
            <span><span className="ml-1 font-mono text-[11px] text-slate-400">{t.code}</span>{t.titleAr}{t.branchName ? ` · ${t.branchName}` : ""}</span>
            <StatusBadge status={t.status} overdue={t.overdue} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
