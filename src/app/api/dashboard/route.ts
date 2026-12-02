import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { branches, tasks, weeklyDeliverables } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_END_DATE, getTodayRiyadh } from "@/lib/constants";
import { isTaskOverdue } from "@/lib/workflow";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const db = await getDb();
  const [allTasks, allBranches, allDeliverables] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.isArchived, false)),
    db.select().from(branches).where(eq(branches.isArchived, false)),
    db.select().from(weeklyDeliverables).where(eq(weeklyDeliverables.isArchived, false)),
  ]);

  const today = getTodayRiyadh();
  const totalTasks = allTasks.length;
  const approvedTasks = allTasks.filter((t) => t.status === "approved_closed").length;
  const waitingInitialApproval = allTasks.filter((t) => t.status === "submitted" || t.status === "under_review").length;
  const waitingFinalApproval = allTasks.filter((t) => t.status === "initial_approved").length;
  const blockedTasks = allTasks.filter((t) => t.status === "blocked").length;
  const overdueTasks = allTasks.filter((t) => isTaskOverdue(t.dueDate, t.status, today)).length;

  const endMs = new Date(`${PLAN_END_DATE}T23:59:59+03:00`).getTime();
  const todayMs = new Date(`${today}T12:00:00+03:00`).getTime();
  const daysLeft = Math.max(0, Math.ceil((endMs - todayMs) / (1000 * 60 * 60 * 24)));

  return NextResponse.json({
    today,
    daysLeft,
    progressPercent: totalTasks > 0 ? Math.round((approvedTasks / totalTasks) * 100) : 0,
    counts: {
      totalTasks,
      approvedTasks,
      waitingInitialApproval,
      waitingFinalApproval,
      blockedTasks,
      overdueTasks,
      totalDeliverables: allDeliverables.length,
    },
    branches: allBranches,
    deliverables: allDeliverables,
  });
}
