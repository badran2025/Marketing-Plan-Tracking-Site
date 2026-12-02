"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FieldDef, LinkDef, TaskStatus, UserRole } from "@/db/schema";
import { RECURRENCE_LABELS, ROLE_LABELS, STATUS_COLORS, STATUS_LABELS, WEEKS } from "@/lib/constants";
import { addDays, formatArShort, todayRiyadh } from "@/lib/dates";
import type { TaskRow } from "@/lib/tasks";
import { api, Progress } from "./ui";

export interface Tpl {
  code: string; role: UserRole; titleAr: string; requirementAr: string; deliverableAr: string; toRole: UserRole | null; followerRole: UserRole;
  recurrence: string; slaText: string | null; acceptanceAr: string | null; dependsOn: string | null; links: LinkDef[] | null; fields: FieldDef[] | null;
}
type UserOpt = { id: number; nameAr: string; role: UserRole; isActive: boolean };
type Scope = "now" | "waiting" | "late" | "all" | (typeof WEEKS)[number]["key"];

let usersCache: UserOpt[] | null = null;
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-[13px] outline-none focus:border-teal-600 disabled:bg-slate-50 disabled:text-slate-600";

/** Everything visible and editable in place: no drawers, no popups. */
export function TaskBoard({ query, grouped = true, defaultScope = "now", extraFilter }: { query: string; grouped?: boolean; defaultScope?: Scope; extraFilter?: boolean }) {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [users, setUsers] = useState<UserOpt[]>(usersCache ?? []);
  const [scope, setScope] = useState<Scope>(defaultScope);
  const [branch, setBranch] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const r = await api<{ tasks: TaskRow[]; templates: Tpl[] }>(`/api/tasks?${query}`);
    setRows(r.tasks ?? []);
    setTpls(r.templates ?? []);
    setLoading(false);
  }, [query]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  useEffect(() => {
    if (usersCache) return;
    api<{ users: UserOpt[] }>("/api/users").then((r) => { usersCache = (r.users ?? []).filter((u) => u.isActive); setUsers(usersCache); });
  }, []);

  const today = todayRiyadh();
  const horizon = addDays(today, 7);
  const inScope = useCallback((t: TaskRow) => {
    if (scope === "all") return true;
    if (scope === "waiting") return t.status === "submitted";
    if (scope === "late") return t.overdue;
    if (scope === "now") return t.status === "submitted" || (t.dueDate <= horizon && (t.status !== "approved" || t.dueDate >= addDays(today, -2)));
    const w = WEEKS.find((x) => x.key === scope);
    return !!w && t.dueDate >= w.from && t.dueDate <= w.to;
  }, [scope, horizon, today]);

  const branches = useMemo(() => [...new Map(rows.filter((r) => r.branchId).map((r) => [r.branchId!, r.branchName!])).entries()], [rows]);
  const shown = useMemo(() => rows.filter((t) => inScope(t) && (!branch || String(t.branchId) === branch) && (!q || `${t.code} ${t.titleAr} ${t.branchName ?? ""} ${t.ownerName ?? ""}`.includes(q))), [rows, inScope, branch, q]);

  const counts = {
    now: rows.filter((t) => t.status === "submitted" || (t.dueDate <= horizon && (t.status !== "approved" || t.dueDate >= addDays(today, -2)))).length,
    waiting: rows.filter((t) => t.status === "submitted").length,
    late: rows.filter((t) => t.overdue).length,
    all: rows.length,
  };
  const tabs: [Scope, string][] = [["now", `الآن (${counts.now})`], ["late", `متأخرة (${counts.late})`], ["waiting", `بانتظار الاعتماد (${counts.waiting})`], ...WEEKS.map((w) => [w.key, w.label] as [Scope, string]), ["all", `الكل (${counts.all})`]];

  const tplByCode = new Map(tpls.map((t) => [t.code, t]));
  const groups: { tpl: Tpl; items: TaskRow[]; total: number; approved: number }[] = grouped
    ? tpls.map((tpl) => {
        const all = rows.filter((r) => r.code === tpl.code);
        return { tpl, items: shown.filter((r) => r.code === tpl.code), total: all.length, approved: all.filter((r) => r.status === "approved").length };
      })
    : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setScope(k)} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${scope === k ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}>{l}</button>
        ))}
        {branches.length > 0 && (
          <select value={branch} onChange={(e) => setBranch(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1 text-xs">
            <option value="">كل الفروع</option>{branches.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select>
        )}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث…" className="mr-auto w-40 rounded-md border border-slate-300 px-2 py-1 text-xs" />
        {extraFilter}
      </div>
      {loading && <div className="p-6 text-center text-sm text-slate-500">جاري التحميل…</div>}

      {grouped
        ? groups.map(({ tpl, items, total, approved }) => (
            <section key={tpl.code} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <TemplateHeader tpl={tpl} total={total} approved={approved} />
              {items.length === 0 ? (
                <div className="border-t border-slate-100 p-3 text-xs text-slate-500">
                  {total === 0 ? "تُتابَع عند الحدوث عبر سجل خاص بالدور (يُضاف مع بناء التاب)." : "لا توجد نسخ في هذا النطاق. غيّر النطاق من الأعلى."}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {items.map((t) => <TaskItem key={t.id} t={t} tpl={tpl} users={users} onChanged={load} />)}
                </div>
              )}
            </section>
          ))
        : shown.map((t) => (
            <section key={t.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {tplByCode.get(t.code) && <TemplateHeader tpl={tplByCode.get(t.code)!} />}
              <div className="border-t border-slate-100"><TaskItem t={t} tpl={tplByCode.get(t.code)!} users={users} onChanged={load} /></div>
            </section>
          ))}
      {!grouped && !loading && shown.length === 0 && <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">لا توجد مهام في هذا العرض</div>}
    </div>
  );
}

function TemplateHeader({ tpl, total, approved }: { tpl: Tpl; total?: number; approved?: number }) {
  return (
    <div className="bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500">{tpl.code}</span>
        <h3 className="text-sm font-bold">{tpl.titleAr}</h3>
        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] text-teal-800">{RECURRENCE_LABELS[tpl.recurrence]}</span>
        {tpl.slaText && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">{tpl.slaText}</span>}
        {total ? <span className="mr-auto"><Progress value={approved ?? 0} total={total} /></span> : null}
      </div>
      <div className="mt-2 grid gap-x-6 gap-y-1 text-[12px] md:grid-cols-2 xl:grid-cols-4">
        <Info k="المطلوب بالظبط" v={tpl.requirementAr} />
        <Info k="اللي هيتسلّم" v={tpl.deliverableAr} />
        <Info k="يتسلّم لـ" v={`${tpl.toRole ? ROLE_LABELS[tpl.toRole] : "—"} · المتابعة: ${ROLE_LABELS[tpl.followerRole]}`} />
        <Info k="معيار القبول / يعتمد على" v={`${tpl.acceptanceAr || "—"}${tpl.dependsOn ? ` · يعتمد على: ${tpl.dependsOn}` : ""}`} />
      </div>
    </div>
  );
}
const Info = ({ k, v }: { k: string; v: string }) => <div><span className="font-semibold text-slate-500">{k}: </span><span className="text-slate-800">{v}</span></div>;

const ownerRoles = (tpl: Tpl) => tpl.role;

function TaskItem({ t, tpl, users, onChanged }: { t: TaskRow; tpl: Tpl; users: UserOpt[]; onChanged: () => void }) {
  const links = tpl?.links ?? [];
  const fields = tpl?.fields ?? [];
  const [lv, setLv] = useState(t.linkValues);
  const [fd, setFd] = useState(t.formData);
  const [note, setNote] = useState(t.note);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sig = JSON.stringify([t.linkValues, t.formData, t.note]);
  useEffect(() => { setLv(t.linkValues); setFd(t.formData); setNote(t.note); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const locked = t.status === "submitted" || t.status === "approved";
  const editable = t.can.work && !locked;
  const dirty = JSON.stringify([lv, fd, note]) !== sig;

  async function patch(body: Record<string, unknown>) {
    const r = await api(`/api/tasks/${t.id}`, { method: "PATCH", body: JSON.stringify(body) });
    if (r.error) { setErr(r.error); return false; }
    setErr("");
    onChanged();
    return true;
  }
  const saveContent = () => patch({ linkValues: lv, formData: fd, note });
  async function go(to: TaskStatus, needComment = false) {
    if (needComment && !comment.trim()) return setErr("اكتب التعليق/السبب في الخانة الظاهرة أولًا");
    setBusy(true);
    if (to === "submitted" && editable && dirty && !(await saveContent())) return setBusy(false);
    const r = await api(`/api/tasks/${t.id}/transition`, { method: "POST", body: JSON.stringify({ to, comment }) });
    setBusy(false);
    if (r.error) return setErr(r.error);
    setErr(""); setComment(""); onChanged();
  }

  const statusOptions: TaskStatus[] = [t.status];
  if (t.can.work && ["not_started", "returned"].includes(t.status)) statusOptions.push("in_progress");
  if (t.can.work && ["not_started", "in_progress", "returned"].includes(t.status)) statusOptions.push("blocked");
  if (t.can.work && t.status === "blocked") statusOptions.push("in_progress");
  if (t.can.approve && ["submitted", "approved"].includes(t.status)) statusOptions.push("in_progress");
  const opts = [...new Set(statusOptions)];

  const overdue = t.overdue;
  const eligibleOwners = users.filter((u) => u.role === ownerRoles(tpl) || u.role === "admin_manager" || u.role === "system_admin" || u.id === t.ownerUserId);

  return (
    <div className={`p-3 ${overdue ? "bg-red-50/40" : t.status === "approved" ? "bg-emerald-50/30" : ""}`}>
      <div className="flex flex-wrap items-end gap-2">
        {!tpl ? null : <span className="sr-only">{tpl.code}</span>}
        <Lbl t="الموعد (قابل للتعديل)" w="w-36"><input type="date" disabled={!t.can.reassign} value={t.dueDate} onChange={(e) => e.target.value && patch({ dueDate: e.target.value })} className={`${inp} ${overdue ? "border-red-400" : ""}`} /></Lbl>
        <div className="pb-1 text-[11px] text-slate-500">{formatArShort(t.dueDate)}</div>
        {t.branchName && <span className="mb-1 rounded bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">{t.branchName}</span>}
        <Lbl t="المسؤول عن التسليم" w="w-44">
          <select disabled={!t.can.reassign} value={t.ownerUserId ?? ""} onChange={(e) => patch({ ownerUserId: e.target.value ? Number(e.target.value) : null })} className={inp}>
            <option value="">غير معيّن</option>{eligibleOwners.map((u) => <option key={u.id} value={u.id}>{u.nameAr}</option>)}
          </select>
        </Lbl>
        <Lbl t="المعتمد" w="w-44">
          <select disabled={!t.can.reassign} value={t.approverUserId ?? ""} onChange={(e) => patch({ approverUserId: e.target.value ? Number(e.target.value) : null })} className={inp}>
            <option value="">غير معيّن</option>{users.map((u) => <option key={u.id} value={u.id}>{u.nameAr}</option>)}
          </select>
        </Lbl>
        <Lbl t="الحالة" w="w-40">
          <select value={t.status} disabled={opts.length < 2} onChange={(e) => { const to = e.target.value as TaskStatus; if (to !== t.status) go(to, to === "blocked"); }} className={`${inp} font-semibold ${overdue ? "" : ""}`}>
            {opts.map((s) => <option key={s} value={s}>{s === "in_progress" && t.status !== "not_started" && t.status !== "returned" && t.status !== "in_progress" && t.status !== "blocked" ? "إعادة فتح (قيد التنفيذ)" : STATUS_LABELS[s]}</option>)}
          </select>
        </Lbl>
        <span className={`mb-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_COLORS[overdue ? "overdue" : t.status]}`}>{overdue ? "متأخرة" : STATUS_LABELS[t.status]}</span>
      </div>

      {t.status === "returned" && t.returnComment && <div className="mt-2 rounded-md border border-orange-300 bg-orange-50 p-2 text-xs"><b>سبب الإرجاع:</b> {t.returnComment}</div>}
      {t.status === "blocked" && t.blockedReason && <div className="mt-2 rounded-md border border-rose-300 bg-rose-50 p-2 text-xs"><b>سبب التوقف:</b> {t.blockedReason}</div>}

      {(links.length > 0 || fields.length > 0 || editable || note) && (
        <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {links.map((l) => (
            <Lbl key={l.key} t={`🔗 ${l.label}${l.required === false ? " (اختياري)" : ""}`}>
              {editable ? <input dir="ltr" placeholder="https://…" value={lv[l.key] ?? ""} onChange={(e) => setLv({ ...lv, [l.key]: e.target.value })} className={inp} />
                : lv[l.key] ? <a href={lv[l.key]} target="_blank" rel="noreferrer" dir="ltr" className="block truncate text-[13px] text-sky-700 underline">{lv[l.key]}</a> : <span className="text-xs text-slate-400">لم يُضَف رابط</span>}
            </Lbl>
          ))}
          {fields.map((f) => (
            <Lbl key={f.key} t={f.type === "checkbox" ? "" : f.label}>
              <FieldInput f={f} v={fd[f.key]} set={(v) => setFd({ ...fd, [f.key]: v })} disabled={!editable} />
            </Lbl>
          ))}
          <Lbl t="ملاحظات"><textarea rows={1} disabled={!editable} value={note} onChange={(e) => setNote(e.target.value)} className={inp} /></Lbl>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {editable && <button disabled={busy || !dirty} onClick={saveContent} className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-semibold disabled:opacity-40">{dirty ? "حفظ التعديلات" : "محفوظ"}</button>}
        {editable && <button disabled={busy} onClick={() => go("submitted")} className="rounded-md bg-teal-700 px-3 py-1 text-xs font-bold text-white">تسليم للاعتماد</button>}
        {(editable || (t.can.approve && t.status === "submitted")) && (
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t.can.approve && t.status === "submitted" ? "تعليق (إلزامي عند الإرجاع)" : "سبب (إلزامي عند الإيقاف)"} className={`${inp} max-w-xs`} />
        )}
        {t.can.approve && t.status === "submitted" && (
          <>
            <button disabled={busy} onClick={() => go("approved")} className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white">اعتماد وإغلاق</button>
            <button disabled={busy} onClick={() => go("returned", true)} className="rounded-md bg-orange-600 px-3 py-1 text-xs font-bold text-white">إرجاع للتعديل</button>
          </>
        )}
        {!t.can.approve && t.status === "submitted" && <span className="text-xs text-amber-700">بانتظار اعتماد: {t.approverName ?? "غير معيّن"}</span>}
        {t.status === "approved" && <span className="text-xs text-emerald-700">اعتُمدت بواسطة {t.approverName ?? "المعتمد"}</span>}
        {err && <span className="text-xs font-semibold text-red-700">{err}</span>}
      </div>
    </div>
  );
}

function Lbl({ t, children, w }: { t: string; children: React.ReactNode; w?: string }) {
  return <label className={`block min-w-0 ${w ?? ""}`}>{t && <span className="mb-0.5 block text-[11px] font-semibold text-slate-500">{t}</span>}{children}</label>;
}

function FieldInput({ f, v, set, disabled }: { f: FieldDef; v: unknown; set: (v: unknown) => void; disabled: boolean }) {
  if (f.type === "checkbox") return <span className="flex items-center gap-2 pt-4 text-[13px]"><input type="checkbox" disabled={disabled} checked={v === true} onChange={(e) => set(e.target.checked)} />{f.label}</span>;
  if (f.type === "textarea") return <textarea rows={2} disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} className={inp} />;
  if (f.type === "select") return <select disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} className={inp}><option value="">اختر…</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>;
  if (f.type === "number") return <input type="number" min={0} disabled={disabled} value={v === undefined || v === null ? "" : String(v)} onChange={(e) => set(e.target.value === "" ? "" : Number(e.target.value))} className={inp} />;
  if (f.type === "date") return <input type="date" disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} className={inp} />;
  return <input disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} className={inp} />;
}
