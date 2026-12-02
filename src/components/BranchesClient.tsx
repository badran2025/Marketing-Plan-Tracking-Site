"use client";
import { useEffect, useState } from "react";
import { GOOGLE_PROFILE_STATUSES, type GoogleProfileStatus } from "@/db/schema";
import { GOOGLE_STATUS_LABELS } from "@/lib/constants";
import { api, Card } from "./ui";

interface B { id: number; nameAr: string; slug: string; workingStatus: string; workingHours: string; googleStatus: GoogleProfileStatus; googleCaseStatus: string; googleLastContact: string; whatsappNumber: string; descriptionAr: string; deliveryRange: string; sallaTrackingLink: string; googleReviewLink: string; weeklyTarget: number }
const tone: Record<GoogleProfileStatus, string> = { unknown: "bg-slate-100 text-slate-700", active: "bg-emerald-100 text-emerald-800", verified_unified: "bg-teal-100 text-teal-800", unverified: "bg-amber-100 text-amber-800", suspended: "bg-red-100 text-red-800" };
const inp = "w-full rounded-lg border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-50";

export function BranchesClient({ canEdit }: { canEdit: boolean }) {
  const [list, setList] = useState<B[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => { api<{ branches: B[] }>("/api/branches").then((r) => setList(r.branches ?? [])); }, []);
  const set = (id: number, k: keyof B, v: string | number) => setList((l) => l.map((b) => (b.id === id ? { ...b, [k]: v } : b)));
  async function save(b: B) {
    const { id, nameAr: _n, slug: _s, ...rest } = b;
    const r = await api(`/api/branches/${id}`, { method: "PATCH", body: JSON.stringify(rest) });
    setMsg(r.error ?? `تم حفظ ${b.nameAr}`);
  }
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">الفروع (10 بروفايلات على جوجل)</h1>
      <p className="text-xs text-slate-500">حالة الفرع على جوجل «غير محدد» حتى يحددها مدير التشغيل والماركتنج مانجر. الفروع الموقوفة وغير الموثقة لن تظهر في الحملات.</p>
      {msg && <div className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-800">{msg}</div>}
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((b) => (
          <Card key={b.id}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">{b.nameAr}</h2>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone[b.googleStatus]}`}>{GOOGLE_STATUS_LABELS[b.googleStatus]}</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <L t="حالة البروفايل على جوجل"><select disabled={!canEdit} className={inp} value={b.googleStatus} onChange={(e) => set(b.id, "googleStatus", e.target.value)}>{GOOGLE_PROFILE_STATUSES.map((s) => <option key={s} value={s}>{GOOGLE_STATUS_LABELS[s]}</option>)}</select></L>
              <L t="تارجت التقييمات الأسبوعي"><input type="number" disabled={!canEdit} className={inp} value={b.weeklyTarget} onChange={(e) => set(b.id, "weeklyTarget", Number(e.target.value))} /></L>
              <L t="مواعيد العمل"><input disabled={!canEdit} className={inp} value={b.workingHours ?? ""} onChange={(e) => set(b.id, "workingHours", e.target.value)} /></L>
              <L t="واتساب الفرع"><input dir="ltr" disabled={!canEdit} className={inp} value={b.whatsappNumber ?? ""} onChange={(e) => set(b.id, "whatsappNumber", e.target.value)} /></L>
              <L t="نطاق التوصيل"><input disabled={!canEdit} className={inp} value={b.deliveryRange ?? ""} onChange={(e) => set(b.id, "deliveryRange", e.target.value)} /></L>
              <L t="آخر تواصل مع جوجل"><input type="date" disabled={!canEdit} className={inp} value={b.googleLastContact ?? ""} onChange={(e) => set(b.id, "googleLastContact", e.target.value)} /></L>
              <L t="رابط تتبع سلة (UTM)"><input dir="ltr" disabled={!canEdit} className={inp} value={b.sallaTrackingLink ?? ""} onChange={(e) => set(b.id, "sallaTrackingLink", e.target.value)} /></L>
              <L t="رابط تقييم الفرع على جوجل"><input dir="ltr" disabled={!canEdit} className={inp} value={b.googleReviewLink ?? ""} onChange={(e) => set(b.id, "googleReviewLink", e.target.value)} /></L>
            </div>
            {canEdit && <button onClick={() => save(b)} className="mt-3 rounded-lg bg-teal-700 px-3 py-1 text-sm font-semibold text-white">حفظ</button>}
          </Card>
        ))}
      </div>
    </div>
  );
}
const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block text-xs"><span className="mb-0.5 block font-semibold text-slate-500">{t}</span>{children}</label>;
