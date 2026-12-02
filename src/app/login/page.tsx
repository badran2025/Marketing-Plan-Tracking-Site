"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/ui";

export default function LoginPage() {
  const r = useRouter();
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const d = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ username: u, password: p }) });
    if (d.error) return setErr(d.error);
    r.push("/");
    r.refresh();
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0e2e36] p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-xl">
        <h1 className="text-lg font-bold">مغسلة كلين · متابعة خطة جوجل</h1>
        <p className="text-xs text-slate-500">ديسمبر 2026 · سجّل الدخول</p>
        <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" dir="ltr" placeholder="اسم المستخدم" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" />
        <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" dir="ltr" type="password" placeholder="كلمة المرور" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" />
        {err && <div className="text-sm text-red-700">{err}</div>}
        <button className="w-full rounded-lg bg-teal-700 py-2 text-sm font-bold text-white">دخول</button>
      </form>
    </div>
  );
}
