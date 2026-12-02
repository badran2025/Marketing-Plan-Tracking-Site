"use client";
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import type { FieldDef, LinkDef, TaskStatus, UserRole } from "@/db/schema";
import { ROLE_LABELS, RECURRENCE_LABELS } from "@/lib/constants";
import { formatArDate } from "@/lib/dates";
import { api, StatusBadge } from "./ui";

interface Detail {
  task: { id: number; status: TaskStatus; dueDate: string; linkValues: Record<string, string>; formData: Record<string, unknown>; note: string; blockedReason: string; returnComment: string; ownerUserId: number | null; approverUserId: number | null; submittedAt: string | null; approvedAt: string | null };
  template: { code: string; titleAr: string; requirementAr: string; deliverableAr: string; toRole: UserRole | null; followerRole: UserRole; role: UserRole; recurrence: string; slaText: string; acceptanceAr: string; dependsOn: string; links: LinkDef[]; fields: FieldDef[] };
  branchName: string | null;
  ownerName: string | null;
  approverName: string | null;
  history: { id: number; from: string; to: string; comment: string; at: string; by: string | null }[];
  can: { work: boolean; reassign: boolean; approve: boolean };
}
type UserOpt = { id: number; nameAr: string; role: UserRole };

const inp = "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-teal-600";

export function TaskDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [note, setNote] = useState("");
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<Detail>(`/api/tasks/${id}`);
    if (r.error) return setMsg({ t: "err", m: r.error });
    setD(r);
    setLinks(r.task.linkValues ?? {});
    setForm(r.task.formData ?? {});
    setNote(r.task.note ?? "");
  }, [id]);

  useEffect(() => { load(); api<{ users: UserOpt[] }>("/api/users").then((u) => setUsers(u.users ?? [])); }, [load]);

  if (!d) return <Shell onClose={onClose}><div className="p-6 text-sm text-slate-500">{msg ? msg.m : "جاري التحميل…"}</div></Shell>;
  const { task: t, template: tp, can } = d;
  const editable = can.work && ["not_started", "in_progress", "returned", "blocked"].includes(t.status);

  async function save(silent = false) {
    const r = await api(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ linkValues: links, formData: form, note }) });
    if (r.error) { setMsg({ t: "err", m: r.error }); return false; }
    if (!silent) setMsg({ t: "ok", m: "تم الحفظ" });
    return true;
  }
  async function go(to: TaskStatus, needsComment = false) {
    if (needsComment && !comment.trim()) return setMsg({ t: "err", m: "اكتب التعليق/السبب أولًا" });
    setBusy(true);
    if (editable && to === "submitted") { if (!(await save(true))) return setBusy(false); }
    const r = await api(`/api/tasks/${id}/transition`, { method: "POST", body: JSON.stringify({ to, comment }) });
    setBusy(false);
    if (r.error) return setMsg({ t: "err", m: r.error });
    setComment("");
    setMsg({ t: "ok", m: "تم" });
    await load();
    onChanged();
  }
  async function assign(p: Record<string, unknown>) {
    const r = await api(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(p) });
    if (r.error) return setMsg({ t: "err", m: r.error });
    setMsg({ t: "ok", m: "تم التعديل" });
    await load();
    onChanged();
  }

  const setF = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Shell onClose={onClose}>
      <div className="space-y-4 p-4">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{tp.code}</span>
            <StatusBadge status={t.status} overdue={t.status !== "approved" && t.dueDate < new Date().toISOString().slice(0, 10)} />
            {d.branchName && <span className="rounded bg-teal-50 px-1.5 py-0.5 text-teal-800">{d.branchName}</span>}
            <span>{RECURRENCE_LABELS[tp.recurrence]}</span>
          </div>
          <h2 className="text-base font-bold leading-snug">{tp.titleAr}</h2>
        </div>

        <dl className="grid gap-2 rounded-xl bg-slate-50 p-3 text-sm">
          <Row k="المطلوب بالظبط" v={tp.requirementAr} />
          <Row k="اللي هيتسلّم" v={tp.deliverableAr} />
          <Row k="يتسلّم لـ" v={tp.toRole ? ROLE_LABELS[tp.toRole] : "—"} />
          <Row k="الموعد" v={`${formatArDate(t.dueDate)}${tp.slaText ? ` · ${tp.slaText}` : ""}`} />
          {tp.acceptanceAr && <Row k="معيار القبول" v={tp.acceptanceAr} />}
          {tp.dependsOn && <Row k="يعتمد على" v={tp.dependsOn} />}
          <Row k="المتابعة" v={ROLE_LABELS[tp.followerRole]} />
        </dl>

        <div className="grid gap-2 sm:grid-cols-2">
          <Pick label="المسؤول عن التسليم" value={t.ownerUserId} disabled={!can.reassign} users={users} onChange={(v) => assign({ ownerUserId: v })} />
          <Pick label="المعتمد" value={t.approverUserId} disabled={!can.reassign} users={users} onChange={(v) => assign({ approverUserId: v })} />
        </div>

        {t.returnComment && t.status === "returned" && <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 text-sm"><b>سبب الإرجاع:</b> {t.returnComment}</div>}
        {t.blockedReason && t.status === "blocked" && <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm"><b>سبب التوقف:</b> {t.blockedReason}</div>}

        {(tp.links.length > 0 || tp.fields.length > 0 || editable) && (
          <div className="space-y-3 rounded-xl border border-slate-200 p-3">
            <h3 className="text-sm font-bold">التسليم</h3>
            {tp.links.map((l) => (
              <label key={l.key} className="block text-sm">
                <span className="mb-1 block font-semibold">{l.label}{l.required === false && <em className="font-normal text-slate-400"> (اختياري)</em>}</span>
                {l.hint && <span className="mb-1 block text-xs text-slate-500">{l.hint}</span>}
                {editable ? <input dir="ltr" className={inp} placeholder="https://…" value={links[l.key] ?? ""} onChange={(e) => setLinks({ ...links, [l.key]: e.target.value })} />
                  : links[l.key] ? <a href={links[l.key]} target="_blank" rel="noreferrer" dir="ltr" className="block truncate text-sky-700 underline">{links[l.key]}</a> : <span className="text-slate-400">—</span>}
              </label>
            ))}
            {tp.fields.map((f) => (
              <label key={f.key} className="block text-sm">
                {f.type !== "checkbox" && <span className="mb-1 block font-semibold">{f.label}</span>}
                {editable ? <FieldInput f={f} v={form[f.key]} set={(v) => setF(f.key, v)} /> : <span>{f.type === "checkbox" ? `${form[f.key] ? "☑" : "☐"} ${f.label}` : String(form[f.key] ?? "—")}</span>}
              </label>
            ))}
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">ملاحظات</span>
              {editable ? <textarea className={inp} rows={2} value={note} onChange={(e) => setNote(e.target.value)} /> : <span>{note || "—"}</span>}
            </label>
          </div>
        )}

        {msg && <div className={`rounded-lg p-2 text-sm ${msg.t === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{msg.m}</div>}

        {editable && (
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => save()} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50">حفظ مسودة</button>
            {(t.status === "not_started" || t.status === "returned") && <button disabled={busy} onClick={() => go("in_progress")} className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white">بدء التنفيذ</button>}
            <button disabled={busy} onClick={() => go("submitted")} className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white">تسليم للاعتماد</button>
            {t.status !== "blocked" && <button disabled={busy} onClick={() => go("blocked", true)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-semibold text-rose-700">متوقفة (اكتب السبب)</button>}
            {t.status === "blocked" && <button disabled={busy} onClick={() => go("in_progress")} className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white">استئناف</button>}
          </div>
        )}

        {(editable || (can.approve && t.status === "submitted")) && (
          <textarea className={inp} rows={2} placeholder={can.approve && t.status === "submitted" ? "تعليق (إلزامي عند الإرجاع)" : "السبب (للإيقاف)"} value={comment} onChange={(e) => setComment(e.target.value)} />
        )}

        {can.approve && t.status === "submitted" && (
          <div className="flex gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 p-3">
            <button disabled={busy} onClick={() => go("approved")} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-bold text-white">اعتماد وإغلاق</button>
            <button disabled={busy} onClick={() => go("returned", true)} className="rounded-lg bg-orange-600 px-4 py-1.5 text-sm font-bold text-white">إرجاع للتعديل</button>
          </div>
        )}
        {!can.approve && t.status === "submitted" && <div className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">بانتظار اعتماد: {d.approverName ?? "غير معيّن"}</div>}

        {d.history.length > 0 && (
          <div>
            <h3 className="mb-1 text-sm font-bold">السجل</h3>
            <ul className="space-y-1 text-xs text-slate-600">
              {d.history.map((h) => (
                <li key={h.id}>{new Date(h.at).toLocaleString("ar-SA-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh" })} · <b>{h.by}</b> → {h.to}{h.comment ? ` · ${h.comment}` : ""}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex" onClick={onClose}>
      <div className="flex-1 bg-black/30" />
      <aside onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex justify-start border-b bg-white p-2"><button onClick={onClose} className="rounded p-1 hover:bg-slate-100" aria-label="إغلاق"><X className="h-5 w-5" /></button></div>
        {children}
      </aside>
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div><dt className="text-[11px] font-semibold text-slate-500">{k}</dt><dd className="whitespace-pre-line">{v}</dd></div>
);

function Pick({ label, value, users, disabled, onChange }: { label: string; value: number | null; users: UserOpt[]; disabled: boolean; onChange: (v: number | null) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[11px] font-semibold text-slate-500">{label}</span>
      <select disabled={disabled} className={inp} value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">غير معيّن</option>
        {users.map((u) => <option key={u.id} value={u.id}>{u.nameAr} — {ROLE_LABELS[u.role]}</option>)}
      </select>
    </label>
  );
}

function FieldInput({ f, v, set }: { f: FieldDef; v: unknown; set: (v: unknown) => void }) {
  if (f.type === "checkbox") return <span className="flex items-center gap-2"><input type="checkbox" checked={v === true} onChange={(e) => set(e.target.checked)} /> <span className="font-semibold">{f.label}</span></span>;
  if (f.type === "textarea") return <textarea className={inp} rows={2} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />;
  if (f.type === "select") return <select className={inp} value={String(v ?? "")} onChange={(e) => set(e.target.value)}><option value="">اختر…</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>;
  if (f.type === "number") return <input type="number" min={0} className={inp} value={v === undefined || v === null ? "" : String(v)} onChange={(e) => set(e.target.value === "" ? "" : Number(e.target.value))} />;
  if (f.type === "date") return <input type="date" className={inp} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />;
  return <input className={inp} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />;
}
