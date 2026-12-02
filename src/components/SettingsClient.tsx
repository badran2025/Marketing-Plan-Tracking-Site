"use client";

import { useEffect, useState } from "react";
import { ROLE_LABELS_AR } from "@/lib/constants";
import type { NavUser } from "./AppShell";
import type { ApprovalLevel, UserRole } from "@/db/schema";

interface UserRow {
  id: number;
  username: string;
  nameAr: string;
  role: UserRole;
  canApprove: boolean;
  approvalLevel: ApprovalLevel;
  isActive: boolean;
}

interface SettingRow {
  key: string;
  value: Record<string, unknown>;
  descriptionAr: string;
}

interface AuditRow {
  id: number;
  entityType: string;
  entityId: string;
  action: string;
  createdAt: string;
}

export function SettingsClient({ user }: { user: NavUser }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [settingsList, setSettingsList] = useState<SettingRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [msg, setMsg] = useState("");

  const isSysAdmin = user.role === "system_admin";

  async function loadAll() {
    const [uRes, sRes, lRes] = await Promise.all([
      fetch("/api/users"),
      fetch("/api/settings"),
      fetch("/api/audit-logs"),
    ]);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (sRes.ok) setSettingsList((await sRes.json()).settings || []);
    if (lRes.ok) setLogs((await lRes.json()).logs || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function updateApproval(u: UserRow, level: ApprovalLevel) {
    if (!isSysAdmin) return;
    setMsg("");
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: u.id,
        canApprove: level !== "none",
        approvalLevel: level,
      }),
    });
    if (res.ok) {
      setMsg("تم تحديث صلاحية الاعتماد بنجاح");
      await loadAll();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">الإدارة والإعدادات وسجل التدقيق</h2>
        {msg && (
          <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
            {msg}
          </span>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-900 mb-3">إدارة المستخدمين وصلاحية الاعتماد</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-2.5">الاسم</th>
                <th className="p-2.5">اسم المستخدم</th>
                <th className="p-2.5">الدور</th>
                <th className="p-2.5">مستوى الاعتماد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-2.5 font-medium">{u.nameAr}</td>
                  <td className="p-2.5 font-mono text-xs text-slate-500">{u.username}</td>
                  <td className="p-2.5 text-xs">{ROLE_LABELS_AR[u.role]}</td>
                  <td className="p-2.5">
                    <select
                      disabled={!isSysAdmin}
                      value={u.approvalLevel}
                      onChange={(e) => updateApproval(u, e.target.value as ApprovalLevel)}
                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white disabled:opacity-60"
                    >
                      <option value="none">بدون صلاحية اعتماد</option>
                      <option value="initial">اعتماد أولي (التسويق)</option>
                      <option value="final">اعتماد نهائي (الإداري)</option>
                      <option value="both">اعتماد أولي ونهائي</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-900 mb-3">إعدادات الخطة والحوافز</h3>
        <div className="space-y-3">
          {settingsList.map((s) => (
            <div key={s.key} className="rounded-xl border border-slate-200 p-3 bg-slate-50/50">
              <div className="font-semibold text-sm text-slate-900">{s.descriptionAr}</div>
              <pre className="text-xs text-slate-600 mt-2 overflow-x-auto" dir="ltr">
                {JSON.stringify(s.value, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-900 mb-3">أحدث عمليات سجل التدقيق (Audit Log)</h3>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="text-xs flex items-center justify-between border-b border-slate-100 pb-2">
              <span>
                <strong className="text-slate-800">{l.entityType}</strong> #{l.entityId} — {l.action}
              </span>
              <span className="text-slate-400" dir="ltr">
                {new Date(l.createdAt).toLocaleString("en-GB")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
