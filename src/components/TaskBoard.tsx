"use client";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import type { FieldDef, LinkDef, TaskStatus, UserRole } from "@/db/schema";
import { RECURRENCE_LABELS, ROLE_LABELS, STATUS_COLORS, STATUS_LABELS, WEEKS } from "@/lib/constants";
import { addDays, formatArShort, todayRiyadh } from "@/lib/dates";
import type { TaskRow } from "@/lib/tasks";
import { api, Progress } from "./ui";

export interface Tpl {
  code: string; role: UserRole; titleAr: string; requirementAr: string; deliverableAr: string; toRole: UserRole | null; followerRole: UserRole;
  recurrence: string; slaText: string | null; acceptanceAr: string | null; dependsOn: string | null; links: LinkDef[] | null; fields: FieldDef[] | null;
  perBranch: boolean; branchSlugs: string[] | null;
}
type UserOpt = { id: number; nameAr: string; role: UserRole; isActive: boolean };
type Br = { id: number; slug: string; nameAr: string };
type Scope = "now" | "waiting" | "late" | "all" | (typeof WEEKS)[number]["key"];
type BData = Record<string, Record<string, unknown>>;

let usersCache: UserOpt[] | null = null;
let branchesCache: Br[] | null = null;

/**
 * One real table: a row per task occurrence, every column editable in place.
 * Definition columns (tinted) are shared by all occurrences of a task via rowSpan.
 */
export function TaskBoard({ query, grouped = true, defaultScope = "now" }: { query: string; grouped?: boolean; defaultScope?: Scope }) {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [users, setUsers] = useState<UserOpt[]>(usersCache ?? []);
  const [branches, setBranches] = useState<Br[]>(branchesCache ?? []);
  const [scope, setScope] = useState<Scope>(defaultScope);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<{ role: UserRole; branchId: number | null } | null>(null);

  const load = useCallback(async () => {
    const r = await api<{ tasks: TaskRow[]; templates: Tpl[]; me: { role: UserRole; branchId: number | null } }>(`/api/tasks?${query}`);
    setMe(r.me ?? null);
    setRows(r.tasks ?? []);
    setTpls(r.templates ?? []);
    setLoading(false);
  }, [query]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  useEffect(() => {
    if (!usersCache) api<{ users: UserOpt[] }>("/api/users").then((r) => { usersCache = (r.users ?? []).filter((u) => u.isActive); setUsers(usersCache); });
    if (!branchesCache) api<{ branches: Br[] }>("/api/branches").then((r) => { branchesCache = r.branches ?? []; setBranches(branchesCache); });
  }, []);

  const today = todayRiyadh();
  const horizon = addDays(today, 7);
  const isNow = useCallback((t: TaskRow) => t.status === "submitted" || (t.dueDate <= horizon && (t.status !== "approved" || t.dueDate >= addDays(today, -2))), [horizon, today]);
  const inScope = useCallback((t: TaskRow) => {
    if (scope === "all") return true;
    if (scope === "waiting") return t.status === "submitted";
    if (scope === "late") return t.overdue;
    if (scope === "now") return isNow(t);
    const w = WEEKS.find((x) => x.key === scope);
    return !!w && t.dueDate >= w.from && t.dueDate <= w.to;
  }, [scope, isNow]);

  const shown = useMemo(() => rows.filter((t) => inScope(t) && (!q || `${t.code} ${t.titleAr} ${t.ownerName ?? ""}`.includes(q))), [rows, inScope, q]);
  const tplByCode = useMemo(() => new Map(tpls.map((t) => [t.code, t])), [tpls]);

  const tabs: [Scope, string][] = [
    ["now", `الآن (${rows.filter(isNow).length})`],
    ["late", `متأخرة (${rows.filter((t) => t.overdue).length})`],
    ["waiting", `بانتظار الاعتماد (${rows.filter((t) => t.status === "submitted").length})`],
    ...WEEKS.map((w) => [w.key, w.label] as [Scope, string]),
    ["all", `الكل (${rows.length})`],
  ];

  type Block = { tpl: Tpl; items: TaskRow[]; total: number; approved: number };
  const blocks: Block[] = grouped
    ? tpls.map((tpl) => { const all = rows.filter((r) => r.code === tpl.code); return { tpl, items: shown.filter((r) => r.code === tpl.code), total: all.length, approved: all.filter((r) => r.status === "approved").length }; })
    : shown.filter((t) => tplByCode.has(t.code)).map((t) => ({ tpl: tplByCode.get(t.code)!, items: [t], total: 0, approved: 0 }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setScope(k)} className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${scope === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"}`}>{l}</button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث في المهام…" className="field mr-auto !w-44" />
      </div>

      <div className="ledger-wrap">
        <table className="ledger">
          <colgroup>
            <col style={{ width: 210 }} /><col style={{ width: 230 }} /><col style={{ width: 230 }} /><col style={{ width: 110 }} />
            <col style={{ width: 124 }} /><col style={{ width: 160 }} /><col style={{ width: 130 }} />
            <col style={{ width: 440 }} /><col style={{ width: 150 }} /><col style={{ width: 190 }} />
          </colgroup>
          <thead>
            <tr>
              <th className="def">المهمة</th><th className="def">المطلوب بالظبط</th><th className="def">اللي هيتسلّم</th><th className="def">يتسلّم لـ</th>
              <th>الموعد</th><th>المسؤول والمعتمد</th><th>الحالة</th><th>التسليم (روابط وبيانات)</th><th>ملاحظات</th><th>الإجراء</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={10} className="p-8 text-center text-slate-500">جاري التحميل…</td></tr>}
            {!loading && blocks.length === 0 && <tr><td colSpan={10} className="p-8 text-center text-slate-500">لا توجد مهام في هذا العرض</td></tr>}
            {blocks.map(({ tpl, items, total, approved }) => (
              <Fragment key={grouped ? tpl.code : items[0].id}>
                {items.length === 0 ? (
                  <tr className="state-none">
                    <DefCells tpl={tpl} span={1} total={total} approved={approved} />
                    <td colSpan={6} className="text-[12px] text-slate-500">{total === 0 ? "تُتابَع «عند الحدوث» من خلال سجل خاص بالدور، يُضاف مع بناء هذا التاب." : "لا توجد نسخ من هذه المهمة في النطاق المختار. غيّر النطاق من الأعلى."}</td>
                  </tr>
                ) : (
                  items.map((t, i) => (
                    <InstanceRow key={t.id} t={t} tpl={tpl} users={users} branches={branches} me={me} onChanged={load}
                      def={i === 0 ? <DefCells tpl={tpl} span={items.length} total={total} approved={approved} /> : null} />
                  ))
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DefCells({ tpl, span, total, approved }: { tpl: Tpl; span: number; total: number; approved: number }) {
  const files = tpl.links ?? [];
  return (
    <>
      <td rowSpan={span} className="def def-first">
        <div className="font-mono text-[10.5px] text-slate-500">{tpl.code}</div>
        <div className="my-0.5 text-[13px] font-bold leading-snug">{tpl.titleAr}</div>
        <div className="mt-1 flex flex-wrap gap-1">
          <span className="pill border-slate-300 bg-white text-slate-700">{RECURRENCE_LABELS[tpl.recurrence]}</span>
          {tpl.slaText && <span className="pill border-amber-300 bg-amber-50 text-amber-800">{tpl.slaText}</span>}
          {tpl.perBranch && <span className="pill border-teal-200 bg-teal-50 text-teal-800">تفصيل لكل فرع</span>}
        </div>
        {total > 1 && <div className="mt-2"><Progress value={approved} total={total} /></div>}
      </td>
      <td rowSpan={span} className="def whitespace-pre-line leading-relaxed">{tpl.requirementAr}{tpl.acceptanceAr ? <div className="mt-1.5 text-[11.5px] text-slate-600"><b>معيار القبول:</b> {tpl.acceptanceAr}</div> : null}</td>
      <td rowSpan={span} className="def leading-relaxed">
        {tpl.deliverableAr}
        {files.length > 0 && <ul className="mt-1.5 space-y-0.5 text-[11.5px] text-slate-700">{files.map((l) => <li key={l.key}>🔗 {l.label}</li>)}</ul>}
        {tpl.dependsOn ? <div className="mt-1.5 text-[11px] text-slate-500">يعتمد على: {tpl.dependsOn}</div> : null}
      </td>
      <td rowSpan={span} className="def text-[12px]">
        <div className="font-semibold">{tpl.toRole ? ROLE_LABELS[tpl.toRole] : "—"}</div>
        <div className="mt-1 text-slate-500">المتابعة: {ROLE_LABELS[tpl.followerRole]}</div>
      </td>
    </>
  );
}

function InstanceRow({ t, tpl, users, branches, me, onChanged, def }: { t: TaskRow; tpl: Tpl; users: UserOpt[]; branches: Br[]; me: { role: UserRole; branchId: number | null } | null; onChanged: () => void; def: React.ReactNode }) {
  const links = tpl.links ?? [];
  const fields = tpl.fields ?? [];
  const perBranch = tpl.perBranch;
  const targetBranches = perBranch ? branches.filter((b) => !tpl.branchSlugs?.length || tpl.branchSlugs.includes(b.slug)) : [];
  const [lv, setLv] = useState(t.linkValues);
  const [fd, setFd] = useState(t.formData);
  const [bd, setBd] = useState<BData>(t.branchData as BData);
  const [note, setNote] = useState(t.note);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sig = JSON.stringify([t.linkValues, t.formData, t.branchData, t.note]);
  useEffect(() => { setLv(t.linkValues); setFd(t.formData); setBd(t.branchData as BData); setNote(t.note); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const locked = t.status === "submitted" || t.status === "approved";
  const editable = t.can.work && !locked;
  const dirty = JSON.stringify([lv, fd, bd, note]) !== sig;

  async function patch(body: Record<string, unknown>) {
    const r = await api(`/api/tasks/${t.id}`, { method: "PATCH", body: JSON.stringify(body) });
    if (r.error) { setErr(r.error); return false; }
    setErr(""); onChanged(); return true;
  }
  const saveContent = () => patch({ linkValues: lv, formData: fd, branchData: bd, note });
  async function go(to: TaskStatus, needComment = false) {
    if (needComment && !comment.trim()) return setErr("اكتب السبب/التعليق في الخانة أولًا");
    setBusy(true);
    if (to === "submitted" && editable && dirty && !(await saveContent())) return setBusy(false);
    const r = await api(`/api/tasks/${t.id}/transition`, { method: "POST", body: JSON.stringify({ to, comment }) });
    setBusy(false);
    if (r.error) return setErr(r.error);
    setErr(""); setComment(""); onChanged();
  }

  const opts: TaskStatus[] = [t.status];
  if (t.can.work && ["not_started", "returned", "blocked"].includes(t.status)) opts.push("in_progress");
  if (t.can.work && ["not_started", "in_progress", "returned"].includes(t.status)) opts.push("blocked");
  if (t.can.approve && ["submitted", "approved"].includes(t.status)) opts.push("in_progress");
  const options = [...new Set(opts)];
  const reopen = (s: TaskStatus) => s === "in_progress" && (t.status === "submitted" || t.status === "approved");

  const state = t.overdue ? "overdue" : t.status;
  const owners = users.filter((u) => u.role === tpl.role || u.role === "admin_manager" || u.role === "system_admin" || u.id === t.ownerUserId);
  const setB = (bid: number, key: string, v: unknown) => setBd({ ...bd, [String(bid)]: { ...(bd[String(bid)] ?? {}), [key]: v } });
  // branch managers/staff may only fill in their own branch row (the server enforces this too)
  const own = (id: number) => !(me && (me.role === "branch_manager" || me.role === "branch_staff") && me.branchId) || me.branchId === id;

  return (
    <tr className={`state-${state}`}>
      {def}
      <td className="stripe">
        <input type="date" className="field" disabled={!t.can.reassign} value={t.dueDate} onChange={(e) => e.target.value && patch({ dueDate: e.target.value })} />
        <div className="mt-1 text-[11px] text-slate-500">{formatArShort(t.dueDate)}</div>
      </td>
      <td>
        <label className="block"><span className="cap">مسؤول التسليم</span>
          <select className="field" disabled={!t.can.reassign} value={t.ownerUserId ?? ""} onChange={(e) => patch({ ownerUserId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">غير معيّن</option>{owners.map((u) => <option key={u.id} value={u.id}>{u.nameAr}</option>)}
          </select>
        </label>
        <label className="mt-1.5 block"><span className="cap">المعتمد</span>
          <select className="field" disabled={!t.can.reassign} value={t.approverUserId ?? ""} onChange={(e) => patch({ approverUserId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">غير معيّن</option>{users.map((u) => <option key={u.id} value={u.id}>{u.nameAr}</option>)}
          </select>
        </label>
      </td>
      <td>
        <span className={`pill mb-1 ${STATUS_COLORS[t.overdue ? "overdue" : t.status]}`}>{t.overdue ? "متأخرة" : STATUS_LABELS[t.status]}</span>
        {options.length > 1 && (
          <select className="field" value={t.status} onChange={(e) => { const to = e.target.value as TaskStatus; if (to !== t.status) go(to, to === "blocked"); }}>
            {options.map((s) => <option key={s} value={s}>{reopen(s) ? "إعادة فتح" : STATUS_LABELS[s]}</option>)}
          </select>
        )}
        {t.status === "returned" && t.returnComment && <div className="mt-1 rounded border border-orange-300 bg-orange-50 p-1.5 text-[11.5px]"><b>سبب الإرجاع:</b> {t.returnComment}</div>}
        {t.status === "blocked" && t.blockedReason && <div className="mt-1 rounded border border-rose-300 bg-rose-50 p-1.5 text-[11.5px]"><b>سبب التوقف:</b> {t.blockedReason}</div>}
      </td>
      <td>
        {perBranch ? (
          <table className="sub-table">
            <thead><tr><th>الفرع</th>{links.map((l) => <th key={l.key}>🔗 {l.label}</th>)}{fields.map((f) => <th key={f.key}>{f.label}</th>)}</tr></thead>
            <tbody>
              {targetBranches.map((b) => (
                <tr key={b.id}>
                  <td>{b.nameAr}</td>
                  {links.map((l) => <td key={l.key}><LinkInput url={String(bd[String(b.id)]?.[l.key] ?? "")} set={(v) => setB(b.id, l.key, v)} disabled={!editable || !own(b.id)} /></td>)}
                  {fields.map((f) => <td key={f.key}><FieldInput f={f} bare v={bd[String(b.id)]?.[f.key]} set={(v) => setB(b.id, f.key, v)} disabled={!editable || !own(b.id)} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid gap-1.5 sm:grid-cols-2">
            {links.map((l) => (
              <label key={l.key} className="block"><span className="cap">🔗 {l.label}{l.required === false ? " (اختياري)" : ""}</span><LinkInput url={lv[l.key] ?? ""} set={(v) => setLv({ ...lv, [l.key]: v })} disabled={!editable} /></label>
            ))}
            {fields.map((f) => (
              <label key={f.key} className={`block ${f.type === "textarea" ? "sm:col-span-2" : ""}`}>{f.type !== "checkbox" && <span className="cap">{f.label}</span>}<FieldInput f={f} v={fd[f.key]} set={(v) => setFd({ ...fd, [f.key]: v })} disabled={!editable} /></label>
            ))}
            {links.length === 0 && fields.length === 0 && <span className="text-[12px] text-slate-500">تأكيد الإنجاز فقط (بدون ملف)</span>}
          </div>
        )}
      </td>
      <td><textarea rows={2} className="field" disabled={!editable} value={note} onChange={(e) => setNote(e.target.value)} placeholder={editable ? "ملاحظات…" : ""} /></td>
      <td>
        <div className="flex flex-col items-start gap-1.5">
          {editable && (
            <div className="flex flex-wrap gap-1.5">
              <button className="btn btn-ghost" disabled={busy || !dirty} onClick={saveContent}>{dirty ? "حفظ" : "محفوظ"}</button>
              <button className="btn btn-primary" disabled={busy} onClick={() => go("submitted")}>تسليم للاعتماد</button>
            </div>
          )}
          {(editable || (t.can.approve && t.status === "submitted")) && (
            <input className="field" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t.can.approve && t.status === "submitted" ? "تعليق (إلزامي للإرجاع)" : "سبب (إلزامي للإيقاف)"} />
          )}
          {t.can.approve && t.status === "submitted" && (
            <div className="flex flex-wrap gap-1.5">
              <button className="btn btn-ok" disabled={busy} onClick={() => go("approved")}>اعتماد وإغلاق</button>
              <button className="btn btn-warn" disabled={busy} onClick={() => go("returned", true)}>إرجاع</button>
            </div>
          )}
          {!t.can.approve && t.status === "submitted" && <span className="text-[11.5px] text-amber-700">بانتظار: {t.approverName ?? "غير معيّن"}</span>}
          {t.status === "approved" && <span className="text-[11.5px] text-emerald-700">اعتمدها {t.approverName ?? "المعتمد"}</span>}
          {err && <span className="text-[11.5px] font-semibold text-red-700">{err}</span>}
        </div>
      </td>
    </tr>
  );
}

function LinkInput({ url, set, disabled }: { url: string; set: (v: string) => void; disabled: boolean }) {
  if (disabled) return url ? <a href={url} target="_blank" rel="noreferrer" dir="ltr" className="block truncate text-sky-700 underline">{url}</a> : <span className="text-[11.5px] text-slate-400">—</span>;
  return <input dir="ltr" className="field" placeholder="https://…" value={url} onChange={(e) => set(e.target.value)} />;
}

function FieldInput({ f, v, set, disabled, bare }: { f: FieldDef; v: unknown; set: (v: unknown) => void; disabled: boolean; bare?: boolean }) {
  if (f.type === "checkbox") return <span className="flex items-center gap-1.5 text-[12.5px]"><input type="checkbox" disabled={disabled} checked={v === true} onChange={(e) => set(e.target.checked)} />{bare ? "" : f.label}</span>;
  if (f.type === "textarea") return <textarea rows={2} className="field" disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />;
  if (f.type === "select") return <select className="field" disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)}><option value="">اختر…</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>;
  if (f.type === "number") return <input type="number" min={0} className="field" disabled={disabled} value={v === undefined || v === null ? "" : String(v)} onChange={(e) => set(e.target.value === "" ? "" : Number(e.target.value))} />;
  if (f.type === "date") return <input type="date" className="field" disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />;
  return <input className="field" disabled={disabled} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />;
}
