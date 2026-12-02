"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  GOOGLE_STATUS_COLORS,
  GOOGLE_STATUS_LABELS_AR,
  ROLE_LABELS_AR,
  formatArabicGregorianDate,
} from "@/lib/constants";
import type { NavUser } from "./AppShell";
import type { GoogleProfileStatus } from "@/db/schema";

interface DashboardData {
  today: string;
  daysLeft: number;
  progressPercent: number;
  counts: {
    totalTasks: number;
    approvedTasks: number;
    waitingInitialApproval: number;
    waitingFinalApproval: number;
    blockedTasks: number;
    overdueTasks: number;
    totalDeliverables: number;
  };
  branches: Array<{
    id: number;
    nameAr: string;
    slug: string;
    googleStatus: GoogleProfileStatus;
    weeklyTarget: number;
    nfcCardsDelivered: boolean;
  }>;
}

export function DashboardClient({ user }: { user: NavUser }) {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        جاري تحميل لوحة المتابعة...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#0e2e36] text-white rounded-2xl p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="text-xs text-teal-200 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatArabicGregorianDate(data.today)}</span>
          </div>
          <h2 className="text-xl md:text-2xl font-bold mt-1">
            مرحباً، {user.nameAr}
          </h2>
          <p className="text-xs md:text-sm text-slate-300 mt-1">
            الدور الحالي: {ROLE_LABELS_AR[user.role]} · المتبقي من الخطة: {data.daysLeft} يوم
          </p>
        </div>
        <div className="bg-white/10 rounded-xl px-5 py-3 text-center">
          <div className="text-xs text-teal-200">نسبة الإنجاز المعتمدة</div>
          <div className="text-3xl font-bold mt-0.5">{data.progressPercent}%</div>
          <div className="text-xs text-slate-300">
            {data.counts.approvedTasks} من {data.counts.totalTasks} مهمة
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>بانتظار الاعتماد الأولي</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {data.counts.waitingInitialApproval}
          </div>
          <div className="text-xs text-slate-400 mt-1">مدير التسويق</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>بانتظار الاعتماد النهائي</span>
            <CheckCircle2 className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {data.counts.waitingFinalApproval}
          </div>
          <div className="text-xs text-slate-400 mt-1">المدير الإداري</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مهام متأخرة</span>
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-2xl font-bold text-red-600 mt-2">
            {data.counts.overdueTasks}
          </div>
          <div className="text-xs text-slate-400 mt-1">تجاوزت الموعد</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مهام متوقفة (عوائق)</span>
            <ShieldAlert className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-2">
            {data.counts.blockedTasks}
          </div>
          <div className="text-xs text-slate-400 mt-1">تحتاج تدخل</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#125b60]" />
            <h3 className="font-bold text-slate-900">حالة الفروع العشرة على جوجل</h3>
          </div>
          <Link href="/branches" className="text-xs font-semibold text-[#125b60] hover:underline">
            إدارة الفروع ←
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {data.branches.map((b) => (
            <div key={b.id} className="rounded-xl border border-slate-200 p-3 bg-slate-50/50">
              <div className="font-semibold text-sm text-slate-900">{b.nameAr}</div>
              <span
                className={`inline-block mt-2 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  GOOGLE_STATUS_COLORS[b.googleStatus]
                }`}
              >
                {GOOGLE_STATUS_LABELS_AR[b.googleStatus]}
              </span>
              <div className="text-[11px] text-slate-500 mt-2">
                التارجت الأسبوعي: {b.weeklyTarget} تقييم
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/tasks"
          className="bg-[#125b60] text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#0e484d] transition"
        >
          عرض وإدارة المهام
        </Link>
        {user.canApprove && (
          <Link
            href="/approvals"
            className="bg-amber-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-amber-700 transition"
          >
            فتح مركز الاعتماد
          </Link>
        )}
      </div>
    </div>
  );
}
