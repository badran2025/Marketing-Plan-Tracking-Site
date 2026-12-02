"use client";
import type { TaskStatus } from "@/db/schema";
import { STATUS_COLORS, STATUS_LABELS } from "@/lib/constants";

export function StatusBadge({ status, overdue }: { status: TaskStatus; overdue?: boolean }) {
  const key = overdue ? "overdue" : status;
  return <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_COLORS[key]}`}>{STATUS_LABELS[key]}</span>;
}

export function Progress({ value, total, color = "bg-teal-600" }: { value: number; total: number; color?: string }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200"><div className={`h-full ${color}`} style={{ width: `${pct}%` }} /></div>
      <span className="text-[11px] tabular-nums text-slate-600">{value}/{total}</span>
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-4 ${className}`}>
      {title && <h2 className="mb-3 text-sm font-bold text-slate-800">{title}</h2>}
      {children}
    </section>
  );
}

export function Kpi({ label, value, tone = "slate" }: { label: string; value: React.ReactNode; tone?: "slate" | "red" | "amber" | "green" | "blue" }) {
  const tones = { slate: "text-slate-800", red: "text-red-700", amber: "text-amber-700", green: "text-emerald-700", blue: "text-sky-700" };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`text-2xl font-bold tabular-nums ${tones[tone]}`}>{value}</div>
    </div>
  );
}

export async function api<T = unknown>(url: string, init?: RequestInit): Promise<T & { error?: string }> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  return res.json().catch(() => ({ error: "خطأ في الاتصال" }));
}
