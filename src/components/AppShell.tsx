"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { ROLE_LABELS_AR } from "@/lib/constants";
import type { UserRole } from "@/db/schema";

export interface NavUser {
  id: number;
  username: string;
  nameAr: string;
  role: UserRole;
  canApprove: boolean;
  approvalLevel: string;
}

export function AppShell({
  user,
  children,
}: {
  user: NavUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { href: "/", label: "لوحة المتابعة", icon: LayoutDashboard, show: true },
    { href: "/tasks", label: "المهام والتنفيذ", icon: ClipboardList, show: true },
    {
      href: "/approvals",
      label: "مركز الاعتماد",
      icon: CheckCircle2,
      show: user.canApprove || user.role === "system_admin",
    },
    { href: "/branches", label: "الفروع (10)", icon: MapPin, show: true },
    {
      href: "/settings",
      label: "الإدارة والإعدادات",
      icon: Settings,
      show: user.role === "system_admin" || user.role === "admin_manager",
    },
  ].filter((item) => item.show);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-[#0e2e36] text-white flex flex-col shrink-0">
        <div className="p-4 border-b border-white/10">
          <div className="text-xs text-teal-200">مغسلة كلين · Kleen Laundry</div>
          <h1 className="text-lg font-bold mt-0.5">متابعة خطة جوجل</h1>
          <div className="text-xs text-slate-300 mt-1">2 – 31 ديسمبر 2026</div>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-[#125b60] text-white"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-white/10 hidden md:block">
          <div className="text-sm font-semibold">{user.nameAr}</div>
          <div className="text-xs text-teal-200 flex items-center gap-1 mt-0.5">
            {user.canApprove && <ShieldCheck className="w-3.5 h-3.5" />}
            <span>{ROLE_LABELS_AR[user.role]}</span>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full flex items-center justify-center gap-2 text-xs bg-white/10 hover:bg-white/20 py-2 rounded-lg transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-slate-900">{user.nameAr}</div>
            <div className="text-xs text-slate-500">{ROLE_LABELS_AR[user.role]}</div>
          </div>
          <button
            onClick={handleLogout}
            className="text-xs text-red-600 font-medium flex items-center gap-1"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </header>
        <div className="p-4 md:p-6 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
