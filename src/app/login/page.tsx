"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, UserCheck } from "lucide-react";

const QUICK_ACCOUNTS = [
  { username: "sysadmin", label: "مدير النظام (صلاحيات كاملة)" },
  { username: "admin_mgr", label: "المدير الإداري (الاعتماد النهائي)" },
  { username: "marketing_mgr", label: "مدير التسويق (الاعتماد الأولي)" },
  { username: "ops_mgr", label: "مدير التشغيل" },
  { username: "branch_mgr_nozha", label: "مدير فرع النزهة" },
  { username: "staff_nozha", label: "موظف فرع النزهة" },
  { username: "delivery_01", label: "مندوب توصيل 01" },
  { username: "cs_lead", label: "خدمة العملاء" },
  { username: "social_spec", label: "السوشيال ميديا سبيشاليست" },
  { username: "media_buyer", label: "الميديا بايرز" },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("sysadmin");
  const [password, setPassword] = useState("kleen2026");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "فشل تسجيل الدخول");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0e2e36] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 md:p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#e8f4f4] text-[#125b60] mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">مغسلة كلين · Kleen Laundry</h1>
          <p className="text-sm text-slate-500 mt-1">
            نظام متابعة واعتماد خطة التقييمات والظهور على جوجل
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              اختيار سريع لحساب تجريبي (كلمة المرور الافتراضية: kleen2026)
            </label>
            <select
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-slate-50"
            >
              {QUICK_ACCOUNTS.map((acc) => (
                <option key={acc.username} value={acc.username}>
                  {acc.label} ({acc.username})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              اسم المستخدم
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              كلمة المرور
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm p-3">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#125b60] hover:bg-[#0e484d] text-white font-semibold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            <span>{loading ? "جاري الدخول..." : "تسجيل الدخول"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
