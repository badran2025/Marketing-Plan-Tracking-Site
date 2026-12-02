"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LogOut } from "lucide-react";
import { ROLE_LABELS, ROLE_TABS } from "@/lib/constants";
import type { UserRole } from "@/db/schema";
import { api } from "./ui";

export interface NavUser { id: number; nameAr: string; role: UserRole }

type Notif = { id: number; titleAr: string; bodyAr: string; link: string | null; isRead: boolean; createdAt: string };

export function AppShell({ user, children }: { user: NavUser; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const seeAll = user.role === "system_admin" || user.role === "admin_manager";

  useEffect(() => {
    api<{ notifications: Notif[]; unread: number }>("/api/notifications").then((d) => {
      setNotifs(d.notifications ?? []);
      setUnread(d.unread ?? 0);
    });
  }, [path]);

  const nav = [
    { href: "/", label: "اللوحة" },
    { href: "/tasks", label: "مهامي" },
    { href: "/approvals", label: "الاعتماد" },
    { href: "/weekly", label: "تسليمات الأحد" },
    ...(seeAll ? ROLE_TABS.map((t) => ({ href: `/roles/${t.slug}`, label: ROLE_LABELS[t.role] })) : ROLE_TABS.filter((t) => t.role === user.role).map((t) => ({ href: `/roles/${t.slug}`, label: "تاب دوري" }))),
    { href: "/branches", label: "الفروع" },
    ...(seeAll ? [{ href: "/admin", label: "الإدارة" }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0e2e36] text-white">
        <div className="flex h-12 items-center gap-3 px-3">
          <Link href="/" className="shrink-0 text-sm font-bold">مغسلة كلين · خطة جوجل</Link>
          <nav className="flex flex-1 items-center gap-1 overflow-x-auto">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${path === n.href || (n.href !== "/" && path.startsWith(n.href)) ? "bg-teal-700" : "text-slate-200 hover:bg-white/10"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="relative">
            <button onClick={() => { setOpen(!open); if (!open && unread) { api("/api/notifications", { method: "POST" }); setUnread(0); } }} className="relative rounded-lg p-1.5 hover:bg-white/10" aria-label="الإشعارات">
              <Bell className="h-4 w-4" />
              {unread > 0 && <span className="absolute -top-0.5 -left-0.5 rounded-full bg-red-500 px-1 text-[9px] font-bold">{unread}</span>}
            </button>
            {open && (
              <div className="absolute left-0 mt-2 max-h-96 w-80 overflow-y-auto rounded-xl border bg-white p-2 text-slate-800 shadow-xl">
                {notifs.length === 0 && <div className="p-3 text-xs text-slate-500">لا توجد إشعارات</div>}
                {notifs.map((n) => (
                  <Link key={n.id} href={n.link || "/"} onClick={() => setOpen(false)} className={`block rounded-lg p-2 text-xs hover:bg-slate-50 ${n.isRead ? "" : "bg-amber-50"}`}>
                    <div className="font-semibold">{n.titleAr}</div>
                    <div className="whitespace-pre-line text-slate-500">{n.bodyAr}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="hidden text-left text-[11px] sm:block">
            <div className="font-semibold">{user.nameAr}</div>
            <div className="text-teal-200">{ROLE_LABELS[user.role]}</div>
          </div>
          <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.push("/login"); router.refresh(); }} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="خروج">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>
      <main className="px-3 py-4 md:px-5">{children}</main>
    </div>
  );
}
