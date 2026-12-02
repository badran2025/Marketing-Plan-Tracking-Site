import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { listTasks } from "@/lib/tasks";
import { todayRiyadh } from "@/lib/dates";
import { PLAN_END, PLAN_START } from "@/lib/constants";

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const today = todayRiyadh();
  const all = await listTasks(a.user);
  const total = all.length;
  const approved = all.filter((t) => t.status === "approved").length;
  const dueSoFar = all.filter((t) => t.dueDate <= today);
  const byRole: Record<string, { total: number; approved: number; overdue: number }> = {};
  for (const t of all) {
    const r = (byRole[t.role] ??= { total: 0, approved: 0, overdue: 0 });
    r.total++;
    if (t.status === "approved") r.approved++;
    if (t.overdue) r.overdue++;
  }
  const mine = all.filter((t) => t.ownerUserId === a.user.id && t.status !== "approved" && t.dueDate <= today);
  const toApprove = all.filter((t) => t.status === "submitted" && (t.approverUserId === a.user.id || a.user.role === "system_admin"));
  const daysLeft = Math.max(0, Math.round((Date.parse(PLAN_END) - Date.parse(today)) / 86400000));
  return NextResponse.json({
    today, planStart: PLAN_START, planEnd: PLAN_END, daysLeft,
    total, approved, progress: total ? Math.round((approved / total) * 100) : 0,
    dueSoFar: dueSoFar.length, dueSoFarApproved: dueSoFar.filter((t) => t.status === "approved").length,
    overdue: all.filter((t) => t.overdue).length,
    waitingApproval: all.filter((t) => t.status === "submitted").length,
    blocked: all.filter((t) => t.status === "blocked").length,
    byRole, mine: mine.slice(0, 30), toApprove: toApprove.slice(0, 30),
    lateList: all.filter((t) => t.overdue).slice(0, 40),
  });
}
