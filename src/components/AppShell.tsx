"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LayoutGrid, ListChecks, ShieldCheck, CalendarDays, MapPin, Settings, LogOut, Users, Megaphone, Headset, Briefcase } from "lucide-react";
import { GROUP_HEAD, ROLE_GROUPS, ROLE_LABELS, PLAN_START, PLAN_END, RANKING_SUNDAYS } from "@/lib/constants";
import { dayOfWeek, eachDay, todayRiyadh } from "@/lib/dates";
import type { UserRole } from "@/db/schema";
import { api } from "./ui";

export interface NavUser { id: number; nameAr: string; role: UserRole }
type Notif = { id: number; titleAr: string; bodyAr: string; link: string | null; isRead: boolean };

const groupIcon: Record<string, React.ComponentType<{ className?: string }>> = { "admin-manager": Briefcase, operations: Users, "customer-service": Headset, marketing: Megaphone };

function PlanStrip() {
  const today = todayRiyadh();
  const days = eachDay(PLAN_START, PLAN_END);
  const idx = days.indexOf(today);
  return (
    <div className="flex items-center gap-3" title="أيام الخطة من 2 إلى 31 ديسمبر. الأعمدة الأطول هي أيام الأحد (الترتيب).">
      <div className="strip" dir="ltr" aria-hidden>
        {days.map((d) => <i key={d} className={`${(RANKING_SUNDAYS as readonly string[]).includes(d) ? "sun" : ""} ${d === today ? "today" : d < today ? "past" : ""}`} />)}
      </div>
      <div className="text-[11px] leading-tight text-slate-300">
        <div className="font-semibold text-white">{idx >= 0 ? `اليوم ${idx + 1} من ${days.length}` : today < PLAN_START ? "الخطة لم تبدأ" : "انتهت الخطة"}</div>
        <div>{dayOfWeek(today) === 0 ? "يوم ترتيب" : `المتبقي ${Math.max(0, days.length - (idx + 1))} يوم`}</div>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: NavUser; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const seeAll = user.role === "system_admin" || user.role === "admin_manager";

  useEffect(() => {
    api<{ notifications: Notif[]; unread: number }>("/api/notifications").then((d) => { setNotifs(d.notifications ?? []); setUnread(d.unread ?? 0); });
  }, [path]);

  const main = [
    { href: "/", label: "اللوحة", Icon: LayoutGrid },
    { href: "/tasks", label: "كل المهام", Icon: ListChecks },
    { href: "/approvals", label: "الاعتماد", Icon: ShieldCheck },
    { href: "/weekly", label: "تسليمات الأحد", Icon: CalendarDays },
  ];
  const groups = ROLE_GROUPS.filter((g) => seeAll || GROUP_HEAD[g.slug] === user.role || g.roles.includes(user.role)).map((g) => ({ href: `/roles/${g.slug}`, label: g.title, Icon: groupIcon[g.slug] ?? Users }));
  const tail = [{ href: "/branches", label: "الفروع", Icon: MapPin }, ...(seeAll ? [{ href: "/admin", label: "الإدارة", Icon: Settings }] : [])];
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  const Item = ({ href, label, Icon }: { href: string; label: string; Icon: React.ComponentType<{ className?: string }> }) => (
    <Link href={href} className={`flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-[13px] font-semibold transition-colors ${active(href) ? "bg-white/12 text-white shadow-[inset_-3px_0_0_#f2b544]" : "text-slate-300 hover:bg-white/6 hover:text-white"}`}>
      <Icon className="h-4 w-4 shrink-0 opacity-80" />{label}
    </Link>
  );
  const Label = ({ t }: { t: string }) => <div className="px-3 pb-1 pt-4 text-[10px] font-bold tracking-wider text-slate-500">{t}</div>;

  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-ink text-white md:sticky md:top-0 md:h-screen md:w-[210px] md:shrink-0 md:overflow-y-auto">
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:block md:py-5">
          <div>
            <div className="font-display text-[15px] font-bold leading-tight">مغسلة كلين</div>
            <div className="text-[11px] text-slate-400">خطة التقييمات على جوجل · ديسمبر 2026</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible md:pb-6">
          <div className="hidden md:block"><Label t="التنفيذ" /></div>
          {main.map((i) => <Item key={i.href} {...i} />)}
          <div className="hidden md:block"><Label t="الفرق" /></div>
          {groups.map((i) => <Item key={i.href} {...i} />)}
          <div className="hidden md:block"><Label t="النظام" /></div>
          {tail.map((i) => <Item key={i.href} {...i} />)}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-[#1d2a35] px-4 py-2 text-white">
          <PlanStrip />
          <div className="mr-auto flex items-center gap-2">
            <div className="relative">
              <button onClick={() => { setOpen(!open); if (!open && unread) { api("/api/notifications", { method: "POST" }); setUnread(0); } }} className="relative rounded-md p-1.5 hover:bg-white/10" aria-label="الإشعارات">
                <Bell className="h-4 w-4" />
                {unread > 0 && <span className="absolute -left-0.5 -top-0.5 rounded-full bg-[#f2b544] px-1 text-[9px] font-bold text-ink">{unread}</span>}
              </button>
              {open && (
                <div className="absolute left-0 mt-2 max-h-96 w-80 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 text-slate-800 shadow-xl">
                  {notifs.length === 0 && <div className="p-3 text-xs text-slate-500">لا توجد إشعارات</div>}
                  {notifs.map((n) => (
                    <Link key={n.id} href={n.link || "/"} onClick={() => setOpen(false)} className={`block rounded-md p-2 text-xs hover:bg-slate-50 ${n.isRead ? "" : "bg-amber-50"}`}>
                      <div className="font-semibold">{n.titleAr}</div>
                      <div className="whitespace-pre-line text-slate-500">{n.bodyAr}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div className="hidden text-[11px] leading-tight sm:block">
              <div className="font-semibold">{user.nameAr}</div>
              <div className="text-slate-400">{ROLE_LABELS[user.role]}</div>
            </div>
            <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.push("/login"); router.refresh(); }} className="rounded-md p-1.5 hover:bg-white/10" aria-label="خروج"><LogOut className="h-4 w-4" /></button>
          </div>
        </header>
        <main className="px-4 py-5 md:px-6">{children}</main>
      </div>
    </div>
  );
}
