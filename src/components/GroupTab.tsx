"use client";
import { useState } from "react";
import type { UserRole } from "@/db/schema";
import { ROLE_GOALS, ROLE_LABELS } from "@/lib/constants";
import { TaskBoard } from "./TaskBoard";

export function GroupTab({ title, roles }: { title: string; roles: UserRole[] }) {
  const [active, setActive] = useState<UserRole>(roles[0]);
  const g = ROLE_GOALS[active];
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">{title}</h1>
      {roles.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {roles.map((r) => (
            <button key={r} onClick={() => setActive(r)} className={`rounded-lg border px-4 py-1.5 text-sm font-bold ${active === r ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}>{ROLE_LABELS[r]}</button>
          ))}
        </div>
      )}
      <div className="rounded-xl bg-[#0e2e36] p-4 text-white">
        <h2 className="font-bold">{ROLE_LABELS[active]}</h2>
        <p className="mt-1 text-sm text-teal-100">{g?.goal}</p>
        <p className="mt-1 text-xs text-teal-200">المتابعة: {g?.supervisor} · المدة: من 2 إلى 31 ديسمبر 2026</p>
      </div>
      <TaskBoard key={active} query={`role=${active}`} />
    </div>
  );
}
