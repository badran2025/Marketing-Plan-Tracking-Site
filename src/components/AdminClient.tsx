"use client";
import { useEffect, useState } from "react";
import { ROLES, type UserRole } from "@/db/schema";
import { ROLE_LABELS } from "@/lib/constants";
import { api, Card } from "./ui";

interface U { id: number; username: string; nameAr: string; phone: string; role: UserRole; branchId: number | null; deliveryCode: string; isActive: boolean }
interface Br { id: number; nameAr: string }
interface Tpl { id: number; code: string; titleAr: string; role: UserRole; defaultOwnerUserId: number | null; defaultApproverUserId: number | null; followerRole: UserRole; recurrence: string }
interface Set { key: string; value: number | null; descriptionAr: string }
interface Log { id: number; entityType: string; entityId: string; action: string; at: string; by: string | null }
const inp = "rounded-lg border border-slate-300 px-2 py-1 text-sm";

export function AdminClient({ isSysAdmin }: { isSysAdmin: boolean }) {
  const [tab, setTab] = useState<"users" | "approvers" | "settings" | "audit">(isSysAdmin ? "users" : "approvers");
  const [users, setUsers] = useState<U[]>([]);
  const [branches, setBranches] = useState<Br[]>([]);
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [settings, setSettings] = useState<Set[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [msg, setMsg] = useState("");
  const [nu, setNu] = useState({ username: "", nameAr: "", password: "", role: "branch_manager" as UserRole, branchId: "", deliveryCode: "", phone: "" });

  const loadAll = async () => {
    const [u, b, t, s] = await Promise.all([api<{ users: U[] }>("/api/users"), api<{ branches: Br[] }>("/api/branches"), api<{ templates: Tpl[] }>("/api/templates"), api<{ settings: Set[] }>("/api/settings")]);
    setUsers(u.users ?? []); setBranches(b.branches ?? []); setTpls(t.templates ?? []); setSettings(s.settings ?? []);
  };
  useEffect(() => { loadAll(); }, []);
  useEffect(() => { if (tab === "audit") api<{ logs: Log[] }>("/api/audit").then((r) => setLogs(r.logs ?? [])); }, [tab]);
  const say = (r: { error?: string }, ok: string) => setMsg(r.error ?? ok);

  async function addUser() {
    const r = await api("/api/users", { method: "POST", body: JSON.stringify({ ...nu, branchId: nu.branchId ? Number(nu.branchId) : null, phone: nu.phone || undefined, deliveryCode: nu.deliveryCode || undefined }) });
    say(r, "تمت إضافة المستخدم");
    if (!r.error) { setNu({ ...nu, username: "", nameAr: "", password: "", deliveryCode: "", phone: "" }); loadAll(); }
  }
  async function patchUser(id: number, body: Record<string, unknown>, ok = "تم الحفظ") { const r = await api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(body) }); say(r, ok); loadAll(); }
  async function patchTpl(id: number, body: Record<string, unknown>) { const r = await api(`/api/templates/${id}`, { method: "PATCH", body: JSON.stringify({ ...body, applyToOpen: true }) }); say(r, "تم تحديث المسؤول/المعتمد لكل المهام غير المعتمدة من هذا النوع"); loadAll(); }

  const userSel = (v: number | null, on: (n: number | null) => void) => (
    <select className={`${inp} max-w-[170px]`} value={v ?? ""} onChange={(e) => on(e.target.value ? Number(e.target.value) : null)}>
      <option value="">غير معيّن</option>{users.filter((u) => u.isActive).map((u) => <option key={u.id} value={u.id}>{u.nameAr}</option>)}
    </select>
  );

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">الإدارة</h1>
      <div className="flex flex-wrap gap-2">
        {([["users", "المستخدمون", isSysAdmin], ["approvers", "المسؤول والمعتمد لكل مهمة", true], ["settings", "القيم التي تحددها الإدارة", isSysAdmin], ["audit", "سجل التعديلات", true]] as const).filter((x) => x[2]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${tab === k ? "border-teal-700 bg-teal-700 text-white" : "bg-white"}`}>{l}</button>
        ))}
      </div>
      {msg && <div className="rounded-lg bg-slate-100 p-2 text-sm">{msg}</div>}

      {tab === "users" && (
        <>
          <Card title="إضافة مستخدم">
            <div className="grid gap-2 sm:grid-cols-4">
              <input dir="ltr" className={inp} placeholder="اسم المستخدم (إنجليزي)" value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value })} />
              <input className={inp} placeholder="الاسم بالعربي" value={nu.nameAr} onChange={(e) => setNu({ ...nu, nameAr: e.target.value })} />
              <input dir="ltr" className={inp} placeholder="كلمة المرور (6+)" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
              <select className={inp} value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as UserRole })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
              <select className={inp} value={nu.branchId} onChange={(e) => setNu({ ...nu, branchId: e.target.value })}><option value="">بدون فرع</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}</select>
              <input dir="ltr" className={inp} placeholder="كود التوصيل (للتوصيل فقط)" value={nu.deliveryCode} onChange={(e) => setNu({ ...nu, deliveryCode: e.target.value })} />
              <input dir="ltr" className={inp} placeholder="الجوال" value={nu.phone} onChange={(e) => setNu({ ...nu, phone: e.target.value })} />
              <button onClick={addUser} className="rounded-lg bg-teal-700 px-3 py-1 text-sm font-semibold text-white">إضافة</button>
            </div>
          </Card>
          <Card title="المستخدمون">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-sm">
                <thead className="text-[11px] text-slate-500"><tr><th className="p-1.5">الاسم</th><th className="p-1.5">المستخدم</th><th className="p-1.5">الدور</th><th className="p-1.5">الفرع</th><th className="p-1.5">كود التوصيل</th><th className="p-1.5">كلمة مرور جديدة</th><th className="p-1.5">نشط</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="p-1.5 font-semibold">{u.nameAr}</td>
                      <td className="p-1.5 font-mono text-xs" dir="ltr">{u.username}</td>
                      <td className="p-1.5"><select className={inp} value={u.role} onChange={(e) => patchUser(u.id, { role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></td>
                      <td className="p-1.5"><select className={inp} value={u.branchId ?? ""} onChange={(e) => patchUser(u.id, { branchId: e.target.value ? Number(e.target.value) : null })}><option value="">—</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}</select></td>
                      <td className="p-1.5"><input dir="ltr" defaultValue={u.deliveryCode ?? ""} onBlur={(e) => e.target.value !== (u.deliveryCode ?? "") && patchUser(u.id, { deliveryCode: e.target.value })} className={`${inp} w-24`} /></td>
                      <td className="p-1.5"><input dir="ltr" type="password" placeholder="••••••" className={`${inp} w-28`} onKeyDown={(e) => { if (e.key === "Enter" && e.currentTarget.value.length >= 6) { patchUser(u.id, { password: e.currentTarget.value }, "تم تغيير كلمة المرور"); e.currentTarget.value = ""; } }} /></td>
                      <td className="p-1.5"><input type="checkbox" checked={u.isActive} onChange={(e) => patchUser(u.id, { isActive: e.target.checked })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">لتغيير كلمة المرور: اكتبها واضغط Enter. بعد إضافة مدير فرع اربطه بفرعه، ثم اضغط «توليد المهام الناقصة» في تاب المسؤول والمعتمد.</p>
          </Card>
        </>
      )}

      {tab === "approvers" && (
        <Card title="المسؤول والمعتمد الافتراضي لكل مهمة">
          <p className="mb-2 text-xs text-slate-500">التغيير هنا يطبَّق على كل نسخ المهمة غير المعتمدة. وتقدر تغيّر المعتمد لمهمة بعينها من نافذة المهمة نفسها. المعتمد الافتراضي = من يتابع الدور حسب ملفات الأدوار.</p>
          {isSysAdmin && <button onClick={async () => { const r = await api<{ created: number }>("/api/admin/generate", { method: "POST" }); say(r, `تم توليد ${r.created} مهمة جديدة`); }} className="mb-3 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold">توليد المهام الناقصة (بعد إضافة فروع/مستخدمين)</button>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-right text-sm">
              <thead className="text-[11px] text-slate-500"><tr><th className="p-1.5">الكود</th><th className="p-1.5">المهمة</th><th className="p-1.5">المسؤول</th><th className="p-1.5">المعتمد</th></tr></thead>
              <tbody>
                {tpls.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100">
                    <td className="p-1.5 font-mono text-xs text-slate-500">{t.code}</td>
                    <td className="p-1.5">{t.titleAr}</td>
                    <td className="p-1.5">{userSel(t.defaultOwnerUserId, (v) => patchTpl(t.id, { defaultOwnerUserId: v }))}</td>
                    <td className="p-1.5">{userSel(t.defaultApproverUserId, (v) => patchTpl(t.id, { defaultApproverUserId: v }))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "settings" && (
        <Card title="القيم التي تحددها الإدارة (فارغة حتى تُحدَّد)">
          <div className="space-y-2">
            {settings.map((s) => (
              <div key={s.key} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-80 max-w-full">{s.descriptionAr}</span>
                <input type="number" min={0} defaultValue={s.value ?? ""} className={`${inp} w-28`} onBlur={async (e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== s.value) say(await api("/api/settings", { method: "PUT", body: JSON.stringify({ key: s.key, value: v }) }), "تم الحفظ"); }} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "audit" && (
        <Card title="آخر 200 تعديل">
          <ul className="divide-y divide-slate-100 text-xs">
            {logs.map((l) => <li key={l.id} className="py-1">{new Date(l.at).toLocaleString("ar-SA-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh" })} · <b>{l.by ?? "النظام"}</b> · {l.entityType} #{l.entityId} · {l.action}</li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
