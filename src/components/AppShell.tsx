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
    { href: "/tasks", label: "جدول المهام والاعتماد", icon: ClipboardList, show: true },
    {
      href: "/approvals",
      label: "بانتظار الاعتماد",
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
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col">
      {/* Compact Full-Width Top Navigation Bar (maximizes horizontal workspace) */}
      <header className="bg-[#0e2e36] text-white border-b border-white/10 sticky top-0 z-30">
        <div className="w-full px-3 md:px-5 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0">
              <div className="text-sm font-bold leading-tight">مغسلة كلين</div>
              <div className="text-[10px] text-teal-200">خطة جوجل · ديسمبر 2026</div>
            </Link>

            <nav className="flex items-center gap-1 overflow-x-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                      active
                        ? "bg-[#125b60] text-white shadow-sm"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block text-left">
              <div className="text-xs font-semibold">{user.nameAr}</div>
              <div className="text-[10px] text-teal-200 flex items-center justify-end gap-1">
                {user.canApprove && <ShieldCheck className="w-3 h-3" />}
                <span>{ROLE_LABELS_AR[user.role]}</span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="تسجيل الخروج"
              className="flex items-center gap-1 text-xs bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Width Content Area */}
      <main className="flex-1 w-full px-3 md:px-5 py-4">{children}</main>
    </div>
  );
}
